import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { generateText } from "ai";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { resolverModeloDoPonto } from "@/lib/ai/gateway-binding";
import { DEFAULT_CLASSIFIER_MODEL } from "@/lib/ai/gateway";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const generateRequestSchema = z.object({
  tipo: z.enum(["saudacao", "ausencia", "comunicado"]),
  instrucao: z.string().trim().max(600).default(""),
  mensagem_atual: z.string().trim().max(1500).optional(),
  horario_inicio: z.string().max(10).optional(),
  horario_fim: z.string().max(10).optional(),
});

function gerarFallbackNatural(params: {
  tipo: "saudacao" | "ausencia" | "comunicado";
  instrucao: string;
  empresa: string;
  horario: string;
  endereco: string;
  catalogoUrl: string;
}): string {
  const { tipo, instrucao, empresa, horario, endereco, catalogoUrl } = params;
  const nomeEmpresa = empresa || "nossa equipe";
  const detalheHorario = horario || "segunda a sexta, em horário comercial";
  const linhaCatalogo = catalogoUrl ? `\n\nEnquanto isso, confira nossos produtos: ${catalogoUrl}` : "";
  const linhaEndereco = endereco ? `\nEndereço para retirada: ${endereco}` : "";
  const notaExtra = instrucao.trim() ? `\n\n${instrucao.trim()}` : "";

  if (tipo === "saudacao") {
    return (
      `Olá {{nome}}! Seja bem-vindo(a) à ${nomeEmpresa}.` +
      ` Como podemos ajudar hoje? Pode enviar os detalhes ou medidas do material que você precisa que já vamos preparar seu atendimento.` +
      notaExtra +
      linhaCatalogo
    );
  }

  if (tipo === "ausencia") {
    return (
      `Olá {{nome}}! Obrigado por chamar a ${nomeEmpresa}.` +
      ` No momento estamos fora do nosso horário de atendimento (${detalheHorario}), mas sua mensagem já ficou registrada e responderemos assim que retornarmos.` +
      notaExtra +
      linhaEndereco +
      linhaCatalogo
    );
  }

  return (
    `Olá {{nome}}! Passando para deixar um aviso importante da ${nomeEmpresa}:` +
    (instrucao.trim()
      ? `\n\n${instrucao.trim()}`
      : `\n\nEstamos com horários e prazos especiais neste período. Qualquer dúvida, deixe sua mensagem aqui que retornaremos o quanto antes.`) +
    linhaCatalogo
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "auto_messages" });
  if (!authz.ok) return authz.response;

  const parsed = generateRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Parâmetros inválidos para gerar a mensagem.", 422, {
      requestId,
    });
  }

  const orgId = authz.org.orgId;
  const admin = createAdminClient();
  const { data: orgRow } = await admin
    .from("organizations")
    .select("slug, display_name, settings")
    .eq("id", orgId)
    .maybeSingle();

  const settings = ((orgRow as { settings?: Record<string, unknown> | null } | null)?.settings ??
    {}) as Record<string, unknown>;
  const companyProfile =
    settings.company_profile && typeof settings.company_profile === "object"
      ? (settings.company_profile as Record<string, unknown>)
      : {};

  const empresa =
    typeof (orgRow as { display_name?: unknown } | null)?.display_name === "string"
      ? (orgRow as { display_name: string }).display_name.trim()
      : "";
  const orgSlug =
    typeof (orgRow as { slug?: unknown } | null)?.slug === "string" &&
    (orgRow as { slug: string }).slug.trim()
      ? (orgRow as { slug: string }).slug.trim()
      : orgId;
  const catalogoUrl = `${req.nextUrl.origin}/catalogo/${encodeURIComponent(orgSlug)}`;
  const horario =
    (typeof companyProfile.horario_funcionamento === "string" &&
      companyProfile.horario_funcionamento.trim()) ||
    (parsed.data.horario_inicio && parsed.data.horario_fim
      ? `${parsed.data.horario_inicio} às ${parsed.data.horario_fim}`
      : "");
  const endereco =
    typeof companyProfile.endereco === "string" ? companyProfile.endereco.trim() : "";

  try {
    const resolvido = await resolverModeloDoPonto(
      "auto_message_draft",
      orgId,
      DEFAULT_CLASSIFIER_MODEL,
      { naFaltaUsarOPadraoDaOrganizacao: true },
    );

    if (resolvido?.model) {
      const labelTipo =
        parsed.data.tipo === "saudacao"
          ? "Mensagem de Saudação (boas-vindas no primeiro contato)"
          : parsed.data.tipo === "ausencia"
            ? "Mensagem de Ausência / Fora do Horário de Expediente"
            : "Aviso / Comunicado Temporário para clientes (ex.: recesso, feriado, promoção, mudança de prazo)";

      const prompt = [
        `Escreva uma mensagem curta, natural, cordial e profissional em português do Brasil para envio no WhatsApp.`,
        `Tipo da mensagem: ${labelTipo}.`,
        empresa ? `Nome da empresa: ${empresa}.` : "",
        horario ? `Horário de atendimento: ${horario}.` : "",
        endereco ? `Endereço: ${endereco}.` : "",
        `Link do catálogo público (use {{catalogo}} se fizer sentido mencionar): ${catalogoUrl}.`,
        `Você pode usar {{nome}} para o primeiro nome do cliente.`,
        `REGRAS IMPORTANTES:`,
        `- NÃO diga que é uma inteligência artificial nem robô.`,
        `- Seja direto, natural e humano (máximo 4 a 5 linhas curtas, fácil de ler no celular).`,
        `- Sem excesso de emojis (no máximo 1 ou 2 sutis, ou nenhum).`,
        `- Devolva APENAS o texto final pronto para enviar, sem aspas nem explicações.`,
        parsed.data.mensagem_atual
          ? `Texto atual para melhorar:\n${parsed.data.mensagem_atual}`
          : "",
        parsed.data.instrucao
          ? `Instrução específica do usuário:\n${parsed.data.instrucao}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const result = await generateText({
        model: resolvido.model,
        prompt,
        maxOutputTokens: 350,
      });

      const texto = result.text.trim();
      if (texto) {
        return ok({ mensagem: texto, origem: "ia" }, { requestId });
      }
    }
  } catch {
    // Fallback limpo abaixo caso não haja chave/provedor de IA configurado
  }

  const fallback = gerarFallbackNatural({
    tipo: parsed.data.tipo,
    instrucao: parsed.data.instrucao,
    empresa,
    horario,
    endereco,
    catalogoUrl: "{{catalogo}}",
  });

  return ok({ mensagem: fallback, origem: "modelo" }, { requestId });
}
