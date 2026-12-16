import { describe, expect, it } from "vitest";
import {
  lerMapaEtiquetasDoSettings,
  mesclarTagsParaContato,
} from "@/lib/waha/sync-labels-passivo";

describe("sync-labels-passivo (WhatsApp -> CRM unidirecional)", () => {
  it("lê mapa waha_label_map de organizations.settings nos formatos objeto e string", () => {
    const mapa = lerMapaEtiquetasDoSettings({
      waha_label_map: {
        "9": { name: "Pedido em Andamento", colorHex: "#9368cf" },
        "22": "Fornecedor",
        "": { name: "Ignorar" },
      },
    });
    expect(mapa).toEqual({
      "9": { name: "pedido em andamento", colorHex: "#9368cf" },
      "22": { name: "fornecedor", colorHex: null },
    });
  });

  it("mescla tags da conversa para contacts.tags preservando importado_ge e refletindo remoções", () => {
    // Adiciona fornecedor preservando importado_ge
    expect(mesclarTagsParaContato(["importado_ge"], [], ["fornecedor"])).toEqual([
      "importado_ge",
      "fornecedor",
    ]);

    // Remove fornecedor quando retirado no WhatsApp, mas mantém importado_ge
    expect(
      mesclarTagsParaContato(["importado_ge", "fornecedor"], ["fornecedor"], []),
    ).toEqual(["importado_ge"]);

    // Troca de tag
    expect(
      mesclarTagsParaContato(
        ["importado_ge", "fazer orçamento"],
        ["fazer orçamento"],
        ["pedido em andamento"],
      ),
    ).toEqual(["importado_ge", "pedido em andamento"]);
  });
});
