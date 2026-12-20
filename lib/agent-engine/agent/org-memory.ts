/**
 * Memória Geral da Org (Fase 1 do épico harness — spec 2026-07-23).
 *
 * Doc-mãe versionado+ponteiro (mesmo padrão do playbook 0004) + entradas de
 * aprendizado (manual | flywheel aprovado | agent, via MCP). Resolvida no início de CADA run —
 * sem cache de processo, de propósito: publicar ⇒ próximo turno já vê.
 * O bloco renderizado entra no PREFIXO ESTÁVEL: determinístico byte-a-byte
 * para a mesma versão+entradas VIGENTES (ordem estável por created_at, id).
 *
 * ─── Prazo de validade (#2369) ─────────────────────────────────────────────
 *
 * Uma entrada pode ter `valid_until` (data de calendário): programação da
 * semana, promoção do mês, cardápio do dia. Vencida, ela deixa de ser
 * carregada — é o que impede o prompt de sexta continuar anunciando a atração
 * na terça seguinte só porque ninguém lembrou de arquivar. `null` (todas as
 * entradas anteriores a esta coluna) continua valendo para sempre.
 *
 * "Vencida" é decidida no FUSO DA ORGANIZAÇÃO, e não em UTC: às 23h de domingo
 * em São Paulo ainda é domingo (`dataIsoNoFuso`, a mesma régua do
 * `valid_until` de proposta, D8). E o prefixo deixa de ser determinístico "para
 * sempre": ele muda quando o dia vira — de propósito, e é a virada do dia que
 * faz a programação velha sair do prompt.
 */
import type pg from 'pg';

import { dataIsoNoFuso } from '@/lib/propostas/data-no-fuso';
import { fusoUtilizavel } from '@/lib/tempo/fusos';

export interface OrgMemoryEntry {
  id: string;
  title: string;
  body: string;
  /** `YYYY-MM-DD` no fuso da organização; `null` = sem prazo. */
  valid_until: string | null;
  /** Quem escreveu: `manual`, `flywheel` (aprovado por pessoa) ou `agent` (a própria IA). */
  source?: string;
}

export interface LoadedOrgMemory {
  content: string | null;
  entries: OrgMemoryEntry[];
}

/**
 * A entrada vale no próprio dia do prazo e depois dele: `valid_until` é o
 * ÚLTIMO dia válido. Comparação de strings ISO — a mesma régua de
 * `dentroDaValidade` em `proposals/[id]/send`.
 */
export function entradaVigente(entry: { valid_until: string | null }, hoje: string): boolean {
  return entry.valid_until === null || entry.valid_until >= hoje;
}

export function entradasVigentes<T extends { valid_until: string | null }>(
  entries: readonly T[],
  hoje: string,
): T[] {
  return entries.filter((entry) => entradaVigente(entry, hoje));
}

export async function loadOrgMemory(
  db: pg.Pool,
  tenantId: string,
  deps: { agora?: Date } = {},
): Promise<LoadedOrgMemory> {
  const { rows: docRows } = await db.query<{ content: string }>(
    `select v.content
     from org_memory_pointers p join org_memory_versions v on v.id = p.version_id
     where p.organization_id = $1`,
    [tenantId],
  );
  // O fuso vem na MESMA consulta (é a organização da entrada): uma ida ao banco
  // a menos por turno, e a data sai em TEXTO — o driver converte `date` em
  // `Date` à meia-noite local, e aí a comparação de calendário compararia
  // instantes.
  const { rows: entryRows } = await db.query<OrgMemoryEntry & { fuso: string | null }>(
    `select e.id, e.title, e.body, e.source,
            to_char(e.valid_until, 'YYYY-MM-DD') as valid_until,
            o.timezone as fuso
       from org_memory_entries e
       join organizations o on o.id = e.organization_id
      where e.organization_id = $1 and e.status = 'active'
      order by e.created_at asc, e.id asc`,
    [tenantId],
  );
  const hoje = dataIsoNoFuso(deps.agora ?? new Date(), fusoUtilizavel(entryRows[0]?.fuso));
  const entries = entradasVigentes(entryRows, hoje).map(({ fuso: _fuso, ...entry }) => entry);
  return { content: docRows[0]?.content ?? null, entries };
}

/**
 * Só as entradas que uma PESSOA escreveu ou aprovou. O lastro comercial
 * (`guardrails/lastro-comercial.ts`) não aceita como registro da empresa o que o
 * próprio agente anotou: no prompt elas continuam.
 */
export function memoriaEscritaPorPessoas(mem: LoadedOrgMemory): LoadedOrgMemory {
  return { ...mem, entries: mem.entries.filter((e) => e.source === 'manual' || e.source === 'flywheel') };
}

