"use client";

import React, { useMemo } from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import {
  resolveSubstrateFamily,
  SUBSTRATE_FAMILIES,
  type SubstrateFamilyId,
} from "@/lib/metrikgraf/catalog/categories";
import {
  formatDimensionsLabel,
  inferSubstrateProfileName,
  inferSubstrateSpec,
  readExtraVariationsFromSubstrate,
  type SubstrateVariationItem,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  CheckboxField,
  CurrencyField,
  FichaActions,
  FichaHeader,
  FieldGroupLabel,
  NumericField,
  PercentField,
  SectionCard,
  SelectField,
  TextField,
} from "./CadastrosShared";
import {
  createSubstrateDefaultsForFamily,
  FAMILY_COLORS,
  type PresetCatalogItem,
  type SubstrateRecord,
} from "./types";

function getNum(obj: Record<string, unknown>, key: string, fallback = 0): number {
  const v = obj[key];
  return typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? fallback) || fallback;
}

function getBool(obj: Record<string, unknown>, key: string, fallback = false): boolean {
  const v = obj[key];
  return typeof v === "boolean" ? v : fallback;
}

function getStr(obj: Record<string, unknown>, key: string, fallback = ""): string {
  const v = obj[key];
  return typeof v === "string" ? v : fallback;
}

