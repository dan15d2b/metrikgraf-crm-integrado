"use client";

import React, { useMemo, useState } from "react";
import { Calculator, Plus, RefreshCw, Ruler, Trash2 } from "lucide-react";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import {
  resolveSubstrateFamily,
  SUBSTRATE_FAMILIES,
  SUBSTRATE_FORMAT_OPTIONS,
  type SubstrateFamilyId,
  type SubstrateFormatTipo,
} from "@/lib/metrikgraf/catalog/categories";
import {
  formatDimensionsLabel,
  inferSubstrateProfileName,
  inferSubstrateSpec,
  readExtraVariationsFromSubstrate,
  type SubstrateVariationItem,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import {
  BULK_PADRAO_FAMILIA,
  calcularEspessuraFolhaMm,
  inferDefaultBulkPapel,
} from "@/lib/metrikgraf/engine/papelEspessura";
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
  type MachineRecord,
  type PresetCatalogItem,
  type SubstrateRecord,
} from "./types";

function createVariationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `var-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `var-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

const BULK_PRESET_ORDER: Array<{
  id: (typeof BULK_PADRAO_FAMILIA)[number]["id"];
  shortLabel: string;
}> = [
  { id: "couche", shortLabel: "Couché" },
  { id: "offset", shortLabel: "Offset" },
  { id: "cartao", shortLabel: "Cartão" },
  { id: "polen_reciclato", shortLabel: "Pólen" },
];

const METALON_BITOLAS: Array<{ label: string; w: number; h: number }> = [
  { label: "15×15", w: 15, h: 15 },
  { label: "20×20", w: 20, h: 20 },
  { label: "20×30", w: 30, h: 20 },
  { label: "25×25", w: 25, h: 25 },
  { label: "30×30", w: 30, h: 30 },
  { label: "40×20", w: 40, h: 20 },
  { label: "40×40", w: 40, h: 40 },
  { label: "50×30", w: 50, h: 30 },
  { label: "50×50", w: 50, h: 50 },
];

const METALON_CHAPAS: Array<{ label: string; value: string; mm: number }> = [
  { label: "#20 (0,90mm)", value: "#20 (0,90mm)", mm: 0.9 },
  { label: "#18 (1,20mm)", value: "#18 (1,20mm)", mm: 1.2 },
  { label: "#16 (1,50mm)", value: "#16 (1,50mm)", mm: 1.5 },
  { label: "#14 (1,90mm)", value: "#14 (1,90mm)", mm: 1.9 },
];

const LONA_BOCAS_MM = [1020, 1400, 1600, 2000, 2200, 2500, 3200] as const;
const LONA_GRAMATURAS = [280, 340, 380, 440, 510] as const;
const VINIL_BOCAS_MM = [1060, 1220, 1370, 1520] as const;

const CHAPA_PRESETS_RIGIDA: Array<{ label: string; w: number; h: number }> = [
  { label: "1,00×2,00m", w: 1000, h: 2000 },
  { label: "1,22×2,44m", w: 1220, h: 2440 },
  { label: "1,25×2,45m", w: 1250, h: 2450 },
  { label: "2,00×3,00m", w: 2000, h: 3000 },
];

const CHAPA_PRESETS_ACM: Array<{ label: string; w: number; h: number }> = [
  { label: "1,22×5,00m (ACM)", w: 1220, h: 5000 },
  { label: "1,50×5,00m (ACM)", w: 1500, h: 5000 },
  { label: "1,22×2,50m (ACM)", w: 1220, h: 2500 },
  { label: "1,00×2,00m (Chapa)", w: 1000, h: 2000 },
];

const CHAPA_PRESETS_MDF: Array<{ label: string; w: number; h: number }> = [
  { label: "1,85×2,75m (MDF)", w: 1850, h: 2750 },
  { label: "1,60×2,20m (Comp.)", w: 1600, h: 2200 },
  { label: "1,22×2,44m", w: 1220, h: 2440 },
];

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

