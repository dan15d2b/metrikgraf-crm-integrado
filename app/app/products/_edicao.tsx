"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  corpoDaEdicao,
  rascunhoDaEdicao,
  sincronizadoDeOrigem,
  type RascunhoDaEdicao,
} from "@/lib/catalogo/edicao-do-produto";
import type { Produto } from "@/lib/schemas/produtos";

import { CatalogProductAiPresentation } from "./_apresentacao-ia";

interface CadastroOpcaoItem {
  id: string;
  nome: string;
  preset_origem_codigo?: string | null;
  categoria?: string;
}

interface CadastrosTecnicosLite {
  maquinas: CadastroOpcaoItem[];
  substratos: CadastroOpcaoItem[];
  acabamentos: CadastroOpcaoItem[];
}

/**
 * O FORMULÁRIO DE EDIÇÃO — o que a tela nunca teve.
 *
 * A tela só deixava criar, importar, desativar e mexer nas fotos; para
 * consertar um preço ou uma descrição era preciso reimportar a planilha, e a
 * planilha de propósito não grava nem `descricao` nem `ativo`. O `PATCH`
 * `/api/v1/products/:id` já aceita mudança parcial desde o começo — faltava
 * quem o chamasse.
 *
 * As duas decisões têm régua própria, em `lib/catalogo/edicao-do-produto.ts`
 * (teste sem DOM): grava só o que mudou, e `origem` externa abre tudo
 * somente leitura com o aviso de que o lugar de editar é a origem — a próxima
 * sincronização sobrescreveria. Fotos seguem livres pelo botão de sempre: a
 * integração não mexe nelas.
 */