export function FichaSubstrato({
  substrate,
  presets: _presets,
  saving,
  onChange,
  onSave,
  onDuplicate,
  onDelete,
  onImportPreset: _onImportPreset,
  onOpenPresetModal: _onOpenPresetModal,
}: {
  substrate: SubstrateRecord;
  presets: PresetCatalogItem[];
  saving: boolean;
  onChange: (next: SubstrateRecord) => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImportPreset: (preset: PresetCatalogItem) => void;
  onOpenPresetModal: () => void;
}) {
  const t = useT();
  const familia = resolveSubstrateFamily(substrate.categoria);
  const familyMeta = SUBSTRATE_FAMILIES.find((f) => f.id === familia)!;
  const badgeColor = FAMILY_COLORS[familia] ?? "var(--crm-accent)";
  const regras = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;

  const setRegra = (key: string, val: unknown) => {
    onChange({
      ...substrate,
      regras_calculo_json: { ...regras, [key]: val },
    });
  };

  const handleCategoryChange = (nextFam: SubstrateFamilyId) => {
    const def = createSubstrateDefaultsForFamily(nextFam);
    onChange({
      ...substrate,
      categoria: nextFam,
      formato_tipo: def.formato_tipo,
      sentido_fibra: def.sentido_fibra,
      unidade_compra: def.unidade_compra,
      unidade_consumo: def.unidade_consumo,
      fator_conversao: def.fator_conversao,
      aceita_retalho_util: def.aceita_retalho_util,
      regras_calculo_json: def.regras_calculo_json,
    });
  };

  const custoPorConsumo = useMemo(() => {
    const conv = Math.max(0.0001, substrate.fator_conversao);
    return substrate.custo_unitario / conv;
  }, [substrate.custo_unitario, substrate.fator_conversao]);

  const areaChapaM2 = useMemo(() => {
    if (substrate.largura_mm <= 0 || substrate.altura_mm <= 0) return 0;
    return (substrate.largura_mm / 1000) * (substrate.altura_mm / 1000);
  }, [substrate.largura_mm, substrate.altura_mm]);

  const perfilNome =
    typeof regras.perfil_nome === "string" && regras.perfil_nome.trim()
      ? regras.perfil_nome
      : inferSubstrateProfileName(substrate);
  const variacaoSpec =
    typeof regras.variacao_especificacao === "string" && regras.variacao_especificacao.trim()
      ? regras.variacao_especificacao
      : inferSubstrateSpec(substrate);
  const extraVariations = useMemo(
    () => readExtraVariationsFromSubstrate(substrate),
    [substrate]
  );

  const saveVariations = (nextList: SubstrateVariationItem[]) => {
    setRegra("variacoes_extras", nextList);
  };

  const handleAddVariation = () => {
    const newVar: SubstrateVariationItem = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      especificacao: variacaoSpec,
      formatoLabel: formatDimensionsLabel({
        formatoTipo: substrate.formato_tipo,
        larguraMm: substrate.largura_mm,
        alturaMm: substrate.altura_mm,
      }),
      larguraMm: substrate.largura_mm,
      alturaMm: substrate.altura_mm,
      gramaturaG: substrate.gramatura_g,
      espessuraMm: substrate.espessura_mm,
      custoUnitario: substrate.custo_unitario,
      unidadeCompra: substrate.unidade_compra,
      unidadeConsumo: substrate.unidade_consumo,
      fatorConversao: substrate.fator_conversao,
      estoqueAtual: 0,
      ativo: true,
    };
    saveVariations([...extraVariations, newVar]);
  };

  const handleUpdateVariation = (id: string, patch: Partial<SubstrateVariationItem>) => {
    saveVariations(
      extraVariations.map((v) => {
        if (v.id !== id) return v;
        const merged = { ...v, ...patch };
        merged.formatoLabel = formatDimensionsLabel({
          formatoTipo: substrate.formato_tipo,
          larguraMm: merged.larguraMm,
          alturaMm: merged.alturaMm,
        });
        return merged;
      })
    );
  };

  return (
    <div className="space-y-5">
      <FichaHeader
        title={t("Ficha Técnica do Substrato")}
        categoryLabel={t(familyMeta.label)}
        badgeColor={badgeColor}
        isNew={substrate.isNew}
        presetCode={substrate.preset_origem_codigo}
        ativo={substrate.ativo}
        onToggleAtivo={() => onChange({ ...substrate, ativo: !substrate.ativo })}
      />

      <SectionCard>
        <FieldGroupLabel label={t("Identificação & Formato de Estoque")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={t("Nome do Substrato / Material")}
            value={substrate.nome}
            onChange={(nome) => onChange({ ...substrate, nome })}
            colSpan={2}
          />
          <TextField
            label={t("Perfil / Família Base (ex.: Papel Couché)")}
            value={perfilNome}
            onChange={(val) => setRegra("perfil_nome", val)}
            placeholder={t("Agrupa variações no orçamento")}
          />
          <TextField
            label={t("Variação / Gramatura Padrão (ex.: 170g, 3mm)")}
            value={variacaoSpec}
            onChange={(val) => setRegra("variacao_especificacao", val)}
            placeholder="Ex.: 90g, 115g, 440g..."
          />
          <SelectField
            label={t("Categoria (6 Famílias)")}
            value={familia}
            onChange={(val) => handleCategoryChange(val as SubstrateFamilyId)}
            options={SUBSTRATE_FAMILIES.map((f) => ({ value: f.id, label: t(f.label) }))}
          />
          <SelectField
            label={t("Formato de Estoque")}
            value={substrate.formato_tipo}
            onChange={(val) =>
              onChange({
                ...substrate,
                formato_tipo: val as SubstrateRecord["formato_tipo"],
              })
            }
            options={[
              { value: "folha", label: t("Folha Plana (Papel / Cartão)") },
              { value: "chapa", label: t("Chapa / Barra (ACM / PVC / MDF / Metalon)") },
              { value: "bobina", label: t("Bobina / Rolo Contínuo (Vinil / Lona / Tecido)") },
            ]}
          />
        </div>
      </SectionCard>

      <SectionCard>
        {familia === "papeis" && (
          <>
            <FieldGroupLabel
              label={t("Papéis & Cartões (Dimensão, Gramatura & Fibra)")}
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 3)} m²/fl` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Largura Folha (mm)")} value={substrate.largura_mm} min={1} onValueChange={(v) => onChange({ ...substrate, largura_mm: v })} />
              <NumericField label={t("Altura Folha (mm)")} value={substrate.altura_mm} min={0} onValueChange={(v) => onChange({ ...substrate, altura_mm: v })} />
              <NumericField label={t("Gramatura (g/m²)")} value={substrate.gramatura_g} min={0} onValueChange={(v) => onChange({ ...substrate, gramatura_g: v })} />
              <NumericField label={t("Espessura (mm)")} value={substrate.espessura_mm} min={0} step={0.01} onValueChange={(v) => onChange({ ...substrate, espessura_mm: v })} />
              <SelectField
                label={t("Sentido da Fibra")}
                value={substrate.sentido_fibra}
                onChange={(val) => onChange({ ...substrate, sentido_fibra: val as SubstrateRecord["sentido_fibra"] })}
                options={[
                  { value: "longa", label: t("Fibra Longa (altura)") },
                  { value: "curta", label: t("Fibra Curta (largura)") },
                  { value: "livre", label: t("Livre / Sem restrição") },
                ]}
              />
              <SelectField
                label={t("Origem")}
                value={substrate.origem}
                onChange={(origem) => onChange({ ...substrate, origem })}
                options={[
                  { value: "Nacional", label: t("Nacional") },
                  { value: "Importado", label: t("Importado") },
                ]}
              />
            </div>
          </>
        )}

        {familia === "bobinas_vinis" && (
          <>
            <FieldGroupLabel
              label={t("Bobina / Vinil / Lona (Boca Útil & Comprimento)")}
              badge={areaChapaM2 > 0 ? `${t("Rolo =")} ${formatNumberBR(areaChapaM2, 2, 2)} m²` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Boca / Largura (mm)")} value={substrate.largura_mm} min={1} onValueChange={(v) => onChange({ ...substrate, largura_mm: v })} />
              <NumericField
                label={t("Comprimento Rolo (mm)")}
                hint={`${formatNumberBR(substrate.altura_mm / 1000, 1, 1)} m`}
                value={substrate.altura_mm}
                min={0}
                step={1000}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField label={t("Espessura (mm)")} value={substrate.espessura_mm} min={0} step={0.01} onValueChange={(v) => onChange({ ...substrate, espessura_mm: v })} />
              <NumericField label={t("Gramatura Lona (g/m²)")} value={substrate.gramatura_g} min={0} onValueChange={(v) => onChange({ ...substrate, gramatura_g: v })} />
              <NumericField label={t("Perda Inicial Ponta (cm)")} value={getNum(regras, "perda_inicial_cm", 20)} min={0} onValueChange={(v) => setRegra("perda_inicial_cm", v)} />
              <SelectField
                label={t("Origem")}
                value={substrate.origem}
                onChange={(origem) => onChange({ ...substrate, origem })}
                options={[
                  { value: "Nacional", label: t("Nacional") },
                  { value: "Importado", label: t("Importado") },
                ]}
              />
            </div>
          </>
        )}

        {(familia === "chapas_rigidas" || familia === "madeiras") && (
          <>
            <FieldGroupLabel
              label={
                familia === "madeiras"
                  ? t("Madeiras / MDF (Chapa & Usinagem)")
                  : t("Chapas Rígidas (PVC / Acrílico / PS)")
              }
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 2)} m²/chapa` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Largura Chapa (mm)")} value={substrate.largura_mm} min={1} onValueChange={(v) => onChange({ ...substrate, largura_mm: v })} />
              <NumericField label={t("Altura Chapa (mm)")} value={substrate.altura_mm} min={0} onValueChange={(v) => onChange({ ...substrate, altura_mm: v })} />
              <NumericField label={t("Espessura (mm)")} value={substrate.espessura_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...substrate, espessura_mm: v })} />
              <NumericField label={t("Peso Chapa (kg)")} value={substrate.peso_kg} min={0} step={0.5} onValueChange={(v) => onChange({ ...substrate, peso_kg: v })} />
              <NumericField label={t("Margem Borda Aspire (mm)")} value={getNum(regras, "margem_chapa_mm", 15)} min={0} onValueChange={(v) => setRegra("margem_chapa_mm", v)} />
              <NumericField label={t("Alívio Fresa / Kerf (mm)")} value={getNum(regras, "alivio_fresa_mm", 9)} min={0} step={0.5} onValueChange={(v) => setRegra("alivio_fresa_mm", v)} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CheckboxField
                label={t("Compatível Router CNC")}
                checked={getBool(regras, "compativel_router", true)}
                onChange={(c) => setRegra("compativel_router", c)}
              />
              <CheckboxField
                label={t("Compatível Laser CO2")}
                checked={getBool(regras, "compativel_laser", familia === "madeiras")}
                onChange={(c) => setRegra("compativel_laser", c)}
              />
            </div>
          </>
        )}

        {familia === "fachadas_metalon" && (
          <>
            <FieldGroupLabel
              label={t("Materiais p/ Fachadas (ACM, Metalon & Perfis)")}
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 2)} m²` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Largura / Perfil (mm)")} value={substrate.largura_mm} min={1} onValueChange={(v) => onChange({ ...substrate, largura_mm: v })} />
              <NumericField
                label={t("Altura / Compr. (mm)")}
                hint={`${formatNumberBR(substrate.altura_mm / 10, 0, 0)} cm`}
                value={substrate.altura_mm}
                min={0}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField label={t("Espessura (mm)")} value={substrate.espessura_mm} min={0} step={0.1} onValueChange={(v) => onChange({ ...substrate, espessura_mm: v })} />
              <NumericField label={t("Peso Unitário (kg)")} value={substrate.peso_kg} min={0} step={0.5} onValueChange={(v) => onChange({ ...substrate, peso_kg: v })} />
              <NumericField label={t("Lâmina Alumínio (mm)")} value={getNum(regras, "espessura_aluminio_mm", 0.21)} min={0} step={0.01} onValueChange={(v) => setRegra("espessura_aluminio_mm", v)} />
              <NumericField label={t("Aba V-Groove Padrão (mm)")} value={getNum(regras, "aba_vgroove_padrao_mm", 40)} min={0} onValueChange={(v) => setRegra("aba_vgroove_padrao_mm", v)} />
            </div>
            <CheckboxField
              label={t("Habilitar Bandeja ACM / Dobra V-Groove + Encaixe Metalon")}
              sublabel={t("Permite cálculo automático de bandeja vertical-first e estrutura metálica no orçamento.")}
              checked={getBool(regras, "permite_bandeja_acm", true)}
              onChange={(c) => setRegra("permite_bandeja_acm", c)}
            />
          </>
        )}

        {familia === "tecidos_outros" && (
          <>
            <FieldGroupLabel label={t("Tecidos, Canvas & Brindes")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericField label={t("Largura (mm)")} value={substrate.largura_mm} min={1} onValueChange={(v) => onChange({ ...substrate, largura_mm: v })} />
              <NumericField label={t("Comprimento (mm)")} value={substrate.altura_mm} min={0} onValueChange={(v) => onChange({ ...substrate, altura_mm: v })} />
              <NumericField label={t("Gramatura (g/m²)")} value={substrate.gramatura_g} min={0} onValueChange={(v) => onChange({ ...substrate, gramatura_g: v })} />
              <PercentField label={t("Encolhimento Térmico")} step={0.5} value={getNum(regras, "encolhimento_termico_pct", 2)} onValueChange={(v) => setRegra("encolhimento_termico_pct", v)} />
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Compra → Consumo, Custos & Conversão")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SelectField
            label={t("Unidade de Compra")}
            value={substrate.unidade_compra}
            onChange={(unidade_compra) => onChange({ ...substrate, unidade_compra })}
            options={[
              { value: "folha", label: t("Folha") },
              { value: "resma", label: t("Resma (500 fls)") },
              { value: "milheiro", label: t("Milheiro (1.000 fls)") },
              { value: "chapa", label: t("Chapa") },
              { value: "rolo", label: t("Rolo / Bobina") },
              { value: "barra", label: t("Barra 6m") },
              { value: "m2", label: "m²" },
              { value: "unidade", label: t("Unidade") },
            ]}
          />
          <SelectField
            label={t("Unidade de Consumo (Motor)")}
            value={substrate.unidade_consumo}
            onChange={(unidade_consumo) => onChange({ ...substrate, unidade_consumo })}
            options={[
              { value: "folha", label: t("folha") },
              { value: "chapa", label: t("chapa") },
              { value: "m2", label: "m²" },
              { value: "metro_linear", label: t("metro_linear") },
              { value: "unidade", label: t("unidade") },
            ]}
          />
          <div>
            <NumericField
              label={t("Fator de Conversão")}
              value={substrate.fator_conversao}
              min={0.0001}
              step={1}
              onValueChange={(v) => onChange({ ...substrate, fator_conversao: v })}
            />
            {substrate.formato_tipo === "bobina" && substrate.unidade_compra === "rolo" && areaChapaM2 > 0 && (
              <button
                type="button"
                onClick={() => onChange({ ...substrate, fator_conversao: Math.round(areaChapaM2 * 100) / 100 })}
                className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold"
                style={{ color: "var(--crm-accent)" }}
              >
                <Calculator className="h-3 w-3" />
                {t("Aplicar")} {formatNumberBR(areaChapaM2, 2, 2)} m² {t("do rolo")}
              </button>
            )}
          </div>
          <CurrencyField
            label={`${t("Custo Compra")} / ${substrate.unidade_compra}`}
            value={substrate.custo_unitario}
            step={0.1}
            onValueChange={(v) => onChange({ ...substrate, custo_unitario: v })}
          />
          {substrate.formato_tipo === "folha" && (
            <CurrencyField
              label={t("Preço por kg (R$/kg)")}
              hint={
                areaChapaM2 > 0 && substrate.gramatura_g > 0
                  ? `${t("Auto R$/fl:")} ${formatBRL(
                      getNum(regras, "preco_por_kg", 0) * areaChapaM2 * (substrate.gramatura_g / 1000),
                    )}`
                  : undefined
              }
              value={getNum(regras, "preco_por_kg", 0)}
              step={0.1}
              onValueChange={(precoKg) => {
                const pesoFolhaKg = areaChapaM2 * (substrate.gramatura_g / 1000);
                const nextCustoFl =
                  precoKg > 0 && pesoFolhaKg > 0
                    ? Math.round(precoKg * pesoFolhaKg * 100) / 100
                    : substrate.custo_unitario;
                onChange({
                  ...substrate,
                  custo_unitario: nextCustoFl,
                  regras_calculo_json: { ...regras, preco_por_kg: precoKg },
                });
              }}
            />
          )}
          <PercentField
            label={t("Perda Técnica")}
            step={0.5}
            value={substrate.perda_tecnica_pct}
            onValueChange={(v) => onChange({ ...substrate, perda_tecnica_pct: v })}
          />
            <div
              className="flex flex-col justify-center rounded-lg border px-3 py-2"
              style={{ backgroundColor: "var(--crm-accent-soft)", borderColor: "var(--crm-accent)" }}
            >
              <span className="text-xs font-semibold" style={{ color: "var(--crm-accent)" }}>
                {t("Custo Consumo")} ({substrate.unidade_consumo})
              </span>
              <span className="font-mono text-sm font-bold tabular-nums" style={{ color: "var(--crm-text)" }}>
                {formatBRL(custoPorConsumo)}
                {substrate.formato_tipo === "chapa" && areaChapaM2 > 0 && (
                  <span className="ml-1.5 text-xs font-normal" style={{ color: "var(--crm-text-muted)" }}>
                    ({substrate.unidade_consumo === "m2"
                      ? `${formatBRL(custoPorConsumo * areaChapaM2)}/chapa`
                      : `${formatBRL(custoPorConsumo / areaChapaM2)}/m²`})
                  </span>
                )}
              </span>
            </div>
          </div>
          {substrate.formato_tipo === "chapa" && (
            <div
              className="mt-3 rounded-xl border p-3.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold" style={{ color: "var(--crm-text)" }}>
                    {t("Modo de Cálculo / Cobrança da Chapa")}
                  </div>
                  <div className="text-xs" style={{ color: "var(--crm-text-muted)" }}>
                    {t("Escolha se o orçamento cobra apenas a fração/pedaço usado (m² proporcional) ou se exige chapa inteira.")}
                  </div>
                </div>
                <select
                  value={getBool(regras, "calcula_fracao_digital", true) ? "fracao_m2" : "chapa_inteira"}
                  onChange={(e) => setRegra("calcula_fracao_digital", e.target.value === "fracao_m2")}
                  className="h-9 rounded-lg border px-3 text-xs font-bold outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="fracao_m2">{t("Fração proporcional (por m² / retalho)")}</option>
                  <option value="chapa_inteira">{t("Chapa inteira (exige chapa completa)")}</option>
                </select>
              </div>
            </div>
          )}
      </SectionCard>

      <SectionCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldGroupLabel
            label={t("Variações de Gramatura, Tamanhos & Preços")}
            badge={`${extraVariations.length + 1} ${extraVariations.length === 0 ? t("opção") : t("opções")}`}
          />
          <button
            type="button"
            onClick={handleAddVariation}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition hover:opacity-90"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Adicionar Variação")}
          </button>
        </div>

        <p className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
          {t("No orçamento, ao selecionar")} <strong>{perfilNome}</strong>{" "}
          {t("+ gramatura/espessura, o motor testa automaticamente todos os tamanhos cadastrados aqui para escolher o melhor nesting.")}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {substrate.formato_tipo === "bobina" && (
            <CheckboxField
              label={t("Permite soldar / emendar faixas (digital)")}
              checked={getBool(regras, "permite_soldar_digital", true)}
              onChange={(v) => setRegra("permite_soldar_digital", v)}
            />
          )}
          {substrate.formato_tipo === "chapa" && (
            <>
              <CheckboxField
                label={t("Imprimir espessura na proposta")}
                checked={getBool(regras, "imprimir_espessura", true)}
                onChange={(v) => setRegra("imprimir_espessura", v)}
              />
              <CheckboxField
                label={t("Calcula fração (m² proporcional)")}
                checked={getBool(regras, "calcula_fracao_digital", true)}
                onChange={(v) => setRegra("calcula_fracao_digital", v)}
              />
              <PercentField
                label={t("Aproveitar apara maior que")}
                step={1}
                value={getNum(regras, "aproveitar_apara_pct", 20)}
                onValueChange={(v) => setRegra("aproveitar_apara_pct", v)}
              />
            </>
          )}
          {substrate.formato_tipo === "folha" && (
            <NumericField
              label={t("Constante de Lombada (livros/revistas)")}
              value={getNum(regras, "constante_lombada", 42600)}
              min={0}
              step={100}
              onValueChange={(v) => setRegra("constante_lombada", v)}
            />
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
        >
          <div>
            <span className="font-bold">{variacaoSpec}</span>{" "}
            <span style={{ color: "var(--crm-text-muted)" }}>
              •{" "}
              {formatDimensionsLabel({
                formatoTipo: substrate.formato_tipo,
                larguraMm: substrate.largura_mm,
                alturaMm: substrate.altura_mm,
              })}
              {substrate.formato_tipo === "folha" && substrate.gramatura_g > 0 && substrate.largura_mm > 0 && substrate.altura_mm > 0
                ? ` • ${t("Resma")}: ${formatNumberBR(((substrate.largura_mm / 1000) * (substrate.altura_mm / 1000) * substrate.gramatura_g * 500) / 1000, 1, 1)} kg`
                : ""}
              {substrate.formato_tipo === "bobina" && substrate.largura_mm > 0
                ? ` • ${t("Metro linear")}: ${formatBRL(substrate.custo_unitario * (substrate.largura_mm / 1000))}/m`
                : ""}
            </span>
          </div>
          <span className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
            {t("Principal:")} {formatBRL(substrate.custo_unitario)}/{substrate.unidade_consumo}
          </span>
        </div>

        {extraVariations.length > 0 && (
          <div className="space-y-2">
            {extraVariations.map((v) => {
              const areaVarM2 = (v.larguraMm / 1000) * (v.alturaMm / 1000);
              const resmaKg =
                substrate.formato_tipo === "folha" && v.gramaturaG > 0 && areaVarM2 > 0
                  ? (areaVarM2 * v.gramaturaG * 500) / 1000
                  : 0;
              const metroLinearPreco =
                substrate.formato_tipo === "bobina" && v.larguraMm > 0
                  ? v.custoUnitario * (v.larguraMm / 1000)
                  : 0;
              const precoChapaTotal =
                substrate.formato_tipo === "chapa" && areaVarM2 > 0
                  ? v.custoUnitario * areaVarM2
                  : 0;

              return (
              <div
                key={v.id}
                className="grid grid-cols-2 items-end gap-2 rounded-xl border p-3 text-xs sm:grid-cols-12"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  opacity: v.ativo ? 1 : 0.55,
                }}
              >
                <div className="col-span-2 sm:col-span-3">
                  <label className="mb-0.5 block text-[11px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {substrate.formato_tipo === "chapa" ? t("Espessura / Cor") : t("Gramatura / Variação")}
                  </label>
                  <input
                    type="text"
                    value={v.especificacao}
                    onChange={(e) => handleUpdateVariation(v.id, { especificacao: e.target.value })}
                    placeholder={substrate.formato_tipo === "chapa" ? "Ex.: 3mm, 5mm, 10mm" : "Ex.: 90g, 150g, 300g"}
                    className="h-9 w-full rounded-lg border px-2.5 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Largura (mm)")}
                  </label>
                  <NumericInput
                    min={10}
                    value={v.larguraMm}
                    onValueChange={(larguraMm) => handleUpdateVariation(v.id, { larguraMm })}
                    className="h-9 w-full rounded-lg border px-2 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {substrate.formato_tipo === "bobina" ? t("Rolo (mm)") : t("Altura (mm)")}
                  </label>
                  <NumericInput
                    min={0}
                    value={v.alturaMm}
                    onValueChange={(alturaMm) => handleUpdateVariation(v.id, { alturaMm })}
                    className="h-9 w-full rounded-lg border px-2 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {substrate.formato_tipo === "chapa" ? t("Espessura (mm)") : t("Gramatura g/m²")}
                  </label>
                  {substrate.formato_tipo === "chapa" ? (
                    <NumericInput
                      min={0}
                      step={0.5}
                      value={v.espessuraMm}
                      onValueChange={(espessuraMm) => handleUpdateVariation(v.id, { espessuraMm })}
                      className="h-9 w-full rounded-lg border px-2 text-sm font-bold outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                    />
                  ) : (
                    <NumericInput
                      min={0}
                      value={v.gramaturaG}
                      onValueChange={(gramaturaG) => handleUpdateVariation(v.id, { gramaturaG })}
                      className="h-9 w-full rounded-lg border px-2 text-sm font-bold outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                    />
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Preço (R$)")}
                  </label>
                  <NumericInput
                    step={0.05}
                    min={0}
                    value={v.custoUnitario}
                    onValueChange={(custoUnitario) => handleUpdateVariation(v.id, { custoUnitario })}
                    className="h-9 w-full rounded-lg border px-2 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div className="flex items-center justify-end gap-1 sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleUpdateVariation(v.id, { ativo: !v.ativo })}
                    className="h-9 rounded-lg border px-1.5 text-[10.5px] font-bold"
                    style={{
                      borderColor: v.ativo ? "var(--crm-accent)" : "var(--crm-border)",
                      color: v.ativo ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                    }}
                    title={v.ativo ? t("Clique para marcar como 'Não usar'") : t("Clique para reativar")}
                  >
                    {v.ativo ? t("Usar") : t("Off")}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveVariations(extraVariations.filter((row) => row.id !== v.id))}
                    className="rounded-lg p-1.5"
                    style={{ color: "var(--crm-coral-fg)" }}
                    title={t("Remover variação")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {(resmaKg > 0 || metroLinearPreco > 0 || precoChapaTotal > 0) && (
                  <div className="col-span-2 sm:col-span-12 flex flex-wrap gap-3 border-t pt-1.5 text-xs font-mono" style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}>
                    {resmaKg > 0 && <span>{t("Peso Resma (500 fls)")}: <strong>{formatNumberBR(resmaKg, 1, 1)} kg</strong></span>}
                    {metroLinearPreco > 0 && <span>{t("Preço Metro Linear")}: <strong>{formatBRL(metroLinearPreco)}/m</strong></span>}
                    {precoChapaTotal > 0 && <span>{t("Chapa inteira")}: <strong>{formatBRL(precoChapaTotal)}</strong> ({formatNumberBR(areaVarM2, 2, 2)} m²)</span>}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Regras Técnicas Avançadas (Quebra, Lombada, Tinta, Vigência & Travas)")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PercentField
            label={t("% Quebra Adicional do Material")}
            step={0.5}
            value={getNum(regras, "pacqueb", 0)}
            onValueChange={(v) => setRegra("pacqueb", v)}
          />
          <PercentField
            label={t("Acréscimo de Tempo / Acerto (%)")}
            step={1}
            value={getNum(regras, "atmpac", 0)}
            onValueChange={(v) => setRegra("atmpac", v)}
          />
          <NumericField
            label={t("Multiplicador de Tinta / Absorção")}
            hint="1,0 = padrão • 1,2 = +20% tinta"
            value={getNum(regras, "tintmult", 1)}
            min={0.1}
            max={5}
            step={0.05}
            onValueChange={(v) => setRegra("tintmult", v)}
          />
          <NumericField
            label={t("Espessura p/ Lombada (mm/folha)")}
            hint={t("Usado em livros, apostilas e revistas")}
            value={getNum(regras, "clomb_mm_folha", substrate.espessura_mm || 0)}
            min={0}
            max={5}
            step={0.01}
            onValueChange={(v) => setRegra("clomb_mm_folha", v)}
          />
          {substrate.formato_tipo === "bobina" && (
            <NumericField
              label={t("Largura da Solda / Emenda (cm)")}
              value={getNum(regras, "largura_solda_cm", 3)}
              min={0}
              max={20}
              step={0.5}
              onValueChange={(v) => setRegra("largura_solda_cm", v)}
            />
          )}
          <div>
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Última Atualização do Preço")}
            </label>
            <input
              type="date"
              value={getStr(regras, "dtuaj", "")}
              onChange={(e) => setRegra("dtuaj", e.target.value)}
              className="h-10 w-full rounded-lg border px-2.5 text-xs outline-hidden"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
                color: "var(--crm-text)",
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Validade do Preço (Alerta no Orçamento)")}
            </label>
            <input
              type="date"
              value={getStr(regras, "dtvalpr", "")}
              onChange={(e) => setRegra("dtvalpr", e.target.value)}
              className="h-10 w-full rounded-lg border px-2.5 text-xs outline-hidden"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
                color: "var(--crm-text)",
              }}
            />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <CheckboxField
            label={t("Validar gramatura / espessura na máquina")}
            checked={getBool(regras, "checgr", true)}
            onChange={(v) => setRegra("checgr", v)}
          />
          <CheckboxField
            label={t("Validar medida na máquina")}
            checked={getBool(regras, "checmed", true)}
            onChange={(v) => setRegra("checmed", v)}
          />
          <CheckboxField
            label={t("Imprimir medida do substrato na proposta")}
            checked={getBool(regras, "impmed", true)}
            onChange={(v) => setRegra("impmed", v)}
          />
          <CheckboxField
            label={t("Imprimir gramatura / espessura na proposta")}
            checked={getBool(regras, "impgram", true)}
            onChange={(v) => setRegra("impgram", v)}
          />
        </div>
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Estoque & Banco de Retalho Útil")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NumericField label={t("Estoque Atual")} value={substrate.estoque_atual} min={0} onValueChange={(v) => onChange({ ...substrate, estoque_atual: v })} />
          <NumericField label={t("Estoque Mínimo (Alerta)")} value={substrate.estoque_minimo} min={0} onValueChange={(v) => onChange({ ...substrate, estoque_minimo: v })} />
          <NumericField label={t("Retalho Mín. W (mm)")} value={substrate.retalho_min_w_mm} min={0} onValueChange={(v) => onChange({ ...substrate, retalho_min_w_mm: v })} />
          <NumericField label={t("Retalho Mín. H (mm)")} value={substrate.retalho_min_h_mm} min={0} onValueChange={(v) => onChange({ ...substrate, retalho_min_h_mm: v })} />
        </div>
        <CheckboxField
          label={t("Aceita Cadastro de Retalho Útil no Estoque")}
          sublabel={t("Quando ativo, sobras maiores que a dimensão mínima acima geram saldo reaproveitável na O.S.")}
          checked={substrate.aceita_retalho_util}
          onChange={(aceita_retalho_util) => onChange({ ...substrate, aceita_retalho_util })}
        />
      </SectionCard>

      <FichaActions
        isNew={substrate.isNew}
        saving={saving}
        onSave={onSave}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    </div>
  );
}
