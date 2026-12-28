import React from "react";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";

export interface OrcamentoPdfEmpresaInfo {
  nomeFantasia: string;
  razaoSocial: string;
  cnpj?: string | null;
  inscricaoEstadual?: string | null;
  telefone?: string | null;
  email?: string | null;
  endereco?: string | null;
  logoUrl?: string | null;
  accentHex?: string | null;
}

export interface OrcamentoPdfClienteInfo {
  nomeRazao: string;
  cpfCnpj?: string | null;
  solicitanteNome?: string | null;
  telefone?: string | null;
  email?: string | null;
  endereco?: string | null;
}

export interface OrcamentoPdfItemInfo {
  ordem: number;
  tituloServico: string;
  quantidade: number;
  unidadeComercial: string;
  especificacao: string;
  acabamentosTexto: string;
  prazoDiasUteis: number;
  condicaoPagamentoTexto?: string | null;
  valorUnitario: number;
  valorTotal: number;
}

export interface OrcamentoPdfDocumentInput {
  codigoExibicao: string;
  dataEmissao: string;
  validadeDias: number;
  vendedorNome?: string | null;
  condicaoPagamentoTexto: string;
  prazoEntregaTexto?: string | null;
  observacoesComerciais?: string | null;
  subtotalItens?: number;
  descontoValor?: number;
  descontoLabel?: string | null;
  acrescimoValor?: number;
  freteValor?: number;
  valorTotal: number;
  exibirValorTotal?: boolean;
  empresa: OrcamentoPdfEmpresaInfo;
  cliente: OrcamentoPdfClienteInfo;
  itens: OrcamentoPdfItemInfo[];
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 42,
    paddingHorizontal: 30,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: "#0f172a",
    marginBottom: 12,
  },
  brandBox: {
    maxWidth: "66%",
  },
  logo: {
    width: 110,
    height: 36,
    objectFit: "contain",
    marginBottom: 4,
  },
  empresaNome: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  empresaSub: {
    fontSize: 7.8,
    color: "#475569",
    marginTop: 1.5,
  },
  docBadge: {
    alignItems: "flex-end",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 150,
  },
  docBadgeTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    letterSpacing: 0.6,
  },
  docBadgeCode: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 2,
  },
  docBadgeMeta: {
    fontSize: 7.5,
    color: "#475569",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    backgroundColor: "#f1f5f9",
    paddingVertical: 4,
    paddingHorizontal: 7,
    borderRadius: 2,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  clientGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 0.75,
    borderColor: "#e2e8f0",
    borderRadius: 3,
    padding: 8,
    marginBottom: 12,
    gap: 4,
  },
  clientCellWide: {
    width: "65%",
    marginBottom: 3,
  },
  clientCellNarrow: {
    width: "33%",
    marginBottom: 3,
  },
  clientCellFull: {
    width: "100%",
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
  },
  fieldValue: {
    fontSize: 8.8,
    color: "#0f172a",
    marginTop: 1,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0f172a",
    color: "#ffffff",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: "flex-start",
  },
  colIdx: { width: "5%" },
  colDesc: { width: "51%", paddingRight: 6 },
  colQty: { width: "12%", textAlign: "right" },
  colUnit: { width: "15%", textAlign: "right" },
  colTotal: { width: "17%", textAlign: "right" },
  itemTitle: {
    fontSize: 9.2,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  itemDetail: {
    fontSize: 7.8,
    color: "#475569",
    marginTop: 2,
    lineHeight: 1.3,
  },
  totalsWrap: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  condBox: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    borderRadius: 3,
    padding: 8,
    backgroundColor: "#f8fafc",
  },
  totalBox: {
    width: 190,
    borderWidth: 1,
    borderColor: "#0f172a",
    borderRadius: 4,
    padding: 9,
    backgroundColor: "#f8fafc",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
    fontSize: 8.5,
  },
  totalGrandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
    paddingTop: 5,
    marginTop: 3,
    fontSize: 11.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  obsBox: {
    marginTop: 10,
    borderWidth: 0.75,
    borderColor: "#e2e8f0",
    borderRadius: 3,
    padding: 8,
  },
  obsText: {
    fontSize: 8,
    color: "#334155",
    lineHeight: 1.4,
    marginTop: 2,
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 30,
    right: 30,
    borderTopWidth: 0.6,
    borderTopColor: "#cbd5e1",
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

function OrcamentoPdfDocument({ d }: { d: OrcamentoPdfDocumentInput }): React.ReactElement {
  const accent = d.empresa.accentHex && /^#[0-9a-fA-F]{6}$/.test(d.empresa.accentHex)
    ? d.empresa.accentHex
    : "#0f172a";

  return (
    <Document title={`Orçamento #${d.codigoExibicao}`} author={d.empresa.nomeFantasia}>
      <Page size="A4" style={styles.page}>
        {/* Cabeçalho Empresa + Número do Orçamento */}
        <View style={[styles.header, { borderBottomColor: accent }]}>
          <View style={styles.brandBox}>
            {d.empresa.logoUrl ? (
              <Image src={d.empresa.logoUrl} style={styles.logo} />
            ) : null}
            <Text style={styles.empresaNome}>{d.empresa.nomeFantasia}</Text>
            {d.empresa.razaoSocial && d.empresa.razaoSocial !== d.empresa.nomeFantasia ? (
              <Text style={styles.empresaSub}>{d.empresa.razaoSocial}</Text>
            ) : null}
            {d.empresa.cnpj ? (
              <Text style={styles.empresaSub}>
                CNPJ: {d.empresa.cnpj}
                {d.empresa.inscricaoEstadual ? `  •  IE: ${d.empresa.inscricaoEstadual}` : ""}
              </Text>
            ) : null}
            {d.empresa.endereco ? <Text style={styles.empresaSub}>{d.empresa.endereco}</Text> : null}
            {(d.empresa.telefone || d.empresa.email) ? (
              <Text style={styles.empresaSub}>
                {[d.empresa.telefone, d.empresa.email].filter(Boolean).join("  •  ")}
              </Text>
            ) : null}
          </View>

          <View style={styles.docBadge}>
            <Text style={styles.docBadgeTitle}>PROPOSTA / ORÇAMENTO</Text>
            <Text style={[styles.docBadgeCode, { color: accent }]}>#{d.codigoExibicao}</Text>
            <Text style={styles.docBadgeMeta}>Emissão: {d.dataEmissao}</Text>
            <Text style={styles.docBadgeMeta}>Validade: {d.validadeDias} dias</Text>
          </View>
        </View>

        {/* Dados do Cliente */}
        <Text style={styles.sectionTitle}>Dados do Cliente</Text>
        <View style={styles.clientGrid}>
          <View style={styles.clientCellWide}>
            <Text style={styles.fieldLabel}>Cliente / Razão Social</Text>
            <Text style={styles.fieldValue}>{d.cliente.nomeRazao}</Text>
          </View>
          <View style={styles.clientCellNarrow}>
            <Text style={styles.fieldLabel}>CPF / CNPJ</Text>
            <Text style={styles.fieldValue}>{d.cliente.cpfCnpj || "—"}</Text>
          </View>
          <View style={styles.clientCellWide}>
            <Text style={styles.fieldLabel}>Contato / Solicitante</Text>
            <Text style={styles.fieldValue}>
              {d.cliente.solicitanteNome || d.cliente.nomeRazao}
            </Text>
          </View>
          <View style={styles.clientCellNarrow}>
            <Text style={styles.fieldLabel}>Telefone / WhatsApp</Text>
            <Text style={styles.fieldValue}>{d.cliente.telefone || "—"}</Text>
          </View>
          {d.cliente.email ? (
            <View style={styles.clientCellWide}>
              <Text style={styles.fieldLabel}>E-mail</Text>
              <Text style={styles.fieldValue}>{d.cliente.email}</Text>
            </View>
          ) : null}
          {d.vendedorNome ? (
            <View style={styles.clientCellNarrow}>
              <Text style={styles.fieldLabel}>Atendimento</Text>
              <Text style={styles.fieldValue}>{d.vendedorNome}</Text>
            </View>
          ) : null}
          {d.cliente.endereco ? (
            <View style={styles.clientCellFull}>
              <Text style={styles.fieldLabel}>Endereço</Text>
              <Text style={styles.fieldValue}>{d.cliente.endereco}</Text>
            </View>
          ) : null}
        </View>

        {/* Itens da Proposta */}
        <Text style={styles.sectionTitle}>Itens Orçados</Text>
        <View style={[styles.tableHeader, { backgroundColor: accent }]}>
          <Text style={styles.colIdx}>#</Text>
          <Text style={styles.colDesc}>Descrição / Especificação Técnica</Text>
          <Text style={styles.colQty}>Qtd.</Text>
          <Text style={styles.colUnit}>Unitário</Text>
          <Text style={styles.colTotal}>Total</Text>
        </View>

        {d.itens.map((it) => (
          <View key={it.ordem} style={styles.tableRow}>
            <Text style={styles.colIdx}>{String(it.ordem).padStart(2, "0")}</Text>
            <View style={styles.colDesc}>
              <Text style={styles.itemTitle}>
                {sanitizeTextoSemTerceirizacao(it.tituloServico, "Serviço Gráfico")}
              </Text>
              {it.especificacao ? <Text style={styles.itemDetail}>{it.especificacao}</Text> : null}
              {it.acabamentosTexto ? (
                <Text style={styles.itemDetail}>Acabamentos: {it.acabamentosTexto}</Text>
              ) : null}
              <Text style={styles.itemDetail}>
                Prazo de entrega: {it.prazoDiasUteis} {it.prazoDiasUteis === 1 ? "dia útil" : "dias úteis"}
                {it.condicaoPagamentoTexto ? ` • Pagamento: ${it.condicaoPagamentoTexto}` : ""}
              </Text>
            </View>
            <Text style={styles.colQty}>
              {`${formatNumberBR(it.quantidade, 0, 0)} ${it.unidadeComercial}`}
            </Text>
            <Text style={styles.colUnit}>
              {`R$ ${formatNumberBR(it.valorUnitario, 3, 3)}`}
            </Text>
            <Text style={[styles.colTotal, { fontFamily: "Helvetica-Bold" }]}>
              {formatBRL(it.valorTotal)}
            </Text>
          </View>
        ))}

        {/* Condições Comerciais + Total */}
        <View style={styles.totalsWrap}>
          <View style={styles.condBox}>
            <Text style={styles.fieldLabel}>Condição de Pagamento</Text>
            <Text style={styles.fieldValue}>{d.condicaoPagamentoTexto}</Text>
            {d.prazoEntregaTexto ? (
              <>
                <Text style={[styles.fieldLabel, { marginTop: 6 }]}>Prazo de Entrega</Text>
                <Text style={styles.fieldValue}>{d.prazoEntregaTexto}</Text>
              </>
            ) : null}
            <Text style={[styles.fieldLabel, { marginTop: 6 }]}>Validade da Proposta</Text>
            <Text style={styles.fieldValue}>{d.validadeDias} dias a partir da emissão</Text>
          </View>

          {d.exibirValorTotal !== false ? (
            <View style={[styles.totalBox, { borderColor: accent }]}>
              {(d.descontoValor && d.descontoValor > 0) ||
              (d.acrescimoValor && d.acrescimoValor > 0) ||
              (d.freteValor && d.freteValor > 0) ? (
                <View style={styles.totalRow}>
                  <Text>Subtotal itens:</Text>
                  <Text>{formatBRL(d.subtotalItens ?? d.valorTotal)}</Text>
                </View>
              ) : null}
              {d.descontoValor && d.descontoValor > 0 ? (
                <View style={styles.totalRow}>
                  <Text>{d.descontoLabel || "Desconto"}:</Text>
                  <Text>- {formatBRL(d.descontoValor)}</Text>
                </View>
              ) : null}
              {d.acrescimoValor && d.acrescimoValor > 0 ? (
                <View style={styles.totalRow}>
                  <Text>Acréscimo:</Text>
                  <Text>+ {formatBRL(d.acrescimoValor)}</Text>
                </View>
              ) : null}
              {d.freteValor && d.freteValor > 0 ? (
                <View style={styles.totalRow}>
                  <Text>Frete:</Text>
                  <Text>+ {formatBRL(d.freteValor)}</Text>
                </View>
              ) : null}
              <View style={styles.totalGrandRow}>
                <Text>TOTAL:</Text>
                <Text style={{ color: accent }}>{formatBRL(d.valorTotal)}</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Observações Comerciais */}
        {d.observacoesComerciais ? (
          <View style={styles.obsBox}>
            <Text style={styles.fieldLabel}>Observações Comerciais</Text>
            <Text style={styles.obsText}>{d.observacoesComerciais}</Text>
          </View>
        ) : null}

        {/* Rodapé */}
        <View style={styles.footer} fixed>
          <Text>{d.empresa.nomeFantasia} — Orçamento #{d.codigoExibicao}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

export async function renderOrcamentoPdfBuffer(
  input: OrcamentoPdfDocumentInput,
): Promise<Buffer> {
  const buf = await renderToBuffer(<OrcamentoPdfDocument d={input} />);
  return Buffer.from(buf);
}
