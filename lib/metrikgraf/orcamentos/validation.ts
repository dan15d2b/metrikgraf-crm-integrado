import type { OrcamentoRecord } from "@/lib/metrikgraf/orcamentos/defaults";
import type { ClienteSnapshot } from "@/lib/metrikgraf/validators/orcamentos";

export interface PlanoFieldErrors {
  dimensoes?: string;
  substrato?: string;
}

export interface ItemFieldErrors {
  tituloServico?: string;
  quantidade?: string;
  custoTerceirizado?: string;
  planos: Record<string, PlanoFieldErrors>;
}

export interface DraftFieldErrors {
  clienteNome?: string;
  semItens?: string;
  itens: Record<string, ItemFieldErrors>;
  hasErrors: boolean;
  firstMessage: string | null;
  firstInvalidItemIdx: number | null;
}

const defaultTranslate = (s: string) => s;

/**
 * Coleta erros de validação campo a campo do rascunho de orçamento.
 * Fonte única da verdade usada tanto para destacar campos em vermelho na tela
 * quanto para bloquear Salvar, Proposta, WhatsApp e Gerar O.S. com mensagem clara.
 */
export function collectDraftFieldErrors(
  currentDraft: OrcamentoRecord,
  t: (s: string) => string = defaultTranslate,
): DraftFieldErrors {
  const result: DraftFieldErrors = {
    itens: {},
    hasErrors: false,
    firstMessage: null,
    firstInvalidItemIdx: null,
  };

  const recordFirst = (msg: string, itemIdx: number | null) => {
    result.hasErrors = true;
    if (!result.firstMessage) {
      result.firstMessage = msg;
      result.firstInvalidItemIdx = itemIdx;
    }
  };

  if (currentDraft.cliente.nomeRazao.trim().length < 2) {
    const msg = t("Informe o nome do cliente (mínimo 2 caracteres).");
    result.clienteNome = t("Informe o nome do cliente");
    recordFirst(msg, null);
  }

  if (!Array.isArray(currentDraft.itens) || currentDraft.itens.length === 0) {
    const msg = t("Adicione pelo menos 1 item antes de salvar o orçamento.");
    result.semItens = msg;
    recordFirst(msg, null);
    return result;
  }

  for (let i = 0; i < currentDraft.itens.length; i += 1) {
    const it = currentDraft.itens[i]!;
    const itemLabel = String(i + 1).padStart(2, "0");
    const itemErr: ItemFieldErrors = { planos: {} };

    if (!it.tituloServico.trim()) {
      itemErr.tituloServico = t("Informe a descrição do item");
      recordFirst(
        `${t("Preencha a descrição/título do item")} ${itemLabel} ${t("antes de continuar.")}`,
        i,
      );
    }

    if (!Number.isFinite(it.quantidade) || it.quantidade <= 0) {
      itemErr.quantidade = t("Qtd. > 0");
      recordFirst(`${t("Informe uma quantidade maior que zero no item")} ${itemLabel}.`, i);
    }

    if (it.ehTerceirizado) {
      if (
        it.custoTerceirizado !== null &&
        it.custoTerceirizado !== undefined &&
        it.custoTerceirizado < 0
      ) {
        itemErr.custoTerceirizado = t("Não pode ser negativo");
        recordFirst(
          `${t("O valor de custo terceirizado do item")} ${itemLabel} ${t("não pode ser negativo.")}`,
          i,
        );
      }
      if (itemErr.tituloServico || itemErr.quantidade || itemErr.custoTerceirizado) {
        result.itens[it.id] = itemErr;
      }
      continue;
    }

    if (!Array.isArray(it.planos) || it.planos.length === 0) {
      recordFirst(
        `${t("Preencha as dimensões (LxA) e o substrato do item")} ${itemLabel} ${t("antes de continuar.")}`,
        i,
      );
    } else {
      for (const pl of it.planos) {
        const plErr: PlanoFieldErrors = {};
        if (pl.larguraCm <= 0 || pl.alturaCm <= 0) {
          plErr.dimensoes = t("Informe LxA");
        }
        if (!pl.substratoCodigo && !pl.substratoPerfilKey) {
          plErr.substrato = t("Escolha o material");
        }
        if (plErr.dimensoes || plErr.substrato) {
          itemErr.planos[pl.id] = plErr;
          recordFirst(
            `${t("Preencha as dimensões (LxA) e o substrato do item")} ${itemLabel} ${t("antes de continuar.")}`,
            i,
          );
        }
      }
    }

    if (
      itemErr.tituloServico ||
      itemErr.quantidade ||
      itemErr.custoTerceirizado ||
      Object.keys(itemErr.planos).length > 0
    ) {
      result.itens[it.id] = itemErr;
    }
  }

  return result;
}

export function validateDraftBeforePersist(
  currentDraft: OrcamentoRecord,
  t: (s: string) => string = defaultTranslate,
): string | null {
  return collectDraftFieldErrors(currentDraft, t).firstMessage;
}

function normalizeText(value?: string | null): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function normalizeDigits(value?: string | null): string {
  return (value ?? "").replace(/\D/g, "");
}

/**
 * Identifica orçamentos anteriores pertencentes ao mesmo cliente do rascunho atual
 * (por contactId, CPF/CNPJ normalizado ou razão social normalizada), excluindo o orçamento aberto.
 */
export function filterOrcamentosDoCliente(
  orcamentos: OrcamentoRecord[],
  cliente: Pick<ClienteSnapshot, "clienteId" | "nomeRazao" | "cpfCnpj">,
  currentContactId: string | null | undefined,
  currentOrcamentoId: string,
): OrcamentoRecord[] {
  const targetContactId = currentContactId || cliente.clienteId || null;
  const targetDoc = normalizeDigits(cliente.cpfCnpj);
  const targetName = normalizeText(cliente.nomeRazao);

  if (!targetContactId && targetDoc.length < 11 && targetName.length < 2) {
    return [];
  }

  return orcamentos
    .filter((o) => {
      if (o.id === currentOrcamentoId) return false;
      const oContact = o.contactId || o.cliente?.clienteId || null;
      if (targetContactId && oContact && targetContactId === oContact) return true;
      const oDoc = normalizeDigits(o.cliente?.cpfCnpj);
      if (targetDoc.length >= 11 && oDoc.length >= 11 && targetDoc === oDoc) return true;
      const oName = normalizeText(o.cliente?.nomeRazao);
      if (targetName.length >= 2 && oName.length >= 2 && targetName === oName) return true;
      return false;
    })
    .sort((a, b) => {
      const ta = new Date(a.atualizadoEm || a.criadoEm || 0).getTime();
      const tb = new Date(b.atualizadoEm || b.criadoEm || 0).getTime();
      return tb - ta;
    });
}
