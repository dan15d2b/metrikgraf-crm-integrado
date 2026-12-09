import { describe, expect, it } from "vitest";
import { renderOrcamentoPdfBuffer } from "../orcamentoPdfBuffer";

describe("renderOrcamentoPdfBuffer — PDF A4 de Orçamento para WhatsApp", () => {
  it("gera um PDF válido (%PDF-) com dados da ContCorte e itens comerciais", async () => {
    const buf = await renderOrcamentoPdfBuffer({
      codigoExibicao: "001126.01",
      dataEmissao: "09/12/2026",
      validadeDias: 30,
      vendedorNome: "Daniel",
      condicaoPagamentoTexto: "PIX — À Vista (100%)",
      prazoEntregaTexto: "4 dias úteis após aprovação da arte.",
      observacoesComerciais: "Início da produção condicionado à aprovação final da arte.",
      freteValor: 0,
      valorTotal: 377,
      empresa: {
        nomeFantasia: "ContCorte Serviços Gráficos",
        razaoSocial: "ContCorte Serviços Gráficos e Comunicação Visual Ltda",
        cnpj: "02.047.027/0001-65",
        inscricaoEstadual: "07.381.902/001-55",
        telefone: "(61) 3344-8200",
        email: "contato@contcorte.com.br",
        endereco: "Brasília/DF",
        logoUrl: null,
        accentHex: "#0f172a",
      },
      cliente: {
        nomeRazao: "HU Brasil - Comunicação",
        cpfCnpj: "11.222.333/0001-81",
        solicitanteNome: "Vitor Cardoso",
        telefone: "(61) 99824-6034",
        email: "vitor@hubrasil.com.br",
        endereco: "Asa Norte — Brasília/DF",
      },
      itens: [
        {
          ordem: 1,
          tituloServico: "Cartão de Visita",
          quantidade: 1000,
          unidadeComercial: "Un",
          especificacao: "9×5 cm • 4x4 • Papel Couché Brilho 300g",
          acabamentosTexto: "Guilhotina, Laminação BOPP Fosca",
          prazoDiasUteis: 4,
          valorUnitario: 0.377,
          valorTotal: 377,
        },
      ],
    });

    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});