function QuickPresetPills({
  label,
  items,
  activeKey,
  onSelect,
}: {
  label: string;
  items: Array<{ key: string; text: string }>;
  activeKey?: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span
        className="block text-[11px] font-semibold uppercase tracking-wide"
        style={{ color: "var(--crm-text-subtle)" }}
      >
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const active = activeKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              className="rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition hover:opacity-90"
              style={{
                borderColor: active ? "var(--crm-accent)" : "var(--crm-border-strong)",
                backgroundColor: active ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                color: active ? "var(--crm-accent-fg)" : "var(--crm-text)",
              }}
            >
              {item.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FichaSubstrato({
  substrate,
  presets: _presets,
  fornecedores = [],
  machines = [],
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
  fornecedores?: Array<{ id: string; nome: string }>;
  machines?: MachineRecord[];
  saving: boolean;
  onChange: (next: SubstrateRecord) => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImportPreset: (preset: PresetCatalogItem) => void;
  onOpenPresetModal: () => void;
}) {
  const t = useT();
  const [manualOverrideId, setManualOverrideId] = useState<string | null>(null);
  const familia = resolveSubstrateFamily(
    substrate.categoria,
    substrate.nome,
    substrate.formato_tipo,
  );
  const familyMeta = SUBSTRATE_FAMILIES.find((f) => f.id === familia) ?? SUBSTRATE_FAMILIES[0]!;
  const badgeColor = FAMILY_COLORS[familia] ?? "var(--crm-accent)";
  const regras = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;

  // Bulk & espessura automática SÓ fazem sentido para Folha Plana (nunca para Metalon, Tinta, Lona ou Unidade)
  const isPaperSheet = substrate.formato_tipo === "folha";
  const isLinearBar = substrate.formato_tipo === "barra" || familia === "perfis_metalon";
  const isLiquidOrInk = substrate.formato_tipo === "liquido" || familia === "tintas_quimicos";
  const isUnitAccessory = substrate.formato_tipo === "unidade" || familia === "led_acessorios";

  const inferredBulk = useMemo(
    () => inferDefaultBulkPapel(substrate.nome, substrate.categoria),
    [substrate.nome, substrate.categoria],
  );
  const rawBulk = regras.bulk_cm3_g;
  const hasStoredBulk =
    (typeof rawBulk === "number" && Number.isFinite(rawBulk) && rawBulk > 0) ||
    (typeof rawBulk === "string" && Number(rawBulk) > 0);
  const bulkCm3G = hasStoredBulk ? Number(rawBulk) : inferredBulk.bulk;
  const isManualEspessura =
    manualOverrideId === substrate.id || getBool(regras, "espessura_manual", false);

  const autoEspessuraCalc = useMemo(
    () =>
      calcularEspessuraFolhaMm({
        gramaturaG: substrate.gramatura_g,
        bulk: bulkCm3G,
        nome: substrate.nome,
        categoria: substrate.categoria,
      }),
    [substrate.gramatura_g, bulkCm3G, substrate.nome, substrate.categoria],
  );

  const bulkPresetPills = useMemo(
    () =>
      BULK_PRESET_ORDER.flatMap((item) => {
        const found = BULK_PADRAO_FAMILIA.find((f) => f.id === item.id);
        return found ? [{ id: found.id, shortLabel: item.shortLabel, bulk: found.bulk }] : [];
      }),
    [],
  );

  const setRegra = (key: string, val: unknown) => {
    onChange({
      ...substrate,
      regras_calculo_json: { ...regras, [key]: val },
    });
  };

  const setRegrasBatch = (patchRegras: Record<string, unknown>, patchSub?: Partial<SubstrateRecord>) => {
    onChange({
      ...substrate,
      ...(patchSub ?? {}),
      regras_calculo_json: { ...regras, ...patchRegras },
    });
  };

  const handleBulkChange = (nextBulk: number) => {
    const safeBulk = Math.max(0.2, Math.min(4, Number(nextBulk) || inferredBulk.bulk));
    const calc = calcularEspessuraFolhaMm({
      gramaturaG: substrate.gramatura_g,
      bulk: safeBulk,
      nome: substrate.nome,
      categoria: substrate.categoria,
    });
    setManualOverrideId(null);
    onChange({
      ...substrate,
      espessura_mm: substrate.gramatura_g > 0 ? calc.espessuraMm : substrate.espessura_mm,
      regras_calculo_json: {
        ...regras,
        bulk_cm3_g: safeBulk,
        espessura_manual: false,
        ...(substrate.gramatura_g > 0 ? { clomb_mm_folha: calc.espessuraMm } : {}),
      },
    });
  };

  const handleGramaturaChange = (nextGram: number) => {
    if (!isManualEspessura && isPaperSheet) {
      const calc = calcularEspessuraFolhaMm({
        gramaturaG: nextGram,
        bulk: bulkCm3G,
        nome: substrate.nome,
        categoria: substrate.categoria,
      });
      onChange({
        ...substrate,
        gramatura_g: nextGram,
        espessura_mm: nextGram > 0 ? calc.espessuraMm : 0,
        regras_calculo_json: {
          ...regras,
          bulk_cm3_g: bulkCm3G,
          espessura_manual: false,
          clomb_mm_folha: nextGram > 0 ? calc.espessuraMm : 0,
        },
      });
      return;
    }
    onChange({ ...substrate, gramatura_g: nextGram });
  };

  const handleManualEspessuraChange = (nextEsp: number) => {
    if (Math.abs(nextEsp - substrate.espessura_mm) <= 0.00001) {
      return;
    }
    if (isPaperSheet) {
      setManualOverrideId(substrate.id);
      onChange({
        ...substrate,
        espessura_mm: nextEsp,
        regras_calculo_json: {
          ...regras,
          espessura_manual: true,
          clomb_mm_folha: nextEsp,
        },
      });
      return;
    }
    onChange({ ...substrate, espessura_mm: nextEsp });
  };

  const handleCategoryChange = (nextFam: SubstrateFamilyId) => {
    const def = createSubstrateDefaultsForFamily(nextFam);
    setManualOverrideId(null);
    onChange({
      ...substrate,
      categoria: nextFam,
      formato_tipo: def.formato_tipo,
      largura_mm: def.largura_mm,
      altura_mm: def.altura_mm,
      gramatura_g: def.gramatura_g,
      espessura_mm: def.espessura_mm,
      sentido_fibra: def.sentido_fibra,
      unidade_compra: def.unidade_compra,
      unidade_consumo: def.unidade_consumo,
      fator_conversao: def.fator_conversao,
      aceita_retalho_util: def.aceita_retalho_util,
      regras_calculo_json: def.regras_calculo_json,
    });
  };

  const handleFormatChange = (nextFmt: SubstrateFormatTipo) => {
    const nextPatch: Partial<SubstrateRecord> = { formato_tipo: nextFmt };
    if (nextFmt === "barra") {
      nextPatch.unidade_compra = "barra";
      nextPatch.unidade_consumo = "metro_linear";
      nextPatch.altura_mm = substrate.altura_mm >= 1000 ? substrate.altura_mm : 6000;
      nextPatch.largura_mm = substrate.largura_mm > 0 && substrate.largura_mm < 1000 ? substrate.largura_mm : 20;
      nextPatch.fator_conversao = Math.round(((nextPatch.altura_mm ?? 6000) / 1000) * 100) / 100 || 6;
    } else if (nextFmt === "liquido") {
      nextPatch.unidade_compra = "litro";
      nextPatch.unidade_consumo = "ml";
      nextPatch.fator_conversao = 1000;
      nextPatch.largura_mm = 0;
      nextPatch.altura_mm = 0;
    } else if (nextFmt === "unidade") {
      nextPatch.unidade_compra = "unidade";
      nextPatch.unidade_consumo = "unidade";
      nextPatch.fator_conversao = 1;
      nextPatch.largura_mm = 0;
      nextPatch.altura_mm = 0;
    }
    onChange({ ...substrate, ...nextPatch });
  };

  const custoPorConsumo = useMemo(() => {
    const conv = Math.max(0.0001, substrate.fator_conversao);
    return substrate.custo_unitario / conv;
  }, [substrate.custo_unitario, substrate.fator_conversao]);

  const areaChapaM2 = useMemo(() => {
    if (isLinearBar || isLiquidOrInk || isUnitAccessory) return 0;
    if (substrate.largura_mm <= 0 || substrate.altura_mm <= 0) return 0;
    return (substrate.largura_mm / 1000) * (substrate.altura_mm / 1000);
  }, [isLinearBar, isLiquidOrInk, isUnitAccessory, substrate.largura_mm, substrate.altura_mm]);

  const secaoW = getNum(
    regras,
    "secao_largura_mm",
    substrate.largura_mm > 0 && substrate.largura_mm < 1000 ? substrate.largura_mm : 20,
  );
  const secaoH = getNum(regras, "secao_altura_mm", secaoW);
  const compBarraMm = getNum(
    regras,
    "comprimento_barra_mm",
    Math.max(substrate.largura_mm, substrate.altura_mm) >= 1000
      ? Math.max(substrate.largura_mm, substrate.altura_mm)
      : 6000,
  );
  const compBarraM = Math.max(0.1, compBarraMm / 1000);
  const custoMetroLinearBarra =
    substrate.unidade_compra === "barra"
      ? substrate.custo_unitario / compBarraM
      : custoPorConsumo;

  const rendimentoM2L = getNum(regras, "rendimento_m2_litro", 0);
  const custoM2Tinta =
    isLiquidOrInk && rendimentoM2L > 0 && substrate.custo_unitario > 0
      ? substrate.custo_unitario / rendimentoM2L
      : 0;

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
    [substrate],
  );

  const saveVariations = (nextList: SubstrateVariationItem[]) => {
    setRegra("variacoes_extras", nextList);
  };

  const handleAddVariation = () => {
    const newVar: SubstrateVariationItem = {
      id: createVariationId(),
      especificacao: variacaoSpec,
      formatoLabel: formatDimensionsLabel({
        formatoTipo: substrate.formato_tipo,
        larguraMm: substrate.largura_mm,
        alturaMm: substrate.altura_mm,
        secaoLarguraMm: isLinearBar ? secaoW : undefined,
        secaoAlturaMm: isLinearBar ? secaoH : undefined,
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
      }),
    );
  };

  const espessuraDivergeDoBulk =
    isPaperSheet &&
    substrate.gramatura_g > 0 &&
    Math.abs(substrate.espessura_mm - autoEspessuraCalc.espessuraMm) > 0.0005;

  const showDimensionalVariations =
    substrate.formato_tipo === "folha" ||
    substrate.formato_tipo === "bobina" ||
    substrate.formato_tipo === "chapa";

  return (
    <div className="space-y-6">
      <FichaHeader
        title={t("Ficha Técnica do Substrato / Insumo")}
        categoryLabel={t(familyMeta.label)}
        badgeColor={badgeColor}
        isNew={substrate.isNew}
        presetCode={substrate.preset_origem_codigo}
        ativo={substrate.ativo}
        onToggleAtivo={() => onChange({ ...substrate, ativo: !substrate.ativo })}
      />

      <SectionCard className="p-5 sm:p-6">
        <FieldGroupLabel label={t("Identificação, Família & Formato de Estoque")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={t("Nome do Substrato / Insumo")}
            value={substrate.nome}
            onChange={(nome) => onChange({ ...substrate, nome })}
            colSpan={2}
          />
          <TextField
            label={t("Perfil / Família Base (agrupa variações)")}
            value={perfilNome}
            onChange={(val) => setRegra("perfil_nome", val)}
            placeholder={t("Ex.: Papel Couché, Lona Frontlit, Perfil Metalon...")}
          />
          <TextField
            label={t("Variação / Especificação Padrão")}
            value={variacaoSpec}
            onChange={(val) => setRegra("variacao_especificacao", val)}
            placeholder={
              isLinearBar
                ? "Ex.: 20×20 #18"
                : isLiquidOrInk
                  ? "Ex.: Ciano 1L, Branco UV..."
                  : isUnitAccessory
                    ? "Ex.: 12V 20A, Nº 0..."
                    : "Ex.: 170g, 340g, 3mm..."
            }
          />
          <SelectField
            label={t("Família de Material (10 Famílias)")}
            value={familia}
            onChange={(val) => handleCategoryChange(val as SubstrateFamilyId)}
            options={SUBSTRATE_FAMILIES.map((f) => ({ value: f.id, label: t(f.label) }))}
          />
          <SelectField
            label={t("Formato de Estoque (6 Formatos)")}
            value={substrate.formato_tipo}
            onChange={(val) => handleFormatChange(val as SubstrateFormatTipo)}
            options={SUBSTRATE_FORMAT_OPTIONS.map((o) => ({ value: o.value, label: t(o.label) }))}
          />
        </div>
      </SectionCard>

      <SectionCard className="p-5 sm:p-6">
        {/* 1. PAPÉIS & CARTÕES */}
        {familia === "papeis" && (
          <>
            <FieldGroupLabel
              label={t("Papéis & Cartões (Dimensão, Gramatura & Fibra)")}
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 3)} m²/fl` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Largura Folha (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={t("Altura Folha (mm)")}
                value={substrate.altura_mm}
                min={0}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Gramatura (g/m²)")}
                value={substrate.gramatura_g}
                min={0}
                onValueChange={handleGramaturaChange}
              />
              <NumericField
                label={t("Espessura (mm)")}
                hint={isManualEspessura ? t("Manual") : t("Auto via Bulk")}
                value={substrate.espessura_mm}
                min={0}
                step={0.005}
                decimals={4}
                onValueChange={handleManualEspessuraChange}
              />
              <SelectField
                label={t("Sentido da Fibra")}
                value={substrate.sentido_fibra}
                onChange={(val) =>
                  onChange({ ...substrate, sentido_fibra: val as SubstrateRecord["sentido_fibra"] })
                }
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

        {/* 2. VINIS ADESIVOS, FILMES & LAMINAÇÕES */}
        {familia === "vinis_adesivos" && (
          <>
            <FieldGroupLabel
              label={t("Vinis Adesivos, Filmes & Laminações")}
              badge={
                areaChapaM2 > 0
                  ? `${t("Rolo =")} ${formatNumberBR(areaChapaM2, 2, 2)} m²`
                  : undefined
              }
            />
            {substrate.formato_tipo === "bobina" && (
              <QuickPresetPills
                label={t("Bocas comerciais rápidas (bobina)")}
                activeKey={String(substrate.largura_mm)}
                items={VINIL_BOCAS_MM.map((w) => ({
                  key: String(w),
                  text: `${(w / 1000).toFixed(2).replace(".", ",")} m`,
                }))}
                onSelect={(key) => {
                  const w = Number(key);
                  const h = substrate.altura_mm > 0 ? substrate.altura_mm : 50000;
                  onChange({
                    ...substrate,
                    largura_mm: w,
                    altura_mm: h,
                    ...(substrate.unidade_compra === "rolo"
                      ? { fator_conversao: Math.round((w / 1000) * (h / 1000) * 100) / 100 }
                      : {}),
                  });
                }}
              />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={substrate.formato_tipo === "bobina" ? t("Boca / Largura (mm)") : t("Largura (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={substrate.formato_tipo === "bobina" ? t("Comprimento Rolo (mm)") : t("Altura (mm)")}
                hint={
                  substrate.formato_tipo === "bobina" && substrate.altura_mm > 0
                    ? `${formatNumberBR(substrate.altura_mm / 1000, 1, 1)} m`
                    : undefined
                }
                value={substrate.altura_mm}
                min={0}
                step={substrate.formato_tipo === "bobina" ? 1000 : 10}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Espessura (µm / micras)")}
                hint={`${formatNumberBR(substrate.espessura_mm, 2, 3)} mm`}
                value={getNum(regras, "espessura_micras", Math.round(substrate.espessura_mm * 1000))}
                min={0}
                step={10}
                onValueChange={(micras) =>
                  setRegrasBatch(
                    { espessura_micras: micras },
                    { espessura_mm: Math.round((micras / 1000) * 1000) / 1000 },
                  )
                }
              />
              <SelectField
                label={t("Tipo de Vinil / Filme")}
                value={getStr(regras, "tipo_vinil", "Polimérico")}
                onChange={(v) => setRegra("tipo_vinil", v)}
                options={[
                  { value: "Monomérico", label: t("Monomérico (promocional)") },
                  { value: "Polimérico", label: t("Polimérico (média/alta duração)") },
                  { value: "Cast", label: t("Cast / Envelopamento") },
                  { value: "Perfurado", label: t("Perfurado (One Way Vision)") },
                  { value: "Jateado", label: t("Jateado (vidros)") },
                  { value: "BOPP", label: t("BOPP / Laminação") },
                  { value: "DTF", label: t("Filme PET DTF / DTF UV") },
                  { value: "Eletrostático", label: t("Eletrostático (sem cola)") },
                ]}
              />
              <SelectField
                label={t("Cola / Adesivo")}
                value={getStr(regras, "tipo_cola", "Permanente")}
                onChange={(v) => setRegra("tipo_cola", v)}
                options={[
                  { value: "Permanente", label: t("Permanente (acrílica)") },
                  { value: "Removível", label: t("Removível (sem resíduo)") },
                  { value: "Blockout", label: t("Blockout (fundo cinza/preto)") },
                  { value: "Airflow", label: t("Airflow / Antibolhas") },
                  { value: "Sem Cola", label: t("Sem Cola") },
                ]}
              />
              <NumericField
                label={t("Perda Inicial Ponta (cm)")}
                value={getNum(regras, "perda_inicial_cm", 20)}
                min={0}
                onValueChange={(v) => setRegra("perda_inicial_cm", v)}
              />
            </div>
          </>
        )}

        {/* 3. LONAS, BANNERS & TELAS */}
        {familia === "lonas_banners" && (
          <>
            <FieldGroupLabel
              label={t("Lonas, Banners & Telas (Boca Útil, Gramatura & Trama)")}
              badge={
                areaChapaM2 > 0
                  ? `${t("Rolo =")} ${formatNumberBR(areaChapaM2, 2, 2)} m²`
                  : undefined
              }
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <QuickPresetPills
                label={t("Bocas padrão de Lona")}
                activeKey={String(substrate.largura_mm)}
                items={LONA_BOCAS_MM.map((w) => ({
                  key: String(w),
                  text: `${(w / 1000).toFixed(2).replace(".", ",")}m`,
                }))}
                onSelect={(key) => {
                  const w = Number(key);
                  const h = substrate.altura_mm > 0 ? substrate.altura_mm : 50000;
                  onChange({
                    ...substrate,
                    largura_mm: w,
                    altura_mm: h,
                    ...(substrate.unidade_compra === "rolo"
                      ? { fator_conversao: Math.round((w / 1000) * (h / 1000) * 100) / 100 }
                      : {}),
                  });
                }}
              />
              <QuickPresetPills
                label={t("Gramaturas padrão de Lona")}
                activeKey={String(Math.round(substrate.gramatura_g))}
                items={LONA_GRAMATURAS.map((g) => ({
                  key: String(g),
                  text: `${g}g`,
                }))}
                onSelect={(key) => {
                  const g = Number(key);
                  setRegrasBatch({ variacao_especificacao: `${g}g` }, { gramatura_g: g });
                }}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Boca / Largura (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={t("Comprimento Rolo (mm)")}
                hint={`${formatNumberBR(substrate.altura_mm / 1000, 1, 1)} m`}
                value={substrate.altura_mm}
                min={0}
                step={1000}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Gramatura Lona (g/m²)")}
                value={substrate.gramatura_g}
                min={0}
                onValueChange={handleGramaturaChange}
              />
              <SelectField
                label={t("Tipo de Lona")}
                value={getStr(regras, "tipo_lona", "Frontlight")}
                onChange={(v) => setRegra("tipo_lona", v)}
                options={[
                  { value: "Frontlight", label: t("Frontlight (iluminação frontal)") },
                  { value: "Backlight", label: t("Backlight (translúcida luminoso)") },
                  { value: "Blockout", label: t("Blockout / Dupla Face") },
                  { value: "Mesh", label: t("Mesh / Perfurada (fachada c/ vento)") },
                ]}
              />
              <SelectField
                label={t("Trama / Fio & Acabamento")}
                value={getStr(regras, "trama_fio", "500×500")}
                onChange={(v) => setRegra("trama_fio", v)}
                options={[
                  { value: "200×300", label: "200×300 (Promocional)" },
                  { value: "500×500", label: "500×500 (Padrão Comercial)" },
                  { value: "1000×1000", label: "1000×1000 (Reforçada Fachada)" },
                ]}
              />
              <NumericField
                label={t("Perda Inicial Ponta (cm)")}
                value={getNum(regras, "perda_inicial_cm", 20)}
                min={0}
                onValueChange={(v) => setRegra("perda_inicial_cm", v)}
              />
            </div>
          </>
        )}

        {/* 4. CHAPAS RÍGIDAS & 7. MADEIRAS */}
        {(familia === "chapas_rigidas" || familia === "madeiras") && (
          <>
            <FieldGroupLabel
              label={
                familia === "madeiras"
                  ? t("Madeiras & Derivados (MDF, Compensado, Pinus)")
                  : t("Chapas Rígidas (PVC Expandido, PS, Acrílico, Policarbonato)")
              }
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 2)} m²/chapa` : undefined}
            />
            <QuickPresetPills
              label={t("Formatos comerciais rápidos de chapa")}
              activeKey={`${substrate.largura_mm}x${substrate.altura_mm}`}
              items={(familia === "madeiras" ? CHAPA_PRESETS_MDF : CHAPA_PRESETS_RIGIDA).map(
                (p) => ({
                  key: `${p.w}x${p.h}`,
                  text: p.label,
                }),
              )}
              onSelect={(key) => {
                const [wStr, hStr] = key.split("x");
                onChange({ ...substrate, largura_mm: Number(wStr), altura_mm: Number(hStr) });
              }}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Largura Chapa (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={t("Altura Chapa (mm)")}
                value={substrate.altura_mm}
                min={0}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Espessura (mm)")}
                value={substrate.espessura_mm}
                min={0}
                step={0.5}
                onValueChange={handleManualEspessuraChange}
              />
              {familia === "chapas_rigidas" ? (
                <SelectField
                  label={t("Tipo de Polímero")}
                  value={getStr(regras, "tipo_polimero", "PVC Expandido")}
                  onChange={(v) => setRegra("tipo_polimero", v)}
                  options={[
                    { value: "PVC Expandido", label: "PVC Expandido" },
                    { value: "PS", label: "PS (Poliestireno)" },
                    { value: "Acrílico Cast", label: "Acrílico Cast (Virgem)" },
                    { value: "Acrílico Extrusado", label: "Acrílico Extrusado" },
                    { value: "Policarbonato", label: "Policarbonato Compacto / Alveolar" },
                    { value: "Foam Board", label: "Foam Board / K-Line" },
                  ]}
                />
              ) : (
                <SelectField
                  label={t("Acabamento da Madeira")}
                  value={getStr(regras, "acabamento_madeira", "MDF Cru")}
                  onChange={(v) => setRegra("acabamento_madeira", v)}
                  options={[
                    { value: "MDF Cru", label: "MDF Cru" },
                    { value: "MDF Branco 1 Face", label: "MDF Branco 1 Face" },
                    { value: "MDF Branco 2 Faces", label: "MDF Branco 2 Faces" },
                    { value: "Compensado Naval", label: "Compensado Naval" },
                    { value: "Pinus", label: "Pinus / Madeira Maciça" },
                  ]}
                />
              )}
              <NumericField
                label={t("Peso Chapa (kg)")}
                value={substrate.peso_kg}
                min={0}
                step={0.5}
                onValueChange={(v) => onChange({ ...substrate, peso_kg: v })}
              />
              <NumericField
                label={t("Margem Borda / Kerf Fresa (mm)")}
                hint={`Kerf ${getNum(regras, "alivio_fresa_mm", 9)}mm`}
                value={getNum(regras, "margem_chapa_mm", 15)}
                min={0}
                onValueChange={(v) => setRegra("margem_chapa_mm", v)}
              />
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

        {/* 5. FACHADAS & REVESTIMENTOS (ACM & CHAPAS METÁLICAS) */}
        {familia === "fachadas_acm" && (
          <>
            <FieldGroupLabel
              label={t("Fachadas & Revestimentos (ACM, Galvanizado & Inox)")}
              badge={areaChapaM2 > 0 ? `${formatNumberBR(areaChapaM2, 2, 2)} m²/chapa` : undefined}
            />
            <QuickPresetPills
              label={t("Formatos comerciais rápidos de ACM / Chapa Metálica")}
              activeKey={`${substrate.largura_mm}x${substrate.altura_mm}`}
              items={CHAPA_PRESETS_ACM.map((p) => ({
                key: `${p.w}x${p.h}`,
                text: p.label,
              }))}
              onSelect={(key) => {
                const [wStr, hStr] = key.split("x");
                onChange({ ...substrate, largura_mm: Number(wStr), altura_mm: Number(hStr) });
              }}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Largura Chapa (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={t("Comprimento / Altura (mm)")}
                hint={`${formatNumberBR(substrate.altura_mm / 1000, 2, 2)} m`}
                value={substrate.altura_mm}
                min={0}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Espessura Total (mm)")}
                value={substrate.espessura_mm}
                min={0}
                step={0.1}
                onValueChange={handleManualEspessuraChange}
              />
              <SelectField
                label={t("Tipo de Revestimento")}
                value={getStr(regras, "tipo_chapa_fachada", "ACM Polietileno (PE)")}
                onChange={(v) => setRegra("tipo_chapa_fachada", v)}
                options={[
                  { value: "ACM Polietileno (PE)", label: "ACM Polietileno (PE)" },
                  { value: "ACM Antichamas (FR)", label: "ACM Antichamas (FR)" },
                  { value: "Chapa Galvanizada", label: "Chapa Galvanizada (#22–#26)" },
                  { value: "Chapa Aço Inox", label: "Chapa Aço Inox 304/430" },
                  { value: "Chapa Alumínio", label: "Chapa Alumínio Composto / Liso" },
                ]}
              />
              <NumericField
                label={t("Lâmina de Alumínio (mm)")}
                hint="0,21 / 0,30 / 0,50"
                value={getNum(regras, "espessura_aluminio_mm", 0.21)}
                min={0}
                step={0.01}
                decimals={2}
                onValueChange={(v) => setRegra("espessura_aluminio_mm", v)}
              />
              <NumericField
                label={t("Aba V-Groove Padrão (mm)")}
                value={getNum(regras, "aba_vgroove_padrao_mm", 40)}
                min={0}
                onValueChange={(v) => setRegra("aba_vgroove_padrao_mm", v)}
              />
              <SelectField
                label={t("Pintura / Acabamento")}
                value={getStr(regras, "tipo_pintura", "Poliéster")}
                onChange={(v) => setRegra("tipo_pintura", v)}
                options={[
                  { value: "Poliéster", label: "Poliéster (Comercial)" },
                  { value: "PVDF", label: "PVDF (Alta Durabilidade Externa)" },
                  { value: "Escovado / Espelhado", label: "Escovado / Espelhado" },
                  { value: "Natural / Cru", label: "Natural / Sem Pintura" },
                ]}
              />
              <NumericField
                label={t("Peso da Chapa (kg)")}
                value={substrate.peso_kg}
                min={0}
                step={0.5}
                onValueChange={(v) => onChange({ ...substrate, peso_kg: v })}
              />
            </div>
            <CheckboxField
              label={t("Habilitar Bandeja ACM / Dobra V-Groove + Encaixe Metalon")}
              sublabel={t("Permite cálculo automático de bandeja vertical-first e estrutura metálica no orçamento.")}
              checked={getBool(regras, "permite_bandeja_acm", true)}
              onChange={(c) => setRegra("permite_bandeja_acm", c)}
            />
          </>
        )}

        {/* 6. PERFIS & ESTRUTURAS METÁLICAS (METALON, AÇO & ALUMÍNIO — BARRA LINEAR!) */}
        {familia === "perfis_metalon" && (
          <>
            <FieldGroupLabel
              label={t("Perfis & Estruturas Metálicas (Bitola, Parede & Barra Linear)")}
              badge={`${Math.round(secaoW)}×${Math.round(secaoH)}mm • Barra ${formatNumberBR(compBarraM, 2, 2)} m`}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <QuickPresetPills
                label={t("Bitolas rápidas de Metalon (mm)")}
                activeKey={`${Math.round(secaoW)}x${Math.round(secaoH)}`}
                items={METALON_BITOLAS.map((b) => ({
                  key: `${b.w}x${b.h}`,
                  text: b.label,
                }))}
                onSelect={(key) => {
                  const found = METALON_BITOLAS.find((b) => `${b.w}x${b.h}` === key);
                  if (!found) return;
                  const chapaTxt = getStr(regras, "parede_chapa", "#18 (1,20mm)").split(" ")[0];
                  setRegrasBatch(
                    {
                      secao_largura_mm: found.w,
                      secao_altura_mm: found.h,
                      comprimento_barra_mm: compBarraMm,
                      variacao_especificacao: `${found.w}×${found.h}mm ${chapaTxt}`,
                    },
                    { largura_mm: found.w, altura_mm: compBarraMm },
                  );
                }}
              />
              <QuickPresetPills
                label={t("Espessura da Parede / Chapa")}
                activeKey={getStr(regras, "parede_chapa", "#18 (1,20mm)")}
                items={METALON_CHAPAS.map((c) => ({
                  key: c.value,
                  text: c.label,
                }))}
                onSelect={(key) => {
                  const found = METALON_CHAPAS.find((c) => c.value === key);
                  if (!found) return;
                  setRegrasBatch(
                    {
                      parede_chapa: found.value,
                      variacao_especificacao: `${Math.round(secaoW)}×${Math.round(secaoH)}mm ${found.value.split(" ")[0]}`,
                    },
                    { espessura_mm: found.mm },
                  );
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Seção Largura A (mm)")}
                value={secaoW}
                min={5}
                onValueChange={(w) =>
                  setRegrasBatch({ secao_largura_mm: w }, { largura_mm: w })
                }
              />
              <NumericField
                label={t("Seção Altura B (mm)")}
                value={secaoH}
                min={5}
                onValueChange={(h) => setRegra("secao_altura_mm", h)}
              />
              <NumericField
                label={t("Comprimento da Barra (mm)")}
                hint={`${formatNumberBR(compBarraM, 2, 2)} m`}
                value={compBarraMm}
                min={500}
                step={500}
                onValueChange={(comp) => {
                  const metros = Math.round((comp / 1000) * 100) / 100;
                  setRegrasBatch(
                    { comprimento_barra_mm: comp },
                    {
                      altura_mm: comp,
                      ...(substrate.unidade_compra === "barra" &&
                      substrate.unidade_consumo === "metro_linear"
                        ? { fator_conversao: metros }
                        : {}),
                    },
                  );
                }}
              />
              <NumericField
                label={t("Parede / Espessura (mm)")}
                hint={getStr(regras, "parede_chapa", "#18 (1,20mm)")}
                value={substrate.espessura_mm}
                min={0.3}
                step={0.1}
                decimals={2}
                onValueChange={(v) => onChange({ ...substrate, espessura_mm: v })}
              />
              <SelectField
                label={t("Material / Acabamento")}
                value={getStr(regras, "material_perfil", "Aço Galvanizado")}
                onChange={(v) => setRegra("material_perfil", v)}
                options={[
                  { value: "Aço Galvanizado", label: "Aço Galvanizado (Antiferrugem)" },
                  { value: "Aço Preto", label: "Aço Carbono / Preto (Requer Zarcão)" },
                  { value: "Alumínio Natural", label: "Alumínio Natural" },
                  { value: "Alumínio Anodizado / Pintado", label: "Alumínio Anodizado / Pintado" },
                ]}
              />
              <NumericField
                label={t("Peso por Barra (kg)")}
                value={substrate.peso_kg}
                min={0}
                step={0.5}
                onValueChange={(v) => onChange({ ...substrate, peso_kg: v })}
              />
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs"
              style={{
                backgroundColor: "var(--crm-accent-soft)",
                borderColor: "var(--crm-accent)",
              }}
            >
              <span className="font-semibold" style={{ color: "var(--crm-text)" }}>
                {t("Cálculo Linear da Barra")} ({formatNumberBR(compBarraM, 2, 2)} m):{" "}
                <strong className="font-mono">{formatBRL(substrate.custo_unitario)}/barra</strong>
              </span>
              <span className="font-mono text-sm font-bold" style={{ color: "var(--crm-accent)" }}>
                {formatBRL(custoMetroLinearBarra)} / metro linear
              </span>
            </div>
          </>
        )}

        {/* 8. TECIDOS, CANVAS & SUBLIMAÇÃO */}
        {familia === "tecidos_sublimacao" && (
          <>
            <FieldGroupLabel
              label={t("Tecidos, Canvas & Sublimação")}
              badge={
                areaChapaM2 > 0
                  ? `${t("Rolo =")} ${formatNumberBR(areaChapaM2, 2, 2)} m²`
                  : undefined
              }
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Largura Útil (mm)")}
                value={substrate.largura_mm}
                min={1}
                onValueChange={(v) => onChange({ ...substrate, largura_mm: v })}
              />
              <NumericField
                label={t("Comprimento do Rolo (mm)")}
                hint={`${formatNumberBR(substrate.altura_mm / 1000, 1, 1)} m`}
                value={substrate.altura_mm}
                min={0}
                step={1000}
                onValueChange={(v) => onChange({ ...substrate, altura_mm: v })}
              />
              <NumericField
                label={t("Gramatura (g/m²)")}
                value={substrate.gramatura_g}
                min={0}
                onValueChange={handleGramaturaChange}
              />
              <SelectField
                label={t("Tipo de Tecido")}
                value={getStr(regras, "tipo_tecido", "Oxford / Poliéster")}
                onChange={(v) => setRegra("tipo_tecido", v)}
                options={[
                  { value: "Oxford / Poliéster", label: "Oxford / Poliéster" },
                  { value: "Helanca Tensionada", label: "Helanca Tensionada (Backdrop/Windbanner)" },
                  { value: "Microfibra / Tactel", label: "Microfibra / Tactel" },
                  { value: "Flag / Bandeira", label: "Flag (Bandeira)" },
                  { value: "Canvas", label: "Canvas (Quadros)" },
                  { value: "Blackout Têxtil", label: "Blackout Têxtil" },
                ]}
              />
              <PercentField
                label={t("Encolhimento Térmico")}
                step={0.5}
                value={getNum(regras, "encolhimento_termico_pct", 2)}
                onValueChange={(v) => setRegra("encolhimento_termico_pct", v)}
              />
            </div>
          </>
        )}

        {/* 9. TINTAS, TONERS & QUÍMICOS (SEM LARGURA/ALTURA MM!) */}
        {familia === "tintas_quimicos" && (
          <>
            <FieldGroupLabel
              label={t("Tintas, Toners & Químicos de Impressão")}
              badge={custoM2Tinta > 0 ? `≈ ${formatBRL(custoM2Tinta)} / m² impresso` : undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SelectField
                label={t("Tecnologia / Processo")}
                value={getStr(regras, "tecnologia_tinta", "Eco-Solvente")}
                onChange={(v) => setRegra("tecnologia_tinta", v)}
                options={[
                  { value: "Eco-Solvente", label: "Eco-Solvente" },
                  { value: "UV LED", label: "UV LED (Rígida / Flexível)" },
                  { value: "Sublimática", label: "Sublimática" },
                  { value: "Solvente", label: "Solvente Pesado" },
                  { value: "Látex", label: "Látex Base Água" },
                  { value: "DTF", label: "DTF Têxtil / DTF UV" },
                  { value: "Toner Laser", label: "Toner Laser (Digital Folha)" },
                  { value: "Offset", label: "Tinta Offset (kg)" },
                  { value: "Solvente Limpeza", label: "Solvente de Limpeza / Flush" },
                  { value: "Verniz / Primer", label: "Verniz / Primer / Adesivador" },
                ]}
              />
              <SelectField
                label={t("Cor / Canal")}
                value={getStr(regras, "cor_tinta", "CMYK")}
                onChange={(v) => setRegra("cor_tinta", v)}
                options={[
                  { value: "CMYK", label: "CMYK (Conjunto / Padrão)" },
                  { value: "Ciano (C)", label: "Ciano (C)" },
                  { value: "Magenta (M)", label: "Magenta (M)" },
                  { value: "Amarelo (Y)", label: "Amarelo (Y)" },
                  { value: "Preto (K)", label: "Preto (K)" },
                  { value: "Branco (W)", label: "Branco (White UV/DTF)" },
                  { value: "Verniz (V)", label: "Verniz (V)" },
                  { value: "Light Cyan (Lc)", label: "Light Cyan (Lc)" },
                  { value: "Light Magenta (Lm)", label: "Light Magenta (Lm)" },
                  { value: "Incolor", label: "Incolor / Químico" },
                ]}
              />
              <NumericField
                label={t("Volume / Peso da Embalagem")}
                hint={getStr(regras, "unidade_embalagem", "mL")}
                value={getNum(regras, "volume_embalagem", 1000)}
                min={0}
                onValueChange={(v) => setRegra("volume_embalagem", v)}
              />
              <NumericField
                label={t("Rendimento Médio (m² / Litro ou Kg)")}
                hint={t("Ex.: 65 m²/L")}
                value={rendimentoM2L}
                min={0}
                step={5}
                onValueChange={(v) => setRegra("rendimento_m2_litro", v)}
              />
              <NumericField
                label={t("Rendimento em Páginas (Toner)")}
                hint={t("Opcional p/ Laser")}
                value={getNum(regras, "rendimento_paginas_un", 0)}
                min={0}
                step={1000}
                onValueChange={(v) => setRegra("rendimento_paginas_un", v)}
              />
            </div>
          </>
        )}

        {/* 10. LED, ELÉTRICA, FIXAÇÃO & ACESSÓRIOS */}
        {familia === "led_acessorios" && (
          <>
            <FieldGroupLabel label={t("LED, Elétrica, Fixação & Acessórios")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label={t("Subtipo do Insumo / Acessório")}
                value={getStr(regras, "subtipo_acessorio", "Módulo LED IP67")}
                onChange={(v) => setRegra("subtipo_acessorio", v)}
                options={[
                  { value: "Módulo LED IP67", label: "Módulo LED IP67" },
                  { value: "Fita LED 12V", label: "Fita LED 12V / 24V" },
                  { value: "Fonte Chaveada 12V", label: "Fonte Chaveada 12V / 24V" },
                  { value: "Fio / Cabo Elétrico", label: "Fio / Cabo Elétrico" },
                  { value: "Fita Dupla Face VHB", label: "Fita Dupla Face VHB" },
                  { value: "Silicone / Cola PU", label: "Silicone / Cola PU Estrutural" },
                  { value: "Ilhós", label: "Ilhós (Latão / Alumínio / Ferro)" },
                  { value: "Rebite / Parafuso / Fixação", label: "Rebite / Parafuso / Bucha" },
                  { value: "Bastão / Ponteira / Cordão", label: "Bastão / Ponteira / Cordão" },
                  { value: "Brinde / Personalizado", label: "Brinde / Peça Personalizada" },
                ]}
              />
              <TextField
                label={t("Especificação Técnica Rápida")}
                value={getStr(regras, "especificacao_tecnica", "")}
                onChange={(v) => setRegra("especificacao_tecnica", v)}
                placeholder="Ex.: 12V 20A, 3 Lentes 6500K, 19mm×20m, Nº 0..."
              />
            </div>
          </>
        )}

        {/* CÁLCULO AUTOMÁTICO DE ESPESSURA VIA BULK — SOMENTE PARA FOLHA PLANA */}
        {isPaperSheet && (
          <div
            className="mt-2 space-y-4 rounded-xl border p-4 sm:p-5"
            style={{
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 shrink-0" style={{ color: "var(--crm-accent)" }} />
                <span className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                  {t("Cálculo Automático de Espessura via Bulk")}
                </span>
              </div>
              <span
                className="rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text-muted)",
                }}
              >
                {t("Gramatura × Bulk ÷ 1.000")}
              </span>
            </div>

            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label
                  className="mb-1.5 block text-[13px] font-semibold"
                  style={{ color: "var(--crm-text-muted)" }}
                >
                  {t("Bulk (cm³/g)")}
                </label>
                <NumericInput
                  value={bulkCm3G}
                  min={0.2}
                  max={4}
                  step={0.05}
                  decimals={2}
                  suffix="cm³/g"
                  onValueChange={handleBulkChange}
                  className="h-10 w-full rounded-lg border px-3 text-sm font-semibold tabular-nums outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                    color: "var(--crm-text)",
                  }}
                />
              </div>

              <div className="sm:col-span-8">
                <span
                  className="mb-1.5 block text-[13px] font-semibold"
                  style={{ color: "var(--crm-text-muted)" }}
                >
                  {t("Presets rápidos de Bulk")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {bulkPresetPills.map((preset) => {
                    const isSelected = Math.abs(bulkCm3G - preset.bulk) < 0.01;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleBulkChange(preset.bulk)}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-semibold transition hover:opacity-90"
                        style={{
                          borderColor: isSelected ? "var(--crm-accent)" : "var(--crm-border-strong)",
                          backgroundColor: isSelected ? "var(--crm-accent)" : "var(--crm-surface)",
                          color: isSelected ? "var(--crm-accent-fg)" : "var(--crm-text)",
                        }}
                      >
                        <span>{t(preset.shortLabel)}</span>
                        <span className="font-mono tabular-nums">
                          {formatNumberBR(preset.bulk, 2, 2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
              style={{
                backgroundColor: "var(--crm-accent-soft)",
                borderColor: "var(--crm-accent)",
              }}
            >
              <div className="text-[13px] font-medium" style={{ color: "var(--crm-text)" }}>
                {substrate.gramatura_g > 0 ? (
                  <>
                    <span className="font-semibold" style={{ color: "var(--crm-accent)" }}>
                      {t("Espessura calculada:")}
                    </span>{" "}
                    <strong className="font-mono tabular-nums">
                      {formatNumberBR(autoEspessuraCalc.espessuraMm, 4, 4)} mm
                    </strong>{" "}
                    <span className="font-mono tabular-nums">
                      ({autoEspessuraCalc.micras} µm)
                    </span>{" "}
                    • {t("100 folhas")} ={" "}
                    <strong className="font-mono tabular-nums">
                      {formatNumberBR(autoEspessuraCalc.espessuraMm * 100, 1, 1)} mm
                    </strong>{" "}
                    {t("de lombada")}
                  </>
                ) : (
                  <span style={{ color: "var(--crm-text-muted)" }}>
                    {t("Informe a gramatura (g/m²) para calcular automaticamente a espessura da folha e a lombada.")}
                  </span>
                )}
              </div>

              {substrate.gramatura_g > 0 && (
                <button
                  type="button"
                  onClick={() => handleBulkChange(bulkCm3G)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition hover:opacity-90"
                  style={{
                    borderColor: "var(--crm-accent)",
                    backgroundColor: espessuraDivergeDoBulk
                      ? "var(--crm-accent)"
                      : "var(--crm-surface)",
                    color: espessuraDivergeDoBulk
                      ? "var(--crm-accent-fg)"
                      : "var(--crm-accent)",
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {espessuraDivergeDoBulk
                    ? t("Sincronizar espessura")
                    : t("Auto-sync ativo")}
                </button>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard className="p-5 sm:p-6">
        <FieldGroupLabel label={t("Compra → Consumo, Custos & Conversão")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SelectField
            label={t("Unidade de Compra")}
            value={substrate.unidade_compra}
            onChange={(unidade_compra) => {
              let nextFator = substrate.fator_conversao;
              if (unidade_compra === "resma") nextFator = 500;
              else if (unidade_compra === "milheiro") nextFator = 1000;
              else if (unidade_compra === "cento") nextFator = 100;
              else if (unidade_compra === "litro" && substrate.unidade_consumo === "ml") nextFator = 1000;
              else if (unidade_compra === "barra" && substrate.unidade_consumo === "metro_linear") {
                nextFator = Math.round(compBarraM * 100) / 100;
              }
              onChange({ ...substrate, unidade_compra, fator_conversao: nextFator });
            }}
            options={[
              { value: "folha", label: t("Folha") },
              { value: "resma", label: t("Resma (500 fls)") },
              { value: "milheiro", label: t("Milheiro (1.000 un)") },
              { value: "cento", label: t("Cento (100 un)") },
              { value: "chapa", label: t("Chapa") },
              { value: "rolo", label: t("Rolo / Bobina") },
              { value: "barra", label: t("Barra 6m") },
              { value: "m2", label: "m²" },
              { value: "litro", label: t("Litro (1.000 mL)") },
              { value: "frasco", label: t("Frasco") },
              { value: "kg", label: t("Quilo (kg)") },
              { value: "cartucho", label: t("Cartucho / Toner") },
              { value: "tubo", label: t("Tubo / Bisnaga") },
              { value: "caixa", label: t("Caixa") },
              { value: "pacote", label: t("Pacote") },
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
              { value: "metro_linear", label: t("metro_linear (m)") },
              { value: "barra", label: t("barra") },
              { value: "ml", label: "mL" },
              { value: "litro", label: t("litro") },
              { value: "kg", label: "kg" },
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
            {substrate.formato_tipo === "bobina" &&
              substrate.unidade_compra === "rolo" &&
              areaChapaM2 > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...substrate,
                      fator_conversao: Math.round(areaChapaM2 * 100) / 100,
                    })
                  }
                  className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-semibold"
                  style={{ color: "var(--crm-accent)" }}
                >
                  <Calculator className="h-3.5 w-3.5" />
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
          {isPaperSheet && (
            <CurrencyField
              label={t("Preço por kg (R$/kg)")}
              hint={
                areaChapaM2 > 0 && substrate.gramatura_g > 0
                  ? `${t("Auto R$/fl:")} ${formatBRL(
                      getNum(regras, "preco_por_kg", 0) *
                        areaChapaM2 *
                        (substrate.gramatura_g / 1000),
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
            className="flex flex-col justify-center rounded-xl border px-4 py-2.5"
            style={{ backgroundColor: "var(--crm-accent-soft)", borderColor: "var(--crm-accent)" }}
          >
            <span className="text-[13px] font-semibold" style={{ color: "var(--crm-accent)" }}>
              {t("Custo Consumo")} ({substrate.unidade_consumo})
            </span>
            <span
              className="font-mono text-base font-bold tabular-nums"
              style={{ color: "var(--crm-text)" }}
            >
              {formatBRL(custoPorConsumo)}
              {substrate.formato_tipo === "chapa" && areaChapaM2 > 0 && (
                <span
                  className="ml-1.5 text-[13px] font-normal"
                  style={{ color: "var(--crm-text-muted)" }}
                >
                  (
                  {substrate.unidade_consumo === "m2"
                    ? `${formatBRL(custoPorConsumo * areaChapaM2)}/chapa`
                    : `${formatBRL(custoPorConsumo / areaChapaM2)}/m²`}
                  )
                </span>
              )}
              {custoM2Tinta > 0 && (
                <span
                  className="ml-1.5 text-[13px] font-normal"
                  style={{ color: "var(--crm-text-muted)" }}
                >
                  (≈ {formatBRL(custoM2Tinta)}/m²)
                </span>
              )}
            </span>
          </div>
        </div>

        {substrate.formato_tipo === "chapa" && (
          <div
            className="mt-3 space-y-2 rounded-xl border p-4"
            style={{
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                  {t("Modo de Cálculo / Cobrança da Chapa")}
                </div>
                <div className="text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
                  {t(
                    "Escolha se o orçamento cobra apenas a fração/pedaço usado (m² proporcional) ou se exige chapa inteira.",
                  )}
                </div>
              </div>
              <select
                value={
                  getBool(regras, "calcula_fracao_digital", true) ? "fracao_m2" : "chapa_inteira"
                }
                onChange={(e) => setRegra("calcula_fracao_digital", e.target.value === "fracao_m2")}
                className="h-10 rounded-lg border px-3 text-[13px] font-semibold outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border-strong)",
                  color: "var(--crm-text)",
                }}
              >
                <option value="fracao_m2">{t("Fração proporcional (por m² utilizado)")}</option>
                <option value="chapa_inteira">{t("Chapa inteira (exige chapa completa)")}</option>
              </select>
            </div>
          </div>
        )}
      </SectionCard>

      {showDimensionalVariations && (
        <SectionCard className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FieldGroupLabel
              label={t("Variações de Gramatura, Tamanhos & Preços")}
              badge={`${extraVariations.length + 1} ${extraVariations.length === 0 ? t("opção") : t("opções")}`}
            />
            <button
              type="button"
              onClick={handleAddVariation}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-bold transition hover:opacity-90"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <Plus className="h-4 w-4" />
              {t("Adicionar Variação")}
            </button>
          </div>

          <p className="text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
            {t("No orçamento, ao selecionar")} <strong>{perfilNome}</strong>{" "}
            {t(
              "+ gramatura/espessura, o motor testa automaticamente todos os tamanhos cadastrados aqui para escolher o melhor aproveitamento.",
            )}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            {isPaperSheet && (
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
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: "var(--crm-border)",
            }}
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
                {isPaperSheet &&
                substrate.gramatura_g > 0 &&
                substrate.largura_mm > 0 &&
                substrate.altura_mm > 0
                  ? ` • ${t("Resma")}: ${formatNumberBR(((substrate.largura_mm / 1000) * (substrate.altura_mm / 1000) * substrate.gramatura_g * 500) / 1000, 1, 1)} kg`
                  : ""}
                {substrate.formato_tipo === "bobina" && substrate.largura_mm > 0
                  ? ` • ${t("Metro linear")}: ${formatBRL(custoPorConsumo * (substrate.largura_mm / 1000))}/m`
                  : ""}
              </span>
            </div>
            <span className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
              {t("Principal:")} {formatBRL(custoPorConsumo)}/{substrate.unidade_consumo}
            </span>
          </div>

          {extraVariations.length > 0 && (
            <div className="space-y-3">
              {extraVariations.map((v) => {
                const areaVarM2 = (v.larguraMm / 1000) * (v.alturaMm / 1000);
                const resmaKg =
                  isPaperSheet && v.gramaturaG > 0 && areaVarM2 > 0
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
                    className="grid grid-cols-2 items-end gap-3 rounded-xl border p-4 text-[13px] sm:grid-cols-12"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                      opacity: v.ativo ? 1 : 0.55,
                    }}
                  >
                    <div className="col-span-2 sm:col-span-3">
                      <label
                        className="mb-1 block text-[13px] font-semibold"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {substrate.formato_tipo === "chapa"
                          ? t("Espessura / Cor")
                          : t("Gramatura / Variação")}
                      </label>
                      <input
                        type="text"
                        value={v.especificacao}
                        onChange={(e) =>
                          handleUpdateVariation(v.id, { especificacao: e.target.value })
                        }
                        placeholder={
                          substrate.formato_tipo === "chapa"
                            ? "Ex.: 3mm, 5mm, 10mm"
                            : "Ex.: 90g, 150g, 340g, 440g"
                        }
                        className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block text-[13px] font-semibold"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {t("Largura (mm)")}
                      </label>
                      <NumericInput
                        min={10}
                        value={v.larguraMm}
                        onValueChange={(larguraMm) =>
                          handleUpdateVariation(v.id, { larguraMm })
                        }
                        className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block text-[13px] font-semibold"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {substrate.formato_tipo === "bobina" ? t("Rolo (mm)") : t("Altura (mm)")}
                      </label>
                      <NumericInput
                        min={0}
                        value={v.alturaMm}
                        onValueChange={(alturaMm) => handleUpdateVariation(v.id, { alturaMm })}
                        className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block text-[13px] font-semibold"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {substrate.formato_tipo === "chapa"
                          ? t("Espessura (mm)")
                          : t("Gramatura g/m²")}
                      </label>
                      {substrate.formato_tipo === "chapa" ? (
                        <NumericInput
                          min={0}
                          step={0.5}
                          value={v.espessuraMm}
                          onValueChange={(espessuraMm) =>
                            handleUpdateVariation(v.id, { espessuraMm })
                          }
                          className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor: "var(--crm-border-strong)",
                            color: "var(--crm-text)",
                          }}
                        />
                      ) : (
                        <NumericInput
                          min={0}
                          value={v.gramaturaG}
                          onValueChange={(gramaturaG) =>
                            handleUpdateVariation(v.id, { gramaturaG })
                          }
                          className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor: "var(--crm-border-strong)",
                            color: "var(--crm-text)",
                          }}
                        />
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block text-[13px] font-semibold"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {t("Preço (R$)")}
                      </label>
                      <NumericInput
                        step={0.05}
                        min={0}
                        value={v.custoUnitario}
                        onValueChange={(custoUnitario) =>
                          handleUpdateVariation(v.id, { custoUnitario })
                        }
                        className="h-10 w-full rounded-lg border px-3 text-sm font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1.5 sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => handleUpdateVariation(v.id, { ativo: !v.ativo })}
                        className="h-10 rounded-lg border px-2 text-xs font-bold"
                        style={{
                          borderColor: v.ativo ? "var(--crm-accent)" : "var(--crm-border)",
                          color: v.ativo ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                        }}
                        title={
                          v.ativo
                            ? t("Clique para marcar como 'Não usar'")
                            : t("Clique para reativar")
                        }
                      >
                        {v.ativo ? t("Usar") : t("Off")}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveVariations(extraVariations.filter((row) => row.id !== v.id))
                        }
                        className="rounded-lg p-2"
                        style={{ color: "var(--crm-coral-fg)" }}
                        title={t("Remover variação")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {(resmaKg > 0 || metroLinearPreco > 0 || precoChapaTotal > 0) && (
                      <div
                        className="col-span-2 flex flex-wrap gap-3 border-t pt-2 font-mono text-[13px] sm:col-span-12"
                        style={{
                          borderColor: "var(--crm-border)",
                          color: "var(--crm-text-muted)",
                        }}
                      >
                        {resmaKg > 0 && (
                          <span>
                            {t("Peso Resma (500 fls)")}:{" "}
                            <strong>{formatNumberBR(resmaKg, 1, 1)} kg</strong>
                          </span>
                        )}
                        {metroLinearPreco > 0 && (
                          <span>
                            {t("Preço Metro Linear")}:{" "}
                            <strong>{formatBRL(metroLinearPreco)}/m</strong>
                          </span>
                        )}
                        {precoChapaTotal > 0 && (
                          <span>
                            {t("Chapa inteira")}:{" "}
                            <strong>{formatBRL(precoChapaTotal)}</strong> (
                            {formatNumberBR(areaVarM2, 2, 2)} m²)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      )}

      {!isLiquidOrInk && !isUnitAccessory && (
        <SectionCard className="p-5 sm:p-6">
          <FieldGroupLabel
            label={t("Regras Técnicas Avançadas (Quebra, Vigência & Travas)")}
          />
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
            {!isLinearBar && (
              <NumericField
                label={t("Multiplicador de Tinta / Absorção")}
                hint="1,0 = padrão • 1,2 = +20% tinta"
                value={getNum(regras, "tintmult", 1)}
                min={0.1}
                max={5}
                step={0.05}
                onValueChange={(v) => setRegra("tintmult", v)}
              />
            )}
            {isPaperSheet && (
              <NumericField
                label={t("Espessura p/ Lombada (mm/folha)")}
                hint={t("Usado em livros, apostilas e revistas")}
                value={getNum(regras, "clomb_mm_folha", substrate.espessura_mm || 0)}
                min={0}
                max={5}
                step={0.005}
                decimals={4}
                onValueChange={(v) => setRegra("clomb_mm_folha", v)}
              />
            )}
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
              <label
                className="mb-1.5 block text-[13px] font-semibold"
                style={{ color: "var(--crm-text-muted)" }}
              >
                {t("Última Atualização do Preço")}
              </label>
              <input
                type="date"
                value={getStr(regras, "dtuaj", "")}
                onChange={(e) => setRegra("dtuaj", e.target.value)}
                className="h-10 w-full rounded-lg border px-3 text-sm outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border-strong)",
                  color: "var(--crm-text)",
                }}
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-[13px] font-semibold"
                style={{ color: "var(--crm-text-muted)" }}
              >
                {t("Validade do Preço (Alerta no Orçamento)")}
              </label>
              <input
                type="date"
                value={getStr(regras, "dtvalpr", "")}
                onChange={(e) => setRegra("dtvalpr", e.target.value)}
                className="h-10 w-full rounded-lg border px-3 text-sm outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border-strong)",
                  color: "var(--crm-text)",
                }}
              />
            </div>
          </div>
          {!isLinearBar && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          )}
        </SectionCard>
      )}

      <SectionCard className="p-5 sm:p-6">
        <FieldGroupLabel
          label={t("Fornecedor Padrão & Máquinas Compatíveis")}
          badge={
            Array.isArray(regras.maquinas_compativeis_ids) &&
            (regras.maquinas_compativeis_ids as string[]).length > 0
              ? `${(regras.maquinas_compativeis_ids as string[]).length} ${t("máquina(s)")}`
              : t("Todas compatíveis")
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fornecedores.length > 0 ? (
            <SelectField
              label={t("Fornecedor Padrão (Cadastro de Compras)")}
              value={getStr(regras, "fornecedor_id", "")}
              onChange={(val) => {
                const f = fornecedores.find((x) => x.id === val);
                onChange({
                  ...substrate,
                  regras_calculo_json: {
                    ...regras,
                    fornecedor_id: val || null,
                    fornecedor_nome: f ? f.nome : "",
                  },
                });
              }}
              options={[
                { value: "", label: t("Nenhum fornecedor padrão definido") },
                ...fornecedores.map((f) => ({ value: f.id, label: f.nome })),
              ]}
            />
          ) : (
            <TextField
              label={t("Fornecedor Padrão")}
              hint={t("Opcional")}
              value={getStr(regras, "fornecedor_nome", "")}
              onChange={(val) => setRegra("fornecedor_nome", val)}
              placeholder={t("Ex.: Suzano, Dist. Papéis, Alko...")}
            />
          )}
          <TextField
            label={t("Referência / Código no Fornecedor")}
            hint={t("Opcional")}
            value={getStr(regras, "codigo_fornecedor", "")}
            onChange={(val) => setRegra("codigo_fornecedor", val)}
            placeholder={t("Ex.: COU-300-6696")}
          />
        </div>

        {machines.length > 0 && !isLiquidOrInk && !isUnitAccessory && (() => {
          const selectedIds = Array.isArray(regras.maquinas_compativeis_ids)
            ? (regras.maquinas_compativeis_ids as unknown[]).map(String)
            : [];
          const activeMaqs = machines.filter((m) => m.ativo !== false);
          const toggleMaq = (id: string) => {
            const exists = selectedIds.includes(id);
            const next = exists ? selectedIds.filter((x) => x !== id) : [...selectedIds, id];
            setRegra("maquinas_compativeis_ids", next);
          };
          return (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Restringir a máquinas específicas (deixe nenhuma marcada para aceitar qualquer máquina compatível)")}
                </span>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRegra("maquinas_compativeis_ids", [])}
                    className="text-[11px] font-semibold underline"
                    style={{ color: "var(--crm-accent)" }}
                  >
                    {t("Limpar seleção (liberar todas)")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeMaqs.slice(0, 32).map((m) => {
                  const active = selectedIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMaq(m.id)}
                      className="rounded-lg border px-2.5 py-1 text-xs font-semibold transition active:scale-[0.97]"
                      style={{
                        borderColor: active ? "var(--crm-accent)" : "var(--crm-border-strong)",
                        backgroundColor: active ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                        color: active ? "var(--crm-accent)" : "var(--crm-text-muted)",
                      }}
                    >
                      {m.nome}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </SectionCard>

      <SectionCard className="p-5 sm:p-6">
        <FieldGroupLabel label={t("Estoque")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NumericField
            label={`${t("Estoque Atual")} (${substrate.unidade_consumo})`}
            value={substrate.estoque_atual}
            min={0}
            onValueChange={(v) => onChange({ ...substrate, estoque_atual: v })}
          />
          <NumericField
            label={`${t("Estoque Mínimo (Alerta)")} (${substrate.unidade_consumo})`}
            value={substrate.estoque_minimo}
            min={0}
            onValueChange={(v) => onChange({ ...substrate, estoque_minimo: v })}
          />
        </div>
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
