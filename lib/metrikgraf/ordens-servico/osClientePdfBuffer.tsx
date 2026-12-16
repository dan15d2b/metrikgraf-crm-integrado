import React from "react";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatBRL } from "@/lib/metrikgraf/format";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import type { OrcamentoPdfEmpresaInfo } from "@/lib/metrikgraf/orcamentos/orcamentoPdfBuffer";

export interface OsClientePdfInput {
  codigoOs: string;
  codigoOrcamento?: string | null;
  dataEmissao: string;
  prazoEntrega: string;
  modalidadeEntrega: string;
  localEntrega?: string | null;
  vendedorNome?: string | null;
  tituloServico: string;
  quantidade: number;
  unidadeComercial: string;
  valorTotal: number;
  valorPago: number;
  saldoRestante: number;
  condicaoPagamentoTexto: string;
  formaPagamentoPrevista: string;
  situacaoFinanceiraLabel: string;
  observacoesCliente?: string | null;
  empresa: OrcamentoPdfEmpresaInfo & {
    localizacaoUrl?: string | null;
    horarioFuncionamento?: string | null;
  };
  cliente: {
    nomeRazao: string;
    cpfCnpj?: string | null;
    solicitanteNome?: string | null;
    telefone?: string | null;
    email?: string | null;
  };
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 42,
    paddingHorizontal: 32,
    fontSize: 9.5,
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
    marginBottom: 14,
  },
  brandBox: {
    maxWidth: "62%",
  },
  logo: {
    width: 110,
    height: 36,
    objectFit: "contain",
    marginBottom: 4,
  },
  empresaNome: {
    fontSize: 13.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  empresaSub: {
    fontSize: 8,
    color: "#475569",
    marginTop: 2,
  },
  docBadge: {
    alignItems: "flex-end",
  },
  docBadgeTitle: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    letterSpacing: 0.7,
  },
  docBadgeCode: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
  },
  docBadgeMeta: {
    fontSize: 8,
    color: "#475569",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: "#475569",
    marginBottom: 5,
    marginTop: 10,
  },
  boxGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 0.8,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 9,
    backgroundColor: "#f8fafc",
  },
  cellWide: {
    width: "60%",
    paddingRight: 8,
    marginBottom: 5,
  },
  cellNarrow: {
    width: "40%",
    marginBottom: 5,
  },
  cellFull: {
    width: "100%",
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 7.2,
    color: "#64748b",
    textTransform: "uppercase",
  },
  fieldValue: {
    fontSize: 9.2,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 1.5,
  },
  serviceBox: {
    borderWidth: 0.9,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 10,
    backgroundColor: "#ffffff",
  },
  serviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 0.6,
    borderBottomColor: "#e2e8f0",
    paddingBottom: 7,
    marginBottom: 7,
  },
  serviceTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    maxWidth: "74%",
  },
  serviceQty: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
  },
  finGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  finCard: {
    flex: 1,
    borderWidth: 0.8,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 8,
    backgroundColor: "#f8fafc",
  },
  finCardLabel: {
    fontSize: 7.5,
    color: "#64748b",
    textTransform: "uppercase",
  },
  finCardValue: {
    fontSize: 11.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 2,
  },
  pickupBox: {
    marginTop: 10,
    borderWidth: 0.9,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 9,
    backgroundColor: "#f8fafc",
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 32,
    right: 32,
    borderTopWidth: 0.6,
    borderTopColor: "#cbd5e1",
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

function OsClientePdfDocument({ d }: { d: OsClientePdfInput }): React.ReactElement {
  const accent =
    d.empresa.accentHex && /^#[0-9a-fA-F]{6}$/.test(d.empresa.accentHex)
      ? d.empresa.accentHex
      : "#0f172a";

  const titulo = sanitizeTextoSemTerceirizacao(d.tituloServico, "Serviço Gráfico");

  return (
    <Document title={`Comprovante O.S. ${d.codigoOs}`} author={d.empresa.nomeFantasia}>
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { borderBottomColor: accent }]}>
          <View style={styles.brandBox}>
            {d.empresa.logoUrl ? <Image src={d.empresa.logoUrl} style={styles.logo} /> : null}
            <Text style={styles.empresaNome}>{d.empresa.nomeFantasia}</Text>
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
            <Text style={styles.docBadgeTitle}>ORDEM DE SERVIÇO • VIA DO CLIENTE</Text>
            <Text style={[styles.docBadgeCode, { color: accent }]}>{d.codigoOs}</Text>
            <Text style={styles.docBadgeMeta}>Emissão: {d.dataEmissao}</Text>
            {d.codigoOrcamento ? (
              <Text style={styles.docBadgeMeta}>Ref. Orç.: {d.codigoOrcamento}</Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Dados do Cliente</Text>
        <View style={styles.boxGrid}>
          <View style={styles.cellWide}>
            <Text style={styles.fieldLabel}>Cliente / Razão Social</Text>
            <Text style={styles.fieldValue}>{d.cliente.nomeRazao}</Text>
          </View>
          <View style={styles.cellNarrow}>
            <Text style={styles.fieldLabel}>CPF / CNPJ</Text>
            <Text style={styles.fieldValue}>{d.cliente.cpfCnpj || "—"}</Text>
          </View>
          <View style={styles.cellWide}>
            <Text style={styles.fieldLabel}>Solicitante</Text>
            <Text style={styles.fieldValue}>
              {d.cliente.solicitanteNome || d.cliente.nomeRazao}
            </Text>
          </View>
          <View style={styles.cellNarrow}>
            <Text style={styles.fieldLabel}>Telefone / WhatsApp</Text>
            <Text style={styles.fieldValue}>{d.cliente.telefone || "—"}</Text>
          </View>
          {d.vendedorNome ? (
            <View style={styles.cellNarrow}>
              <Text style={styles.fieldLabel}>Atendimento</Text>
              <Text style={styles.fieldValue}>{d.vendedorNome}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Serviço Contratado & Prazo de Entrega</Text>
        <View style={styles.serviceBox}>
          <View style={styles.serviceRow}>
            <Text style={styles.serviceTitle}>{titulo}</Text>
            <Text style={styles.serviceQty}>
              {d.quantidade.toLocaleString("pt-BR")} {d.unidadeComercial}
            </Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <View>
              <Text style={styles.fieldLabel}>Previsão / Data de Entrega</Text>
              <Text style={styles.fieldValue}>{d.prazoEntrega}</Text>
            </View>
            <View>
              <Text style={styles.fieldLabel}>Modalidade</Text>
              <Text style={styles.fieldValue}>
                {d.modalidadeEntrega}
                {d.localEntrega ? ` — ${d.localEntrega}` : ""}
              </Text>
            </View>
          </View>
          {d.observacoesCliente ? (
            <View style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 0.6, borderTopColor: "#e2e8f0" }}>
              <Text style={styles.fieldLabel}>Observações</Text>
              <Text style={{ fontSize: 8.5, color: "#334155", marginTop: 2 }}>{d.observacoesCliente}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Valores & Condições de Pagamento</Text>
        <View style={styles.finGrid}>
          <View style={styles.finCard}>
            <Text style={styles.finCardLabel}>Valor Total</Text>
            <Text style={styles.finCardValue}>{formatBRL(d.valorTotal)}</Text>
          </View>
          <View style={styles.finCard}>
            <Text style={styles.finCardLabel}>Entrada / Valor Pago</Text>
            <Text style={[styles.finCardValue, { color: "#047857" }]}>{formatBRL(d.valorPago)}</Text>
          </View>
          <View style={styles.finCard}>
            <Text style={styles.finCardLabel}>Saldo Restante</Text>
            <Text style={[styles.finCardValue, { color: d.saldoRestante > 0 ? "#b91c1c" : "#0f172a" }]}>
              {formatBRL(d.saldoRestante)}
            </Text>
          </View>
        </View>
        <View style={[styles.pickupBox, { marginTop: 6 }]}>
          <Text style={styles.fieldLabel}>Forma / Condição de Pagamento • Situação ({d.situacaoFinanceiraLabel})</Text>
          <Text style={styles.fieldValue}>
            {d.formaPagamentoPrevista} — {d.condicaoPagamentoTexto}
          </Text>
        </View>

        <View style={styles.pickupBox}>
          <Text style={styles.fieldLabel}>Localização & Orientações para Retirada</Text>
          {d.empresa.endereco ? (
            <Text style={styles.fieldValue}>{d.empresa.endereco}</Text>
          ) : null}
          {d.empresa.horarioFuncionamento ? (
            <Text style={{ fontSize: 8.5, color: "#334155", marginTop: 2 }}>
              Horário: {d.empresa.horarioFuncionamento}
            </Text>
          ) : null}
          {d.empresa.localizacaoUrl ? (
            <Text style={{ fontSize: 8, color: "#1d4ed8", marginTop: 2 }}>
              Mapa: {d.empresa.localizacaoUrl}
            </Text>
          ) : null}
          <Text style={{ fontSize: 8.5, color: "#334155", marginTop: 4 }}>
            Ao retirar o pedido, informe o número {d.codigoOs} no balcão.
          </Text>
        </View>

        <View style={styles.footer} fixed>
          <Text>{d.empresa.nomeFantasia}</Text>
          <Text>Comprovante de O.S. {d.codigoOs} • Via do Cliente</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderOsClientePdfBuffer(input: OsClientePdfInput): Promise<Buffer> {
  return renderToBuffer(<OsClientePdfDocument d={input} />);
}