export function EdicaoDoProduto({
  produto,
  urlsDasFotos,
  apresentacaoLigada = false,
  aoFechar,
}: {
  produto: Produto;
  urlsDasFotos: Record<string, string>;
  apresentacaoLigada?: boolean;
  aoFechar: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [aba, setAba] = React.useState<"geral" | "tecnica">("geral");
  const [rascunho, setRascunho] = React.useState<RascunhoDaEdicao>(() => rascunhoDaEdicao(produto));
  const [salvando, setSalvando] = React.useState(false);
  const [cadastros, setCadastros] = React.useState<CadastrosTecnicosLite | null>(null);
  const [carregandoCadastros, setCarregandoCadastros] = React.useState(false);
  const [erroCadastros, setErroCadastros] = React.useState(false);
  const [subindoDoc, setSubindoDoc] = React.useState(false);
  const docInputRef = React.useRef<HTMLInputElement>(null);
  const initialDocs = React.useMemo(() => {
    const cfg = produto.config_tecnica_grafica as Record<string, unknown> | null | undefined;
    if (!cfg || !Array.isArray(cfg.documentos)) return [];
    return cfg.documentos.filter(
      (d): d is { path: string; nome: string; tamanho_bytes?: number } =>
        Boolean(d) &&
        typeof d === "object" &&
        typeof (d as { path?: unknown }).path === "string" &&
        typeof (d as { nome?: unknown }).nome === "string",
    );
  }, [produto.config_tecnica_grafica]);
  const [documentos, setDocumentos] = React.useState(initialDocs);

  async function subirDocumento(file: File) {
    setSubindoDoc(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/v1/products/${produto.id}/documentos`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { documentos: Array<{ path: string; nome: string; tamanho_bytes?: number }> };
        error?: { message?: string };
      } | null;
      if (!res.ok || !json?.data) {
        toast.error(json?.error?.message ?? t("Falha ao enviar documento."));
        return;
      }
      setDocumentos(json.data.documentos);
      toast.success(t("Documento anexado ao produto"));
      router.refresh();
    } catch {
      toast.error(t("Falha ao enviar documento."));
    } finally {
      setSubindoDoc(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  }

  async function removerDocumento(docPath: string) {
    setSubindoDoc(true);
    try {
      const res = await fetch(
        `/api/v1/products/${produto.id}/documentos?path=${encodeURIComponent(docPath)}`,
        { method: "DELETE" },
      );
      const json = (await res.json().catch(() => null)) as {
        data?: { documentos: Array<{ path: string; nome: string; tamanho_bytes?: number }> };
      } | null;
      if (res.ok && json?.data) {
        setDocumentos(json.data.documentos);
        toast.success(t("Documento removido"));
        router.refresh();
      }
    } finally {
      setSubindoDoc(false);
    }
  }

  const somenteLeitura = sincronizadoDeOrigem(produto.origem);
  const desabilitado = somenteLeitura || salvando;

  async function abrirAbaTecnica() {
    setAba("tecnica");
    if (cadastros !== null || carregandoCadastros) return;
    setCarregandoCadastros(true);
    setErroCadastros(false);
    try {
      const res = await apiClient.get<{ data: CadastrosTecnicosLite }>("/api/v1/mg/cadastros");
      const data = res?.data;
      setCadastros({
        maquinas: Array.isArray(data?.maquinas) ? data.maquinas : [],
        substratos: Array.isArray(data?.substratos) ? data.substratos : [],
        acabamentos: Array.isArray(data?.acabamentos) ? data.acabamentos : [],
      });
    } catch (e) {
      setErroCadastros(true);
      showApiError(e);
    } finally {
      setCarregandoCadastros(false);
    }
  }

  async function salvar() {
    const { corpo, erro } = corpoDaEdicao(rascunho, produto, t);
    if (erro) {
      toast.error(erro);
      return;
    }
    if (Object.keys(corpo).length === 0) {
      toast.error(t("Nada para alterar."));
      return;
    }
    setSalvando(true);
    try {
      await apiClient.patch(`/api/v1/products/${produto.id}`, corpo);
      toast.success(t("Produto atualizado"));
      aoFechar();
      router.refresh();
    } catch (e) {
      showApiError(e);
    } finally {
      setSalvando(false);
    }
  }

  function toggleAcabamento(codigo: string) {
    setRascunho((prev) => {
      const atual = prev.acabamentos_padrao_codigos ?? [];
      const existe = atual.includes(codigo);
      return {
        ...prev,
        acabamentos_padrao_codigos: existe
          ? atual.filter((c) => c !== codigo)
          : [...atual, codigo],
      };
    });
  }

  return (
    <div className="border-t bg-muted/30 p-3" data-testid={`edicao-${produto.codigo}`}>
      {somenteLeitura ? (
        <p
          className="mb-3 rounded-md border border-warning bg-warning-bg p-3 text-sm text-warning-fg"
          data-testid="aviso-sincronizado"
        >
          {t("Sincronizado de")} {produto.origem}.{" "}
          {t("Edite na origem: o que você mudar aqui é sobrescrito na próxima sincronização.")}
        </p>
      ) : null}

      <div className="mb-3 flex flex-wrap gap-1 border-b pb-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={aba === "geral"}
          onClick={() => setAba("geral")}
          data-testid="aba-catalogo-geral"
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            aba === "geral"
              ? "bg-primary text-primary-foreground"
              : "bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          {t("Dados do Catálogo")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === "tecnica"}
          onClick={() => void abrirAbaTecnica()}
          data-testid="aba-catalogo-tecnica"
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            aba === "tecnica"
              ? "bg-primary text-primary-foreground"
              : "bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          {t("Configuração técnica")}
        </button>
      </div>

      {aba === "geral" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              {t("Código")}
              <input
                value={rascunho.codigo}
                onChange={(e) => setRascunho({ ...rascunho, codigo: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-codigo"
              />
            </label>
            <label className="text-sm">
              {t("Nome")}
              <input
                value={rascunho.nome}
                onChange={(e) => setRascunho({ ...rascunho, nome: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-nome"
              />
            </label>
            <label className="text-sm sm:col-span-2">
              {t("Descrição")}
              <textarea
                value={rascunho.descricao}
                onChange={(e) => setRascunho({ ...rascunho, descricao: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                disabled={desabilitado}
                data-testid="edicao-descricao"
              />
            </label>
            <label className="text-sm">
              {t("Marca")}
              <input
                value={rascunho.marca}
                onChange={(e) => setRascunho({ ...rascunho, marca: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-marca"
              />
            </label>
            <label className="text-sm">
              {t("Categoria")}
              <input
                value={rascunho.categoria}
                onChange={(e) => setRascunho({ ...rascunho, categoria: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-categoria"
              />
            </label>
            <label className="text-sm">
              {t("Preço de venda")}
              <input
                value={rascunho.preco}
                onChange={(e) => setRascunho({ ...rascunho, preco: e.target.value })}
                placeholder="5.499,00"
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-preco"
              />
            </label>
            <label className="text-sm">
              {t("Custo")} <span className="text-muted-foreground">{t("(opcional)")}</span>
              <input
                value={rascunho.custo}
                onChange={(e) => setRascunho({ ...rascunho, custo: e.target.value })}
                placeholder="4.100,00"
                className="mt-1 h-9 w-full rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-custo"
              />
            </label>
          </div>

          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={rascunho.controla_estoque}
              onChange={(e) => setRascunho({ ...rascunho, controla_estoque: e.target.checked })}
              disabled={desabilitado}
              data-testid="edicao-controla-estoque"
            />
            {t("Controlar estoque deste produto")}
          </label>
          {rascunho.controla_estoque ? (
            <label className="mt-2 block text-sm">
              {t("Quantidade")}
              <input
                value={rascunho.quantidade}
                onChange={(e) => setRascunho({ ...rascunho, quantidade: e.target.value })}
                className="mt-1 h-9 w-32 rounded-md border px-3"
                disabled={desabilitado}
                data-testid="edicao-quantidade"
              />
            </label>
          ) : null}

          {apresentacaoLigada ? (
            <CatalogProductAiPresentation product={produto} photoUrls={urlsDasFotos} />
          ) : null}
        </>
      ) : (
        <div className="space-y-3" data-testid="painel-config-tecnica">
          <p className="text-xs text-muted-foreground">
            {t("Parâmetros técnicos padrão usados automaticamente ao incluir este produto em Orçamentos Técnicos.")}
          </p>

          {erroCadastros && !carregandoCadastros ? (
            <div
              className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              data-testid="erro-cadastros-tecnicos"
            >
              <span>{t("Erro ao carregar cadastros técnicos.")}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void abrirAbaTecnica()}
                data-testid="retentar-cadastros-tecnicos"
              >
                {t("Atualizar")}
              </Button>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm">
              {t("Largura padrão (cm)")}
              <input
                value={rascunho.largura_padrao_cm}
                onChange={(e) => setRascunho({ ...rascunho, largura_padrao_cm: e.target.value })}
                placeholder="21"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3"
                disabled={desabilitado}
                data-testid="edicao-largura-padrao"
              />
            </label>
            <label className="text-sm">
              {t("Altura padrão (cm)")}
              <input
                value={rascunho.altura_padrao_cm}
                onChange={(e) => setRascunho({ ...rascunho, altura_padrao_cm: e.target.value })}
                placeholder="29,7"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3"
                disabled={desabilitado}
                data-testid="edicao-altura-padrao"
              />
            </label>
            <label className="text-sm">
              {t("Sangria padrão (mm)")}
              <input
                value={rascunho.sangria_padrao_mm}
                onChange={(e) => setRascunho({ ...rascunho, sangria_padrao_mm: e.target.value })}
                placeholder="3"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3"
                disabled={desabilitado}
                data-testid="edicao-sangria-padrao"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              {t("Margem padrão (%)")}
              <input
                value={rascunho.margem_padrao_pct}
                onChange={(e) => setRascunho({ ...rascunho, margem_padrao_pct: e.target.value })}
                placeholder="35"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3"
                disabled={desabilitado}
                data-testid="edicao-margem-padrao"
              />
            </label>
            <label className="text-sm">
              {t("Impostos padrão (%)")} <span className="text-muted-foreground">{t("(opcional)")}</span>
              <input
                value={rascunho.impostos_padrao_pct}
                onChange={(e) => setRascunho({ ...rascunho, impostos_padrao_pct: e.target.value })}
                placeholder="14,7"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3"
                disabled={desabilitado}
                data-testid="edicao-impostos-padrao"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              {t("Substrato padrão")}
              <select
                value={rascunho.substrato_padrao_codigo}
                onChange={(e) =>
                  setRascunho({ ...rascunho, substrato_padrao_codigo: e.target.value })
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                disabled={desabilitado || carregandoCadastros}
                data-testid="edicao-substrato-padrao"
              >
                <option value="">{t("Nenhum (escolher no orçamento)")}</option>
                {(cadastros?.substratos ?? []).map((s) => {
                  const code = s.preset_origem_codigo || s.id;
                  return (
                    <option key={s.id} value={code}>
                      {s.nome}
                    </option>
                  );
                })}
                {rascunho.substrato_padrao_codigo &&
                !(cadastros?.substratos ?? []).some(
                  (s) => (s.preset_origem_codigo || s.id) === rascunho.substrato_padrao_codigo,
                ) ? (
                  <option value={rascunho.substrato_padrao_codigo}>
                    {rascunho.substrato_padrao_codigo}
                  </option>
                ) : null}
              </select>
            </label>

            <label className="text-sm">
              {t("Máquina padrão")}
              <select
                value={rascunho.maquina_padrao_codigo}
                onChange={(e) =>
                  setRascunho({ ...rascunho, maquina_padrao_codigo: e.target.value })
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                disabled={desabilitado || carregandoCadastros}
                data-testid="edicao-maquina-padrao"
              >
                <option value="">{t("Nenhuma (escolher no orçamento)")}</option>
                {(cadastros?.maquinas ?? []).map((m) => {
                  const code = m.preset_origem_codigo || m.id;
                  return (
                    <option key={m.id} value={code}>
                      {m.nome}
                    </option>
                  );
                })}
                {rascunho.maquina_padrao_codigo &&
                !(cadastros?.maquinas ?? []).some(
                  (m) => (m.preset_origem_codigo || m.id) === rascunho.maquina_padrao_codigo,
                ) ? (
                  <option value={rascunho.maquina_padrao_codigo}>
                    {rascunho.maquina_padrao_codigo}
                  </option>
                ) : null}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={rascunho.trava_fibra}
              onChange={(e) => setRascunho({ ...rascunho, trava_fibra: e.target.checked })}
              disabled={desabilitado}
              data-testid="edicao-trava-fibra"
            />
            {t("Travar sentido da fibra na imposição")}
          </label>

          <div>
            <p className="mb-1.5 text-sm">{t("Acabamentos padrão")}</p>
            {carregandoCadastros ? (
              <p className="text-xs text-muted-foreground">{t("Carregando acabamentos...")}</p>
            ) : (cadastros?.acabamentos ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("Nenhum acabamento técnico cadastrado ainda.")}
              </p>
            ) : (
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border bg-background p-2">
                {(cadastros?.acabamentos ?? []).map((ac) => {
                  const code = ac.preset_origem_codigo || ac.id;
                  const checked = rascunho.acabamentos_padrao_codigos.includes(code);
                  return (
                    <label
                      key={ac.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${
                        checked
                          ? "border-primary bg-primary/10 font-medium text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={desabilitado}
                        onChange={() => toggleAcabamento(code)}
                        className="h-3.5 w-3.5"
                      />
                      <span>{ac.nome}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Documentos / PDFs anexos do produto (enviáveis no Inbox e na vitrine pública) */}
      <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">{t("Documentos / PDFs do Produto")}</p>
            <p className="text-xs text-muted-foreground">
              {t("Anexe PDF de portfólio, tabela de tiragens ou gabarito para enviar na conversa e exibir na vitrine.")}
            </p>
          </div>
          {!somenteLeitura && documentos.length < 5 && (
            <>
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void subirDocumento(f);
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={subindoDoc}
                onClick={() => docInputRef.current?.click()}
              >
                {subindoDoc ? t("Enviando…") : t("+ Anexar PDF / Documento")}
              </Button>
            </>
          )}
        </div>
        {documentos.length > 0 && (
          <ul className="mt-2.5 space-y-1.5">
            {documentos.map((doc) => (
              <li
                key={doc.path}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium">{doc.nome}</span>
                {!somenteLeitura && (
                  <button
                    type="button"
                    disabled={subindoDoc}
                    onClick={() => void removerDocumento(doc.path)}
                    className="shrink-0 font-semibold text-destructive hover:underline"
                  >
                    {t("Remover")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        {somenteLeitura ? null : (
          <Button onClick={() => void salvar()} disabled={salvando} data-testid="salvar-edicao">
            {t(salvando ? "Salvando…" : "Salvar alterações")}
          </Button>
        )}
        <Button variant="ghost" onClick={aoFechar} data-testid="fechar-edicao">
          {t("Cancelar")}
        </Button>
      </div>
    </div>
  );
}
