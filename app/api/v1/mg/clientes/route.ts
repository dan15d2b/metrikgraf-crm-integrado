import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { normalizePhoneBR } from "@/lib/channels/phone-variants";
import { encontrarContatoPorTelefone } from "@/lib/channels/contato-por-telefone";
import { encontrarContatoPorCpfHash, encontrarContatoPorEmail } from "@/lib/contacts/conflito-unico";
import { camposCpfParaGravar, hashCpf } from "@/lib/contacts/cpf";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import { mapContactRowToClienteRecord } from "@/lib/metrikgraf/orcamentos/repo";
import { formatCpfCnpj, onlyDigits } from "@/lib/metrikgraf/validators/comercial";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CONTACT_SELECT =
  "id, name, display_name, address_book_name, email, phone_number, phone_whatsapp, cpf_cnpj, inscricao_estadual, inscricao_municipal, zip_code, street, number, complement, district, city, state";

const optStr = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const CreateClienteSchema = z.object({
  nomeRazao: z.string().trim().min(2, "Informe o nome ou razão social do cliente.").max(200),
  nomeFantasia: optStr(160),
  solicitanteNome: optStr(160),
  cpfCnpj: optStr(25),
  inscricaoEstadual: optStr(40),
  inscricaoMunicipal: optStr(40),
  telefone: optStr(40),
  email: optStr(160),
  cep: optStr(20),
  logradouro: optStr(200),
  numero: optStr(40),
  complemento: optStr(120),
  bairro: optStr(120),
  cidade: optStr(120),
  uf: optStr(4),
});

function normalizeEmailOrNull(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(trimmed) ? trimmed : null;
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;

  let bodyRaw: unknown;
  try {
    bodyRaw = await req.json();
  } catch {
    return fail("invalid_json", "Corpo JSON inválido.", 400, { requestId });
  }

  const parsed = CreateClienteSchema.safeParse(bodyRaw);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message ?? "Dados inválidos para cadastro de cliente.";
    return fail("validation_failed", firstMsg, 422, { requestId });
  }

  const d = parsed.data;
  const orgId = authz.org.orgId;
  const userId = authz.user.id;

  const docDigits = onlyDigits(d.cpfCnpj);
  if (docDigits.length > 0 && docDigits.length !== 11 && docDigits.length !== 14) {
    return fail("validation_failed", "CPF deve ter 11 dígitos ou CNPJ deve ter 14 dígitos.", 422, {
      requestId,
    });
  }
  const docFormatted = docDigits.length > 0 ? formatCpfCnpj(docDigits) : null;
  const phoneNormalized = d.telefone ? normalizePhoneBR(d.telefone) : null;
  const emailNormalized = normalizeEmailOrNull(d.email);
  const cpfHash = docDigits.length === 11 ? hashCpf(docDigits) : null;
  const displayName = d.nomeFantasia || d.solicitanteNome || d.nomeRazao;

  try {
    const supabase = await createClient();

    // Tenta localizar contato existente por CNPJ, telefone, e-mail ou CPF para evitar duplicidade
    let existingId: string | null = null;

    if (docDigits.length === 14) {
      const { data: byCnpj } = await supabase
        .from("contacts")
        .select("id")
        .eq("organization_id", orgId)
        .is("is_merged_into", null)
        .in("cpf_cnpj", [docDigits, docFormatted ?? docDigits])
        .limit(1)
        .maybeSingle();
      if (byCnpj && typeof (byCnpj as { id?: unknown }).id === "string") {
        existingId = String((byCnpj as { id: string }).id);
      }
    }

    if (!existingId && phoneNormalized) {
      const byPhone = await encontrarContatoPorTelefone(supabase, orgId, phoneNormalized);
      if (byPhone) existingId = byPhone.id;
    }

    if (!existingId && emailNormalized) {
      const byEmail = await encontrarContatoPorEmail(supabase, orgId, emailNormalized);
      if (byEmail) existingId = byEmail.id;
    }

    if (!existingId && cpfHash) {
      const byCpf = await encontrarContatoPorCpfHash(supabase, orgId, cpfHash);
      if (byCpf) existingId = byCpf.id;
    }

    const cpfFields = docDigits.length === 11 ? await camposCpfParaGravar(supabase, docDigits) : {};

    if (existingId) {
      const patch: Record<string, unknown> = {
        name: d.nomeRazao,
        display_name: displayName,
        updated_at: new Date().toISOString(),
      };
      if (phoneNormalized) patch.phone_number = phoneNormalized;
      if (emailNormalized) patch.email = emailNormalized;
      if (docFormatted) patch.cpf_cnpj = docFormatted;
      if (d.inscricaoEstadual) patch.inscricao_estadual = d.inscricaoEstadual;
      if (d.inscricaoMunicipal) patch.inscricao_municipal = d.inscricaoMunicipal;
      if (d.cep) patch.zip_code = onlyDigits(d.cep).slice(0, 8) || d.cep;
      if (d.logradouro) patch.street = d.logradouro;
      if (d.numero) patch.number = d.numero;
      if (d.complemento) patch.complement = d.complemento;
      if (d.bairro) patch.district = d.bairro;
      if (d.cidade) patch.city = d.cidade;
      if (d.uf) patch.state = d.uf.toUpperCase().slice(0, 2);
      Object.assign(patch, cpfFields);

      const { data: updated, error: updErr } = await supabase
        .from("contacts")
        .update(patch)
        .eq("organization_id", orgId)
        .eq("id", existingId)
        .select(CONTACT_SELECT)
        .single();

      if (updErr || !updated) {
        return fail("internal_error", updErr?.message ?? "Erro ao atualizar cliente existente.", 500, {
          requestId,
        });
      }

      const cliente = mapContactRowToClienteRecord(updated as Record<string, unknown>);
      return ok({ cliente, created: false }, { requestId });
    }

    const { data: inserted, error: insErr } = await supabase
      .from("contacts")
      .insert({
        organization_id: orgId,
        name: d.nomeRazao,
        display_name: displayName,
        phone_number: phoneNormalized,
        email: emailNormalized,
        cpf_cnpj: docFormatted,
        inscricao_estadual: d.inscricaoEstadual,
        inscricao_municipal: d.inscricaoMunicipal,
        zip_code: d.cep ? onlyDigits(d.cep).slice(0, 8) || d.cep : null,
        street: d.logradouro,
        number: d.numero,
        complement: d.complemento,
        district: d.bairro,
        city: d.cidade,
        state: d.uf ? d.uf.toUpperCase().slice(0, 2) : null,
        contact_type: "cliente",
        source: "manual",
        created_by_user_id: userId,
        ...cpfFields,
      })
      .select(CONTACT_SELECT)
      .single();

    if (insErr || !inserted) {
      if (insErr?.code === "23505") {
        return fail(
          "conflict",
          "Já existe um cliente cadastrado com este telefone, e-mail ou CPF.",
          409,
          { requestId },
        );
      }
      return fail("internal_error", insErr?.message ?? "Erro ao cadastrar cliente.", 500, {
        requestId,
      });
    }

    const cliente = mapContactRowToClienteRecord(inserted as Record<string, unknown>);

    await audit({
      action: "mg.orcamento_contact_created",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "contacts",
      resourceId: cliente.id,
      requestId,
      metadata: {
        nome_razao: cliente.nome_razao,
        cpf_cnpj: cliente.cpf_cnpj,
        source: "modal_novo_cliente",
      },
    });

    return ok({ cliente, created: true }, { requestId, status: 201 });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao cadastrar cliente.");
  }
}