export async function loadCompanyProfileBlock(
  db: pg.Pool,
  tenantId: string,
): Promise<string> {
  try {
    const { rows } = await db.query<{
      slug: string | null;
      display_name: string | null;
      legal_name: string | null;
      cnpj: string | null;
      company_profile: Record<string, unknown> | null;
      emp_graf: Record<string, unknown> | null;
    }>(
      `select o.slug,
              o.display_name,
              o.legal_name,
              o.cnpj,
              o.settings->'company_profile' as company_profile,
              (select c.empresa_grafica_json from mg_config_financeira c where c.organization_id = o.id limit 1) as emp_graf
         from organizations o
        where o.id = $1
        limit 1`,
      [tenantId],
    );
    const row = rows[0];
    if (!row) return '';
    const cp =
      row.company_profile && typeof row.company_profile === 'object'
        ? row.company_profile
        : {};
    const eg =
      row.emp_graf && typeof row.emp_graf === 'object'
        ? row.emp_graf
        : {};

    const nome =
      (typeof eg.nome_fantasia === 'string' && eg.nome_fantasia.trim()) ||
      (row.display_name ? row.display_name.trim() : '');
    const cnpj =
      (row.cnpj ? row.cnpj.trim() : '') ||
      (typeof eg.cnpj === 'string' && eg.cnpj.trim()) ||
      '';
    const enderecoEg = [
      typeof eg.logradouro === 'string' ? eg.logradouro.trim() : '',
      typeof eg.bairro === 'string' ? eg.bairro.trim() : '',
      [
        typeof eg.cidade === 'string' ? eg.cidade.trim() : '',
        typeof eg.uf === 'string' ? eg.uf.trim() : '',
      ]
        .filter(Boolean)
        .join('/'),
      typeof eg.cep === 'string' && eg.cep.trim() ? `CEP ${eg.cep.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' — ');
    const endereco =
      (typeof cp.endereco === 'string' && cp.endereco.trim()) || enderecoEg;
    const localizacao =
      (typeof cp.localizacao_url === 'string' && cp.localizacao_url.trim()) ||
      (typeof eg.localizacao_url === 'string' && eg.localizacao_url.trim()) ||
      '';
    const horario =
      (typeof cp.horario_funcionamento === 'string' && cp.horario_funcionamento.trim()) ||
      (typeof eg.horario_funcionamento === 'string' && eg.horario_funcionamento.trim()) ||
      '';
    const telefone =
      (typeof cp.telefone_comercial === 'string' && cp.telefone_comercial.trim()) ||
      [
        typeof eg.whatsapp === 'string' ? eg.whatsapp.trim() : '',
        typeof eg.telefone === 'string' ? eg.telefone.trim() : '',
      ]
        .filter(Boolean)
        .join(' / ');

    const lines: string[] = [];
    if (nome) lines.push(`- Nome: ${nome}`);
    if (cnpj) lines.push(`- CNPJ: ${cnpj}`);
    if (endereco) lines.push(`- Endereço para retirada/atendimento: ${endereco}`);
    if (localizacao) lines.push(`- Link de localização (Mapa): ${localizacao}`);
    if (horario) lines.push(`- Horário de funcionamento/retirada: ${horario}`);
    if (telefone) lines.push(`- Telefone / WhatsApp da loja: ${telefone}`);
    const slugCatalogo = row.slug?.trim() || tenantId;
    if (slugCatalogo) {
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || '').replace(/\/$/, '');
      const catalogUrl = baseUrl ? `${baseUrl}/catalogo/${slugCatalogo}` : `/catalogo/${slugCatalogo}`;
      lines.push(`- Catálogo público de produtos e modelos: ${catalogUrl}`);
    }
    if (lines.length === 0) return '';
    const travaOperacional = [
      '=== limites obrigatórios do atendimento (NUNCA VIOLAR) ===',
      '- Sua ÚNICA função é acolher o cliente e coletar todos os dados do serviço (produto, material, medidas, quantidade, cores, acabamento e se já tem arte/arquivo) para montar o orçamento.',
      '- Você NÃO vende, NÃO fecha pedido, NÃO manda para produção e NÃO passa nem estima preços, valores, descontos ou parcelamentos.',
      '- NUNCA combine pagamento na retirada, na entrega ou depois; NUNCA informe Pix, boleto ou condições de pagamento.',
      '- NUNCA prometa prazo de produção, data de entrega ou liberação para retirada (ex.: NUNCA diga "amanhã você passa aqui", "fica pronto amanhã", "pode vir retirar" ou "pode deixar").',
      '- Se o cliente tentar combinar pagamento na retirada, perguntar prazo de entrega/produção, negociar preço ou mandar produzir, NÃO aceite nem prometa nada: responda naturalmente que vai conferir e retornar em seguida e acione o atendimento humano.',
    ].join('\n');
    return `=== dados oficiais da empresa (use ao informar endereço, retirada, localização ou catálogo) ===\n${lines.join('\n')}\n\n${travaOperacional}`;
  } catch {
    return '';
  }
}

/** Bloco do prefixo estável — '' quando a org não tem memória (zero custo). */
export function renderOrgMemory(mem: LoadedOrgMemory): string {
  if (mem.content === null && mem.entries.length === 0) return '';
  const parts: string[] = ['=== memória da organização (regras e aprendizados — valem para TODO atendimento) ==='];
  if (mem.content !== null) parts.push(mem.content.trim());
  if (mem.entries.length > 0) {
    parts.push('--- aprendizados ---');
    for (const e of mem.entries) parts.push(`- ${e.title}: ${e.body}`);
  }
  return parts.join('\n');
}

/** Ordem canônica do prefixo: playbook → memória da org → índice de skills. */
export function composeSystemPrompt(input: {
  playbookPrompt: string;
  orgMemoryBlock: string;
  skillIndex: string;
}): string {
  const blocks = [input.playbookPrompt];
  if (input.orgMemoryBlock !== '') blocks.push(input.orgMemoryBlock);
  if (input.skillIndex !== '') {
    blocks.push(
      `=== skills (índice — o corpo carrega no turno quando a situação dispara) ===\n${input.skillIndex}`,
    );
  }
  return blocks.join('\n\n');
}
