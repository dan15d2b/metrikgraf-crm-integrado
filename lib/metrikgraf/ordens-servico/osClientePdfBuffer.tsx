import React from "react";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatBRL } from "@/lib/metrikgraf/format";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import type { OrcamentoPdfEmpresaInfo } from "@/lib/metrikgraf/orcamentos/orcamentoPdfBuffer";
import type { OsItemSnapshot } from "@/lib/metrikgraf/validators/ordensServico";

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
  itens?: OsItemSnapshot[];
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
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  itemsTableHeader: {
    flexDirection: "row",
    backgroundColor: "#0f172a",
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  itemsTableHeadCell: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
    textTransform: "uppercase",
  },
  itemsTableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 0.6,
    borderBottomColor: "#e2e8f0",
    alignItems: "flex-start",
  },
  colIdx: { width: "8%" },
  colDesc: { width: "54%", paddingRight: 6 },
  colQty: { width: "18%", textAlign: "right" },
  colTotal: { width: "20%", textAlign: "right" },
  itemTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  itemSub: {
    fontSize: 7.8,
    color: "#475569",
    marginTop: 1.5,
  },
  deliveryStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    padding: 9,
    backgroundColor: "#f8fafc",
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
  const itensList: OsItemSnapshot[] =
    Array.isArray(d.itens) && d.itens.length > 0
      ? d.itens
      : [
          {
            itemId: "single",
            numeroItem: 1,
            tituloServico: titulo,
            tipoOrcamentoNome: "Produção Gráfica",
            quantidade: Math.max(1, d.quantidade || 1),
            unidadeComercial: d.unidadeComercial || "Un",
            valorUnitario: Math.round((d.valorTotal / Math.max(1, d.quantidade || 1)) * 100) / 100,
            valorTotal: d.valorTotal,
            prazoDiasUteis: null,
            especificacaoResumo: "",
            acabamentosResumo: "",
            observacoes: null,
          },
        ];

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

        <Text style={styles.sectionTitle}>
          {itensList.length > 1
            ? `Itens do Pedido (${itensList.length} serviços) & Prazo de Entrega`
            : "Serviço Contratado & Prazo de Entrega"}
        </Text>
        <View style={styles.serviceBox}>
          <View style={[styles.itemsTableHeader, { backgroundColor: accent }]}>
            <Text style={[styles.itemsTableHeadCell, styles.colIdx]}>Item</Text>
            <Text style={[styles.itemsTableHeadCell, styles.colDesc]}>Serviço / Especificação</Text>
            <Text style={[styles.itemsTableHeadCell, styles.colQty]}>Qtde</Text>
            <Text style={[styles.itemsTableHeadCell, styles.colTotal]}>Valor</Text>
          </View>
          {itensList.map((it) => (
            <View key={it.itemId} style={styles.itemsTableRow}>
              <Text style={[styles.itemTitle, styles.colIdx]}>
                {String(it.numeroItem).padStart(2, "0")}
              </Text>
              <View style={styles.colDesc}>
                <Text style={styles.itemTitle}>
                  {sanitizeTextoSemTerceirizacao(it.tituloServico, "Serviço Gráfico")}
                </Text>
                {it.especificacaoResumo ? (
                  <Text style={styles.itemSub}>{it.especificacaoResumo}</Text>
                ) : null}
                {it.acabamentosResumo ? (
                  <Text style={styles.itemSub}>Acabamentos: {it.acabamentosResumo}</Text>
                ) : null}
              </View>
              <Text style={[styles.itemTitle, styles.colQty]}>
                {it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial}
              </Text>
              <Text style={[styles.itemTitle, styles.colTotal]}>
                {it.valorTotal > 0 ? formatBRL(it.valorTotal) : "—"}
              </Text>
            </View>
          ))}
          <View style={styles.deliveryStrip}>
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
            <View style={{ paddingHorizontal: 9, paddingBottom: 8, backgroundColor: "#f8fafc" }}>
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
