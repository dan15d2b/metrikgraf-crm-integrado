import { describe, expect, it } from "vitest";
import { mapContactRowToClienteRecord } from "@/lib/metrikgraf/orcamentos/repo";

describe("mapContactRowToClienteRecord", () => {
  it("ignora phone_whatsapp='sim' e formata phone_number corretamente", () => {
    const cli = mapContactRowToClienteRecord({
      id: "a1c8c6a8-1f1b-44d8-9e87-dbfd2da7bc1e",
      name: null,
      display_name: "Rossele",
      address_book_name: null,
      phone_number: "+5561981337812",
      phone_whatsapp: "sim",
      cpf_cnpj: null,
      email: null,
    });

    expect(cli.nome_razao).toBe("Rossele");
    expect(cli.telefone_solicitante).toBe("(61) 98133-7812");
    expect(cli.telefone_empresa).toBeNull();
  });

  it("prioriza name (Razão Social) sobre display_name (Fantasia) para clientes importados do GE", () => {
    const cli = mapContactRowToClienteRecord({
      id: "30220067-f0b8-4c3e-b04e-79f65156bcd8",
      name: "BRL Desenvolvimento e Treinamento Ltda",
      display_name: "BRL",
      phone_number: "+556135620262",
      phone_whatsapp: "sim",
      cpf_cnpj: "42325592000161",
      email: "financeiro@doisellis.com.br",
    });

    expect(cli.nome_razao).toBe("BRL Desenvolvimento e Treinamento Ltda");
    expect(cli.nome_fantasia).toBe("BRL");
    expect(cli.tipo_pessoa).toBe("PJ");
    expect(cli.cpf_cnpj).toBe("42.325.592/0001-61");
    expect(cli.telefone_solicitante).toBe("(61) 3562-0262");
  });
});
