"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Calculator, RefreshCw, X } from "lucide-react";
import { CalculadoraCustoMaquina } from "./CalculadoraCustoMaquina";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { useT } from "@/hooks/i18n/useT";
import {
  buildDefaultSpeedProfiles,
  calcularDepreciacaoHora,
  inferDefaultMediaTypes,
  inferMachineGroup,
  MACHINE_FAMILIES,
  resolveMachineFamily,
  type MachineFamilyId,
} from "@/lib/metrikgraf/catalog/categories";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import { getMachineDensityModes } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  resolveMachineBannerConfig,
  resolveMachineColorCapability,
  resolveMachineDuplexConfig,
  resolveMachineWeightBounds,
  type CapacidadeCorMaquina,
  type DuplexModoMaquina,
} from "@/lib/metrikgraf/orcamentos/machineRules";
import type { MachineDensityMode } from "@/lib/metrikgraf/validators/cadastros";
import {
  CheckboxField,
  CurrencyField,
  FichaActions,
  FichaHeader,
  FieldGroupLabel,
  FieldShell,
  NumericField,
  PercentField,
  PresetImportBar,
  SectionCard,
  SelectField,
  TextField,
} from "./CadastrosShared";
import {
  createMachineDefaultsForFamily,
  FAMILY_COLORS,
  type CentroCustoRkwOption,
  type MachineRecord,
  type PresetCatalogItem,
} from "./types";

const CORES_COMUNS = ["1x0", "1x1", "2x0", "4x0", "4x4", "5x0", "6x6", "CMYK", "sem_impressao"];

function getNum(obj: Record<string, unknown>, key: string, fallback = 0): number {
  const v = obj[key];
  return typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? fallback) || fallback;
}

function getStr(obj: Record<string, unknown>, key: string, fallback = ""): string {
  const v = obj[key];
  return v !== undefined && v !== null ? String(v) : fallback;
}

function getBool(obj: Record<string, unknown>, key: string, fallback = false): boolean {
  const v = obj[key];
  return typeof v === "boolean" ? v : fallback;
}

export function FichaMaquina({
  machine,
  presets,
  centrosRkw,
  saving,
  onChange,
  onSave,
  onDuplicate,
  onDelete,
  onImportPreset,
  onOpenPresetModal,
}: {
  machine: MachineRecord;
  presets: PresetCatalogItem[];
  centrosRkw: CentroCustoRkwOption[];
  saving: boolean;
  onChange: (next: MachineRecord) => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImportPreset: (preset: PresetCatalogItem) => void;
  onOpenPresetModal: () => void;
}) {
  const t = useT();
  const familia = resolveMachineFamily(machine.categoria);
  const familyMeta = MACHINE_FAMILIES.find((f) => f.id === familia)!;
  const badgeColor = FAMILY_COLORS[familia] ?? "var(--crm-accent)";
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const insumo = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;
  const [newModo, setNewModo] = useState("");
  const [calcModalOpen, setCalcModalOpen] = useState(false);
  const [fichaTab, setFichaTab] = useState<"essencial" | "custos" | "avancado">("essencial");

  const setParam = (key: string, val: unknown) => {
    onChange({
      ...machine,
      parametros_especificos_json: { ...params, [key]: val },
    });
  };

  const setParamsBatch = (patch: Record<string, unknown>) => {
    onChange({
      ...machine,
      parametros_especificos_json: { ...params, ...patch },
    });
  };

  const corCap = resolveMachineColorCapability(machine);
  const duplexCfg = resolveMachineDuplexConfig(machine);
  const bannerCfg = resolveMachineBannerConfig(machine);
  const weightBounds = resolveMachineWeightBounds(machine);
  const isPrintingMachine = (machine.grupo_maquina ?? inferMachineGroup(machine.categoria)) === "impressao";

  const handleCapacidadeCorChange = (nextCap: CapacidadeCorMaquina) => {
    const nextCores =
      nextCap === "somente_pb"
        ? ["1x0", "1x1"]
        : nextCap === "cmyk"
          ? ["1x0", "1x1", "4x0", "4x4"]
          : ["1x0", "1x1", "4x0", "4x4", "5x0", "6x6"];
    onChange({
      ...machine,
      cores_suportadas_json: nextCores,
      custo_insumo_json: {
        ...insumo,
        somente_pb: nextCap === "somente_pb",
      },
      parametros_especificos_json: {
        ...params,
        capacidade_cor: nextCap,
        modo_cor: nextCap === "somente_pb" ? "pb" : "color",
      },
    });
  };

  const handleDuplexModoChange = (nextModo: DuplexModoMaquina) => {
    const isAuto = nextModo === "auto_ate_gramatura" || nextModo === "auto_sem_limite";
    const nextModos = isAuto
      ? Array.from(new Set([...machine.modos_impressao_json, "duplex_auto"]))
      : machine.modos_impressao_json.filter((m) => m !== "duplex_auto");
    onChange({
      ...machine,
      modos_impressao_json: nextModos,
      parametros_especificos_json: {
        ...params,
        duplex_modo: nextModo,
        duplex_auto: isAuto,
        ...(nextModo === "auto_ate_gramatura" && !params.duplex_gramatura_max_g
          ? { duplex_gramatura_max_g: 250 }
          : {}),
      },
    });
  };

  const setInsumo = (key: string, val: unknown) => {
    onChange({
      ...machine,
      custo_insumo_json: { ...insumo, [key]: val },
    });
  };

  const handleCategoryChange = (nextFam: MachineFamilyId) => {
    const template = createMachineDefaultsForFamily(nextFam);
    onChange({
      ...machine,
      categoria: nextFam,
      grupo_maquina: inferMachineGroup(nextFam),
      tipos_midia_json: inferDefaultMediaTypes(template.tipo_alimentacao, nextFam),
      perfis_velocidade_json: buildDefaultSpeedProfiles({
        familia: nextFam,
        velocidadeNominal: template.velocidade_nominal,
        unidadeVelocidade: template.unidade_velocidade,
      }),
      tipo_alimentacao: template.tipo_alimentacao,
      unidade_velocidade: template.unidade_velocidade,
      cores_suportadas_json: template.cores_suportadas_json,
      modos_impressao_json: template.modos_impressao_json,
      custo_insumo_json: template.custo_insumo_json,
      parametros_especificos_json: template.parametros_especificos_json,
    });
  };

  const depCalculada = useMemo(
    () =>
      calcularDepreciacaoHora(
        machine.valor_equipamento,
        machine.valor_residual,
        machine.vida_util_meses,
        machine.horas_mes_referencia
      ),
    [
      machine.valor_equipamento,
      machine.valor_residual,
      machine.vida_util_meses,
      machine.horas_mes_referencia,
    ]
  );

  const manchaW = Math.max(0, machine.formato_max_w_mm - 2 * machine.margem_lateral_mm);
  const manchaH = Math.max(0, machine.formato_max_h_mm - (machine.pinca_mm + machine.contrapinca_mm));
  const bannerArr = Array.isArray(params.formato_banner_mm)
    ? (params.formato_banner_mm as number[])
    : [machine.formato_max_w_mm || 330, 660];

  const toggleCor = (cor: string) => {
    const exists = machine.cores_suportadas_json.includes(cor);
    onChange({
      ...machine,
      cores_suportadas_json: exists
        ? machine.cores_suportadas_json.filter((c) => c !== cor)
        : [...machine.cores_suportadas_json, cor],
    });
  };

  const addModo = () => {
    const clean = newModo.trim();
    if (!clean || machine.modos_impressao_json.includes(clean)) return;
    onChange({
      ...machine,
      modos_impressao_json: [...machine.modos_impressao_json, clean],
    });
    setNewModo("");
  };

  const insumoTipo = getStr(insumo, "tipo", "");
  const eficienciaPct = Math.round(machine.fator_eficiencia * 100);
  const baseCliqueVal = getStr(
    params,
    "base_clique",
    familia === "digital_folha" ? "ge4_a4_a3_banner" : "folha_maquina",
  );

  return (
    <div className="space-y-5">
      <FichaHeader
        title={t("Ficha Técnica Dinâmica (Por Categoria)")}
        categoryLabel={t(familyMeta.label)}
        badgeColor={badgeColor}
        isNew={machine.isNew}
        presetCode={machine.preset_origem_codigo}
        ativo={machine.ativo}
        onToggleAtivo={() => onChange({ ...machine, ativo: !machine.ativo })}
      />

      <PresetImportBar
        presets={presets}
        activeFamilia={familia}
        currentCodigo={machine.preset_origem_codigo}
        onSelectPreset={onImportPreset}
        onOpenModal={onOpenPresetModal}
      />

      {/* Navegação limpa em 3 abas */}
      <div
        className="flex flex-wrap items-center gap-1.5 rounded-xl border p-2"
        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
      >
        {(
          [
            { id: "essencial", label: t("1. Essencial, Formatos & Cores") },
            { id: "custos", label: t("2. Velocidade, Cliques & RKW") },
            { id: "avancado", label: t("3. Limites & Regras Avançadas") },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFichaTab(tab.id)}
            className="h-8 rounded-lg px-3.5 text-xs font-semibold transition active:scale-[0.98]"
            style={{
              backgroundColor: fichaTab === tab.id ? "var(--crm-accent)" : "var(--crm-surface)",
              color: fichaTab === tab.id ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
              border: `1px solid ${fichaTab === tab.id ? "var(--crm-accent)" : "var(--crm-border-strong)"}`,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {fichaTab === "essencial" && (
      <>
      <SectionCard>
        <FieldGroupLabel label={t("Identificação & Categoria do Equipamento")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={t("Nome da Máquina / Equipamento")}
            value={machine.nome}
            onChange={(nome) => onChange({ ...machine, nome })}
            colSpan={2}
          />
          <SelectField
            label={t("Categoria (Altera Campos Técnicos)")}
            value={familia}
            onChange={(val) => handleCategoryChange(val as MachineFamilyId)}
            options={MACHINE_FAMILIES.map((f) => ({ value: f.id, label: t(f.label) }))}
          />
          <SelectField
            label={t("Tipo de Alimentação")}
            value={machine.tipo_alimentacao}
            onChange={(val) =>
              onChange({
                ...machine,
                tipo_alimentacao: val as MachineRecord["tipo_alimentacao"],
              })
            }
            options={[
              { value: "folha_plana", label: t("Folha Plana") },
              { value: "bobina_rolo", label: t("Bobina / Rolo Contínuo") },
              { value: "mesa_rigida", label: t("Mesa Rígida / Plana") },
              { value: "corte_cnc", label: t("Mesa CNC / Laser") },
            ]}
          />
          <SelectField
            label={t("Grupo do Equipamento")}
            value={machine.grupo_maquina ?? inferMachineGroup(machine.categoria)}
            onChange={(val) =>
              onChange({
                ...machine,
                grupo_maquina: val as "impressao" | "acabamento" | "corte_cnc",
              })
            }
            options={[
              { value: "impressao", label: t("Máquina de Impressão (Aparece nos Orçamentos)") },
              { value: "acabamento", label: t("Acabamento & Pós-impressão (Somente em Acabamentos)") },
              { value: "corte_cnc", label: t("Corte CNC / Laser / Recorte") },
            ]}
          />
          <FieldShell label={t("Mídias Compatíveis")}>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { id: "folha", label: t("Folha / Papel") },
                { id: "bobina", label: t("Bobina / Rolo") },
                { id: "chapa", label: t("Chapa Rígida") },
              ].map((midia) => {
                const atuais = machine.tipos_midia_json ?? [];
                const active = atuais.includes(midia.id);
                return (
                  <button
                    key={midia.id}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? atuais.filter((m) => m !== midia.id)
                        : [...atuais, midia.id];
                      onChange({ ...machine, tipos_midia_json: next });
                    }}
                    className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
                    style={{
                      borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                      backgroundColor: active ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                      color: active ? "var(--crm-accent)" : "var(--crm-text-muted)",
                    }}
                  >
                    {midia.label}
                  </button>
                );
              })}
            </div>
          </FieldShell>
          <TextField
            label={t("Fabricante")}
            value={machine.fabricante ?? ""}
            onChange={(fabricante) => onChange({ ...machine, fabricante })}
            placeholder={t("Ex.: Heidelberg, Xerox, Mimaki")}
          />
          <TextField
            label={t("Modelo / Série")}
            value={machine.modelo ?? ""}
            onChange={(modelo) => onChange({ ...machine, modelo })}
            placeholder={t("Ex.: Versant 180, SM 52")}
          />
        </div>
      </SectionCard>

      <SectionCard>
        {familia === "offset" && (
          <>
            <FieldGroupLabel
              label={t("Especificações Offset (Folha, Pinça & Mancha)")}
              badge={`${t("Mancha:")} ${formatNumberBR(manchaW, 0, 1)}×${formatNumberBR(manchaH, 0, 1)} mm`}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Formato Máx. W (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Formato Máx. H (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <NumericField label={t("Pinça (mm)")} value={machine.pinca_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...machine, pinca_mm: v })} />
              <NumericField label={t("Formato Mín. W (mm)")} value={machine.formato_min_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_min_w_mm: v })} />
              <NumericField label={t("Formato Mín. H (mm)")} value={machine.formato_min_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_min_h_mm: v })} />
              <NumericField label={t("Contrapinça (mm)")} value={machine.contrapinca_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...machine, contrapinca_mm: v })} />
              <NumericField label={t("Margem Lat. (mm)")} value={machine.margem_lateral_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
            <NumericField
              label={t("Gramatura Mín. (g)")}
              value={weightBounds.grmin || getNum(params, "gramatura_min_g", 40)}
              min={0}
              onValueChange={(v) => setParamsBatch({ gramatura_min_g: v, grmin: v })}
            />
            <NumericField
              label={t("Gramatura Máx. (g)")}
              value={weightBounds.grmax || getNum(params, "gramatura_max_g", 400)}
              min={0}
              onValueChange={(v) => setParamsBatch({ gramatura_max_g: v, grmax: v })}
            />
            <SelectField
              label={t("Capacidade de Cor")}
              value={corCap}
              onChange={(v) => handleCapacidadeCorChange(v as CapacidadeCorMaquina)}
              options={[
                { value: "cmyk", label: t("Colorida CMYK (4 cores + imprime P&B)") },
                { value: "multicor", label: t("Multicor Offset / Pantone / Verniz") },
                { value: "somente_pb", label: t("Somente Preto & Branco (Mono 1 cor)") },
              ]}
            />
            <NumericField label={t("Nº Cores / Torres")} value={getNum(params, "numero_torres", 4)} integer min={1} max={12} onValueChange={(v) => setParam("numero_torres", v)} />
            <SelectField
              label={t("Regra de Frente e Verso")}
              value={duplexCfg.modo}
              onChange={(v) => handleDuplexModoChange(v as DuplexModoMaquina)}
              options={[
                { value: "manual_2_passadas", label: t("2 Passadas (Giro/Tiro e Retiro)") },
                { value: "auto_sem_limite", label: t("Reversão Automática (1 passada)") },
                { value: "somente_frente", label: t("Somente Frente (não faz verso)") },
              ]}
            />
            <NumericField label={t("Tempo Lavagem (min)")} value={getNum(params, "tempo_lavagem_min", 10)} min={0} onValueChange={(v) => setParam("tempo_lavagem_min", v)} />
          </div>

          <FieldGroupLabel label={t("Insumos Offset (Chapas & Tinta)")} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CurrencyField label={t("Custo Chapa CTP / un")} value={getNum(insumo, "custo_chapa_un", 18)} step={0.5} onValueChange={(v) => setInsumo("custo_chapa_un", v)} />
            <CurrencyField label={t("Custo Tinta / kg")} value={getNum(insumo, "custo_tinta_kg", 68)} step={0.5} onValueChange={(v) => setInsumo("custo_tinta_kg", v)} />
          </div>
        </>
      )}

      {familia === "digital_folha" && (
        <>
          <FieldGroupLabel
            label={t("Copiadora / Digital Folha (Cores, Duplex, Banner & Gramatura)")}
            badge={`${t("Mancha:")} ${formatNumberBR(manchaW, 0, 1)}×${formatNumberBR(manchaH, 0, 1)} mm`}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SelectField
              label={t("Tipo de Impressão / Cores")}
              value={corCap}
              onChange={(v) => handleCapacidadeCorChange(v as CapacidadeCorMaquina)}
              hint={t("P&B só entra em 1×0/1×1; Colorida aceita 4×4 e P&B")}
              options={[
                { value: "cmyk", label: t("Colorida CMYK (4 cores + imprime P&B)") },
                { value: "somente_pb", label: t("Somente Preto & Branco (Mono)") },
              ]}
            />
            <NumericField label={t("Formato Padrão Máx. W (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
            <NumericField label={t("Formato Padrão Máx. H (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
            <NumericField
              label={t("Gramatura Mín. (g)")}
              value={weightBounds.grmin || getNum(params, "gramatura_min_g", 52)}
              min={0}
              onValueChange={(v) => setParamsBatch({ gramatura_min_g: v, grmin: v })}
            />
            <NumericField
              label={t("Gramatura Máx. Máquina (g)")}
              value={weightBounds.grmax || getNum(params, "gramatura_max_g", 360)}
              min={0}
              onValueChange={(v) => setParamsBatch({ gramatura_max_g: v, grmax: v })}
            />
            <NumericField label={t("Pinça / Margem Lat. (mm)")} value={machine.pinca_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...machine, pinca_mm: v, contrapinca_mm: v, margem_lateral_mm: v })} />
          </div>

          <div
            className="mt-3 grid grid-cols-1 gap-4 rounded-xl border p-3.5 sm:grid-cols-3"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <SelectField
              label={t("Frente e Verso (Duplex)")}
              value={duplexCfg.modo}
              onChange={(v) => handleDuplexModoChange(v as DuplexModoMaquina)}
              options={[
                { value: "auto_ate_gramatura", label: t("Duplex Automático até X g (acima: 2 passadas)") },
                { value: "auto_sem_limite", label: t("Duplex Automático em toda gramatura") },
                { value: "manual_2_passadas", label: t("Duplex Manual (2 passadas)") },
                { value: "somente_frente", label: t("Somente Frente (não faz verso)") },
              ]}
            />
            <NumericField
              label={t("Duplex Automático Até (g)")}
              hint={duplexCfg.modo === "auto_ate_gramatura" ? t("Ex.: 250g • acima vira 2 passadas") : t("0 = sem limite separado")}
              value={duplexCfg.gramaturaMaxDuplexG}
              min={0}
              max={1000}
              onValueChange={(v) => setParam("duplex_gramatura_max_g", v)}
            />
            <div className="flex items-end">
              <CheckboxField
                label={t("Aceita Formato Banner")}
                checked={bannerCfg.aceitaBanner}
                onChange={(checked) => setParam("aceita_banner", checked)}
              />
            </div>

            {bannerCfg.aceitaBanner && (
              <>
                <NumericField
                  label={t("Banner Máx. W (mm)")}
                  value={Number(bannerArr[0] ?? bannerCfg.bannerMaxWMm)}
                  min={0}
                  onValueChange={(v) => setParam("formato_banner_mm", [v, Number(bannerArr[1] ?? bannerCfg.bannerMaxHMm)])}
                />
                <NumericField
                  label={t("Banner Máx. H (mm)")}
                  value={Number(bannerArr[1] ?? bannerCfg.bannerMaxHMm)}
                  min={0}
                  onValueChange={(v) => setParam("formato_banner_mm", [Number(bannerArr[0] ?? bannerCfg.bannerMaxWMm), v])}
                />
                <NumericField
                  label={t("Gramatura Máx. Banner (g)")}
                  hint={t("Ex.: 210g (0 = igual à máquina)")}
                  value={bannerCfg.bannerGramaturaMaxG}
                  min={0}
                  max={1000}
                  onValueChange={(v) => setParam("banner_gramatura_max_g", v)}
                />
              </>
            )}
          </div>

            <FieldGroupLabel
              label={t("Tabela de Cliques por Formato (A4 / A3 / Banner — R$ / Clique)")}
              badge={
                baseCliqueVal === "ge4_a4_a3_banner"
                  ? t("A4 (≤33cm) • A3 (33,1–48,6cm) • Banner (≥48,7cm)")
                  : baseCliqueVal === "equivalente_a4"
                    ? t("Base A4 (SRA3/A3 = 2 cliques)")
                    : baseCliqueVal === "duplo_banner"
                      ? t("Base Folha (Banner >488mm = 2 cliques)")
                      : t("Base Folha Máquina (SRA3/A3 = 1 clique)")
              }
            />
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-[260px] flex-1">
                <SelectField
                  label={t("Regra de Cobrança do Clique")}
                  value={baseCliqueVal}
                  onChange={(v) => setParam("base_clique", v)}
                  hint={t("Padrão copiadoras: cobra por tamanho real da folha de corte (A4, A3 ou Banner)")}
                  options={[
                    {
                      value: "ge4_a4_a3_banner",
                      label: t("Tabela por Tamanho: A4 (≤33cm) / A3 (≤48,6cm) / Banner (≥48,7cm)"),
                    },
                    {
                      value: "folha_maquina",
                      label: t("Por Face na Folha de Máquina (preço único)"),
                    },
                    {
                      value: "equivalente_a4",
                      label: t("Equivalente A4 (A3/SRA3 = 2 cliques por face)"),
                    },
                    {
                      value: "duplo_banner",
                      label: t("SRA3 = 1 clique • Banner (>488mm) = 2 cliques"),
                    },
                  ]}
                />
              </div>
              <button
                type="button"
                onClick={() => setCalcModalOpen(true)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-info/35 bg-info-bg px-3 text-xs font-bold text-info-fg shadow-2xs transition hover:bg-info-bg"
              >
                <Calculator className="h-4 w-4 text-info-fg" />
                {t("Calcular Custo Real (Toner + Peças)")}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <CurrencyField
                label={t("A4 P&B (≤ 33 cm)")}
                hint={t("R$ / clique P&B")}
                value={getNum(insumo, "click_a4_pb", getNum(insumo, "pb", 0.15))}
                step={0.01}
                onValueChange={(v) => {
                  onChange({
                    ...machine,
                    custo_insumo_json: {
                      ...insumo,
                      tipo: "clique_digital",
                      click_a4_pb: v,
                      pb: v,
                    },
                  });
                }}
              />
              <CurrencyField
                label={t("A3 P&B (33,1 – 48,6 cm)")}
                hint={t("R$ / clique P&B")}
                value={getNum(insumo, "click_a3_pb", getNum(insumo, "pb", 0.15) * 2)}
                step={0.01}
                onValueChange={(v) => setInsumo("click_a3_pb", v)}
              />
              <CurrencyField
                label={t("Banner P&B (≥ 48,7 cm)")}
                hint={t("R$ / clique P&B")}
                value={getNum(insumo, "click_banner_pb", getNum(insumo, "click_a3_pb", 0.3) * 2)}
                step={0.01}
                onValueChange={(v) => setInsumo("click_banner_pb", v)}
              />
              <CurrencyField
                label={t("A4 Colorido (≤ 33 cm)")}
                hint={t("R$ / clique Cor")}
                value={getNum(insumo, "click_a4_color", getNum(insumo, "cor_media", 0.4))}
                step={0.01}
                onValueChange={(v) => {
                  onChange({
                    ...machine,
                    custo_insumo_json: {
                      ...insumo,
                      tipo: "clique_digital",
                      click_a4_color: v,
                      cor_media: v,
                    },
                  });
                }}
              />
              <CurrencyField
                label={t("A3 Colorido (33,1 – 48,6 cm)")}
                hint={t("R$ / clique Cor")}
                value={getNum(insumo, "click_a3_color", getNum(insumo, "cor_media", 0.4) * 2)}
                step={0.01}
                onValueChange={(v) => setInsumo("click_a3_color", v)}
              />
              <CurrencyField
                label={t("Banner Colorido (≥ 48,7 cm)")}
                hint={t("R$ / clique Cor")}
                value={getNum(insumo, "click_banner_color", getNum(insumo, "click_a3_color", 0.8) * 2)}
                step={0.01}
                onValueChange={(v) => setInsumo("click_banner_color", v)}
              />
            </div>
          </>
        )}

        {familia === "grande_formato" && (
          <>
            <FieldGroupLabel label={t("Grande Formato (Boca Útil, Tinta & Passadas)")} badge={`${t("Boca Útil:")} ${formatNumberBR(manchaW, 0, 1)} mm`} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Boca Útil Máx. W (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Comprimento / Mesa H (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <NumericField label={t("Margem Lateral (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <SelectField
                label={t("Tecnologia / Tipo de Tinta")}
                value={getStr(params, "tipo_tinta", "Eco-Solvente")}
                onChange={(v) => setParam("tipo_tinta", v)}
                options={[
                  { value: "Eco-Solvente", label: "Eco-Solvente" },
                  { value: "UV LED", label: "UV LED (Rolo/Flatbed)" },
                  { value: "Látex Base Água", label: t("Látex Base Água") },
                  { value: "Solvente Pesado", label: "Solvente" },
                  { value: "Sublimação", label: t("Sublimação") },
                  { value: "DTF Têxtil", label: t("DTF Têxtil") },
                  { value: "DTF UV", label: "DTF UV" },
                ]}
              />
              <NumericField label={t("Espessura Máx. (mm)")} value={getNum(params, "espessura_max_mm", 2)} min={0} step={0.5} onValueChange={(v) => setParam("espessura_max_mm", v)} />
              <NumericField label={t("Kerf / Alívio (mm)")} value={machine.kerf_mm} min={0} step={0.1} onValueChange={(v) => onChange({ ...machine, kerf_mm: v })} />
            </div>
            <CheckboxField
              label={t("Possui Recorte de Contorno Integrado (Print & Cut)")}
              checked={getBool(params, "recorte_integrado", false)}
              onChange={(checked) => setParam("recorte_integrado", checked)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldGroupLabel label={t("Consumo de Tinta & Insumos (R$ / m²)")} />
              <button
                type="button"
                onClick={() => setCalcModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-info/35 bg-info-bg px-3 text-xs font-bold text-info-fg shadow-2xs transition hover:bg-info-bg"
              >
                <Calculator className="h-4 w-4 text-info-fg" />
                {t("Calcular Custo Real (Tinta + Cabeça + Peças)")}
              </button>
            </div>
            {insumoTipo === "dtf_textil_m2" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CurrencyField label={t("Tinta DTF / m²")} value={getNum(insumo, "tinta_m2", 5.7)} step={0.1} onValueChange={(v) => setInsumo("tinta_m2", v)} />
                <CurrencyField label={t("Pó Poliamida / m²")} value={getNum(insumo, "po_poliamida_m2", 2.88)} step={0.1} onValueChange={(v) => setInsumo("po_poliamida_m2", v)} />
              </div>
            ) : insumoTipo === "dtf_uv_m2" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CurrencyField label={t("Tinta UV DTF / m²")} value={getNum(insumo, "tinta_uv_m2", 9.9)} step={0.1} onValueChange={(v) => setInsumo("tinta_uv_m2", v)} />
                <CurrencyField label={t("Filme B / m²")} value={getNum(insumo, "filme_b_m2", 6.5)} step={0.1} onValueChange={(v) => setInsumo("filme_b_m2", v)} />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CurrencyField label={t("Custo Tinta Médio / m²")} value={getNum(insumo, "custo_m2_medio", 4.8)} step={0.1} onValueChange={(v) => setInsumo("custo_m2_medio", v)} />
                <CurrencyField label={t("Adicional Tinta Branca / m²")} value={getNum(insumo, "adicional_branco_m2", 0)} step={0.1} onValueChange={(v) => setInsumo("adicional_branco_m2", v)} />
              </div>
            )}
          </>
        )}

        {familia === "plotter_recorte" && (
          <>
            <FieldGroupLabel label={t("Plotter de Recorte (Boca, Roletes & Sensor ARMS)")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Boca Útil Máx. (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Margem Roletes (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <NumericField label={t("Kerf Lâmina (mm)")} value={machine.kerf_mm} min={0} step={0.05} onValueChange={(v) => onChange({ ...machine, kerf_mm: v })} />
              <NumericField label={t("Velocidade Corte (mm/s)")} value={getNum(params, "velocidade_corte_mms", 800)} min={0} onValueChange={(v) => setParam("velocidade_corte_mms", v)} />
              <CurrencyField label={t("Desgaste Lâmina (R$/h)")} value={getNum(insumo, "custo_hora", 1.2)} step={0.1} onValueChange={(v) => setInsumo("custo_hora", v)} />
              <div className="flex items-end">
                <CheckboxField
                  label={t("Sensor Óptico (ARMS)")}
                  checked={getBool(params, "sensor_optico", true)}
                  onChange={(checked) => setParam("sensor_optico", checked)}
                />
              </div>
            </div>
          </>
        )}

        {familia === "laminadora" && (
          <>
            <FieldGroupLabel label={t("Laminadora (Boca, Aquecimento & Filme)")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Boca Útil (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Margem Lateral (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <SelectField
                label={t("Tipo de Laminação")}
                value={getStr(params, "tipo_laminacao", "BOPP Quente / Fria")}
                onChange={(v) => setParam("tipo_laminacao", v)}
                options={[
                  { value: "BOPP Quente / Fria", label: t("BOPP Quente / Fria") },
                  { value: "Laminação Fria CV", label: t("Laminação Fria CV") },
                  { value: "BOPP + Hot Stamping", label: "BOPP + Hot Stamping" },
                ]}
              />
              <NumericField label={t("Temperatura Operação (°C)")} value={getNum(params, "temperatura_c", 115)} min={0} onValueChange={(v) => setParam("temperatura_c", v)} />
              <NumericField label={t("Consumo Filme (m²/m²)")} value={getNum(params, "consumo_filme_m2", 1.05)} min={1} step={0.01} onValueChange={(v) => setParam("consumo_filme_m2", v)} />
              <CurrencyField label={t("Energia / Setup (R$/h)")} value={getNum(insumo, "custo_hora", 1.8)} step={0.1} onValueChange={(v) => setInsumo("custo_hora", v)} />
            </div>
          </>
        )}

        {familia === "guilhotina_dobradeira" && (
          <>
            <FieldGroupLabel label={t("Guilhotina & Dobradeira (Boca, Pilha & Bolsas)")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Boca de Corte (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Profundidade Mesa (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <NumericField label={t("Altura Máx. Pilha (mm)")} value={getNum(params, "altura_pilha_mm", 120)} min={0} onValueChange={(v) => setParam("altura_pilha_mm", v)} />
              <NumericField label={t("Nº Bolsas / Dobras")} value={getNum(params, "numero_bolsas_dobra", 0)} integer min={0} max={12} onValueChange={(v) => setParam("numero_bolsas_dobra", v)} />
              <CurrencyField label={t("Afiação / Lâmina (R$/h)")} value={getNum(insumo, "custo_hora", 1.1)} step={0.1} onValueChange={(v) => setInsumo("custo_hora", v)} />
              <div className="flex items-end">
                <CheckboxField
                  label={t("Programação CNC")}
                  checked={getBool(params, "programacao_cnc", true)}
                  onChange={(checked) => setParam("programacao_cnc", checked)}
                />
              </div>
            </div>
          </>
        )}

        {familia === "router_cnc" && (
          <>
            <FieldGroupLabel
              label={t("Router CNC (Mesa X×Y, Eixo Z, Fresa & Alívio Aspire)")}
              badge={`${t("Área Útil:")} ${formatNumberBR(manchaW, 0, 1)}×${formatNumberBR(Math.max(0, machine.formato_max_h_mm - 2 * machine.margem_lateral_mm), 0, 1)} mm`}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Mesa Útil X (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Mesa Útil Y (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <NumericField label={t("Diâmetro Fresa / Kerf (mm)")} value={machine.kerf_mm} min={0} step={0.5} onValueChange={(v) => onChange({ ...machine, kerf_mm: v })} />
              <NumericField label={t("Espessura Máx. (mm)")} value={getNum(params, "espessura_max_mm", 40)} min={0} onValueChange={(v) => setParam("espessura_max_mm", v)} />
              <NumericField label={t("Curso Eixo Z (mm)")} value={getNum(params, "curso_z_mm", 180)} min={0} onValueChange={(v) => setParam("curso_z_mm", v)} />
              <NumericField label={t("Margem Borda Mesa (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <NumericField label={t("Avanço Padrão (mm/min)")} value={getNum(params, "avanco_mm_min", 4500)} min={0} onValueChange={(v) => setParam("avanco_mm_min", v)} />
              <SelectField
                label={t("Fixação da Chapa na Mesa")}
                value={getStr(params, "fixacao_mesa", "Grampo / Sem Sucção (Alívio Aspire)")}
                onChange={(v) => setParam("fixacao_mesa", v)}
                options={[
                  { value: "Grampo / Sem Sucção (Alívio Aspire)", label: t("Grampo / Sem Sucção (Exige Alívio)") },
                  { value: "Mesa de Vácuo (Sucção)", label: t("Mesa de Vácuo (Sucção)") },
                  { value: "Híbrida Vácuo + Grampo", label: t("Híbrida Vácuo + Grampo") },
                ]}
              />
              <CurrencyField label={t("Custo Spindle / Fresa (R$/h)")} value={getNum(insumo, "custo_hora", 6.5)} step={0.5} onValueChange={(v) => setInsumo("custo_hora", v)} />
            </div>
          </>
        )}

        {familia === "laser" && (
          <>
            <FieldGroupLabel label={t("Laser CO2 / Fibra (Área, Potência & Feixe)")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField label={t("Área Útil X (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Área Útil Y (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <SelectField
                label={t("Fonte Laser")}
                value={getStr(params, "tipo_laser", "CO2")}
                onChange={(v) => setParam("tipo_laser", v)}
                options={[
                  { value: "CO2", label: t("CO2 (Acrílico / MDF / Couro)") },
                  { value: "Fibra", label: t("Fibra Óptica (Metais)") },
                  { value: "UV Galvo", label: t("UV Galvo (Marcação)") },
                ]}
              />
              <NumericField label={t("Potência (Watts)")} value={getNum(params, "potencia_w", 150)} min={0} onValueChange={(v) => setParam("potencia_w", v)} />
              <NumericField label={t("Kerf do Feixe (mm)")} value={machine.kerf_mm} min={0} step={0.05} onValueChange={(v) => onChange({ ...machine, kerf_mm: v })} />
              <NumericField label={t("Espessura Máx. (mm)")} value={getNum(params, "espessura_max_mm", 20)} min={0} onValueChange={(v) => setParam("espessura_max_mm", v)} />
              <NumericField label={t("Vel. Gravação (mm/s)")} value={getNum(params, "velocidade_gravacao_mms", 400)} min={0} onValueChange={(v) => setParam("velocidade_gravacao_mms", v)} />
              <NumericField label={t("Margem Lateral (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <CurrencyField label={t("Desgaste Tubo / Óptica (R$/h)")} value={getNum(insumo, "custo_hora", 4.8)} step={0.2} onValueChange={(v) => setInsumo("custo_hora", v)} />
            </div>
          </>
        )}

        {familia === "acabamento_equip" && (
          <>
            <FieldGroupLabel label={t("Equipamento de Acabamento & Corte/Vinco")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField
                label={t("Subtipo do Equipamento")}
                value={getStr(params, "subtipo_equipamento", "Corte e Vinco / Acabamento")}
                onChange={(v) => setParam("subtipo_equipamento", v)}
                colSpan={2}
              />
              <div className="flex items-end">
                <CheckboxField
                  label={t("Exige Faca / Matriz")}
                  checked={getBool(params, "exige_matriz_faca", false)}
                  onChange={(checked) => setParam("exige_matriz_faca", checked)}
                />
              </div>
              <NumericField label={t("Formato Máx. W (mm)")} value={machine.formato_max_w_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_w_mm: v })} />
              <NumericField label={t("Formato Máx. H (mm)")} value={machine.formato_max_h_mm} min={0} onValueChange={(v) => onChange({ ...machine, formato_max_h_mm: v })} />
              <NumericField label={t("Margem / Pinça (mm)")} value={machine.margem_lateral_mm} min={0} onValueChange={(v) => onChange({ ...machine, margem_lateral_mm: v })} />
              <CurrencyField
                label={
                  insumoTipo === "matriz_faca"
                    ? t("Custo Faca Média")
                    : insumoTipo === "verniz_uv_m2"
                      ? t("Custo Verniz UV (R$/m²)")
                      : insumoTipo === "cola_hotmelt" || insumoTipo === "cola_pur"
                        ? t("Cola por Unidade")
                        : t("Insumo / Ferramenta")
                }
                value={getNum(
                  insumo,
                  insumoTipo === "matriz_faca"
                    ? "custo_faca_media"
                    : insumoTipo === "verniz_uv_m2"
                      ? "custo_m2"
                      : insumoTipo === "cola_hotmelt" || insumoTipo === "cola_pur"
                        ? "custo_un_est"
                        : "custo_hora",
                  2
                )}
                step={0.1}
                onValueChange={(v) => {
                  const k =
                    insumoTipo === "matriz_faca"
                      ? "custo_faca_media"
                      : insumoTipo === "verniz_uv_m2"
                        ? "custo_m2"
                        : insumoTipo === "cola_hotmelt" || insumoTipo === "cola_pur"
                          ? "custo_un_est"
                          : "custo_hora";
                  setInsumo(k, v);
                }}
              />
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Cores & Modos de Operação Suportados")} />
        {isPrintingMachine && (
          <div className="mb-3 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}>
            <strong>{t("Regra automática de seleção:")}</strong>{" "}
            {corCap === "somente_pb"
              ? t("Impressora P&B — será bloqueada em orçamentos coloridos (4×0 / 4×4) e liberada em P&B (1×0 / 1×1).")
              : t("Impressora Colorida — atende tanto orçamentos coloridos (4×0 / 4×4) quanto preto e branco (1×0 / 1×1).")}
          </div>
        )}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CORES_COMUNS.map((cor) => {
              const active = machine.cores_suportadas_json.includes(cor);
              return (
                <button
                  key={cor}
                  type="button"
                  onClick={() => toggleCor(cor)}
                  className="rounded-md border px-2.5 py-1 text-[11px] font-semibold transition"
                  style={{
                    borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                    backgroundColor: active ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                    color: active ? "var(--crm-accent)" : "var(--crm-text-muted)",
                  }}
                >
                  {cor === "sem_impressao" ? t("Sem impressão") : cor.replace(/_/g, " ")}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {machine.modos_impressao_json.map((modo, idx) => {
              const modoKey = typeof modo === "string" ? modo : `${modo.id}-${idx}`;
              const modoLabel =
                typeof modo === "string"
                  ? modo
                  : `${modo.label} (${formatBRL(modo.custo_unitario)}/${modo.unidade})`;
              return (
                <span
                  key={modoKey}
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px]"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface-muted)",
                    color: "var(--crm-text)",
                  }}
                >
                  {modoLabel}
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...machine,
                        modos_impressao_json: machine.modos_impressao_json.filter((_, i) => i !== idx),
                      })
                    }
                    className="ml-0.5 text-[10px] font-bold hover:opacity-70"
                    style={{ color: "var(--crm-coral)" }}
                    title={t("Remover modo")}
                  >
                    ×
                  </button>
                </span>
              );
            })}
            <input
              type="text"
              value={newModo}
              onChange={(e) => setNewModo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addModo();
                }
              }}
              placeholder={t("+ adicionar modo...")}
              className="h-8 w-36 rounded-md border px-2.5 text-[11px] outline-hidden"
              style={{
                borderColor: "var(--crm-border)",
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text)",
              }}
            />
          </div>
        </div>
      </SectionCard>
      </>
      )}

      {fichaTab === "custos" && (
      <>
      <SectionCard>
        <FieldGroupLabel
          label={t("Produtividade, Setup & Perdas")}
          badge={`${t("Medida:")} ${machine.unidade_velocidade}`}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <NumericField
            label={`${t("Produção Nominal")} (${machine.unidade_velocidade})`}
            hint={t("Capacidade bruta/h")}
            value={machine.velocidade_nominal}
            min={0.1}
            onValueChange={(v) => onChange({ ...machine, velocidade_nominal: v })}
          />
          <SelectField
            label={t("Unidade de Produção / Tempo")}
            value={machine.unidade_velocidade}
            onChange={(unidade_velocidade) => onChange({ ...machine, unidade_velocidade })}
            options={[
              { value: "fls/h", label: t("Folhas de Máquina / hora (fls/h)") },
              { value: "m2/h", label: t("Metros² / hora (m²/h)") },
              { value: "m/min", label: t("Metros Lineares / min (m/min)") },
              { value: "mm/min", label: t("Avanço CNC / Laser (mm/min)") },
              { value: "ciclos/h", label: t("Ciclos / hora") },
              { value: "cortes/h", label: t("Cortes / hora") },
              { value: "dobras/h", label: t("Dobras / hora") },
              { value: "pçs/h", label: t("Peças / hora") },
            ]}
          />
          <NumericField label={t("Setup / Acerto Padrão (min)")} value={machine.tempo_acerto_min} min={0} onValueChange={(v) => onChange({ ...machine, tempo_acerto_min: v })} />
          <NumericField
            label={`${t("Perda Acerto Fixa")} (${
              machine.tipo_alimentacao === "bobina_rolo"
                ? t("metros")
                : machine.tipo_alimentacao === "mesa_rigida" || machine.tipo_alimentacao === "corte_cnc"
                  ? t("chapas / pçs")
                  : t("folhas máq.")
            })`}
            hint={
              machine.tipo_alimentacao === "bobina_rolo"
                ? t("Desperdício inicial por ordem (ex: 0,4 m = 40 cm)")
                : t("Desperdício inicial por ordem")
            }
            value={machine.perda_acerto_fixa}
            min={0}
            step={machine.tipo_alimentacao === "bobina_rolo" ? 0.1 : 1}
            onValueChange={(v) => onChange({ ...machine, perda_acerto_fixa: v })}
          />
          <PercentField label={t("Perda Variável de Tiragem")} step={0.5} value={machine.perda_variavel_pct} onValueChange={(v) => onChange({ ...machine, perda_variavel_pct: v })} />
          <PercentField
            label={t("Eficiência Operacional")}
            min={10}
            max={100}
            step={5}
            integer
            value={eficienciaPct}
              onValueChange={(pct) =>
              onChange({
                ...machine,
                fator_eficiencia: Math.max(0.1, Math.min(1, Math.round(pct) / 100)),
              })
            }
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: "var(--crm-border)" }}>
          <CheckboxField
            label={t("Operador acompanha em tempo integral (soma Hora-Homem durante toda a produção; se desmarcado, soma só no Setup)")}
            checked={machine.operador_tempo_integral ?? true}
            onChange={(checked) => onChange({ ...machine, operador_tempo_integral: checked })}
          />
        </div>

        <div className="mt-4 space-y-2.5 border-t pt-4" style={{ borderColor: "var(--crm-border)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--crm-text)" }}>
                {t("Perfis de Velocidade / Qualidade (ex.: 720 DPI vs 1080 DPI, Papel Leve vs Grosso)")}
              </p>
              <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Permite escolher o nível de impressão no orçamento e registrar na O.S.")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const list = machine.perfis_velocidade_json ?? [];
                onChange({
                  ...machine,
                  perfis_velocidade_json: [
                    ...list,
                    {
                      id: `perfil_${Date.now().toString(36)}`,
                      label: list.length === 0 ? "Rápido (720 DPI)" : `Modo ${list.length + 1}`,
                      velocidade_nominal: machine.velocidade_nominal,
                      unidade_velocidade: machine.unidade_velocidade,
                      padrao: list.length === 0,
                    },
                  ],
                });
              }}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-bold"
              style={{
                borderColor: "var(--crm-accent)",
                backgroundColor: "var(--crm-accent-soft)",
                color: "var(--crm-accent)",
              }}
            >
              + {t("Adicionar Perfil")}
            </button>
          </div>

          {(machine.perfis_velocidade_json ?? []).length > 0 && (
            <div className="space-y-2">
              {(machine.perfis_velocidade_json ?? []).map((perf, idx) => (
                <div
                  key={perf.id}
                  className="grid grid-cols-1 items-center gap-2 rounded-xl border p-2.5 sm:grid-cols-12"
                  style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}
                >
                  <div className="sm:col-span-6">
                    <input
                      type="text"
                      value={perf.label}
                      onChange={(e) => {
                        const next = [...(machine.perfis_velocidade_json ?? [])];
                        next[idx] = { ...perf, label: e.target.value };
                        onChange({ ...machine, perfis_velocidade_json: next });
                      }}
                      placeholder={t("Ex.: 720 DPI (4 passadas)")}
                      className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                      style={{ borderColor: "var(--crm-border-strong)", backgroundColor: "var(--crm-surface)" }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <NumericField
                      label=""
                      value={perf.velocidade_nominal}
                      min={0.1}
                      onValueChange={(v) => {
                        const next = [...(machine.perfis_velocidade_json ?? [])];
                        next[idx] = { ...perf, velocidade_nominal: v };
                        onChange({ ...machine, perfis_velocidade_json: next });
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                      <input
                        type="radio"
                        name={`padrao-${machine.id}`}
                        checked={Boolean(perf.padrao)}
                        onChange={() => {
                          const next = (machine.perfis_velocidade_json ?? []).map((p, i) => ({
                            ...p,
                            padrao: i === idx,
                          }));
                          onChange({ ...machine, perfis_velocidade_json: next });
                        }}
                      />
                      {t("Padrão")}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = (machine.perfis_velocidade_json ?? []).filter((_, i) => i !== idx);
                        onChange({ ...machine, perfis_velocidade_json: next });
                      }}
                      className="rounded-md px-2 py-1 text-xs font-bold"
                      style={{ color: "var(--crm-coral-fg)" }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SectionCard>

      {/* DENSIDADES / COBERTURAS (DENS — PUXADAS AUTOMATICAMENTE NO ORÇAMENTO) */}
      {(machine.grupo_maquina ?? inferMachineGroup(machine.categoria)) === "impressao" && (() => {
        const densModes: MachineDensityMode[] = getMachineDensityModes(machine);
        const isDigitalClickTable = familia === "digital_folha";
        const defaultVtb: number[] = [
          getNum(insumo, "click_a4_pb", getNum(insumo, "pb", 0.15)),
          getNum(insumo, "click_a3_pb", getNum(insumo, "pb", 0.15) * 2),
          getNum(insumo, "click_banner_pb", getNum(insumo, "click_a3_pb", 0.3) * 2),
          getNum(insumo, "click_a4_color", getNum(insumo, "cor_media", 0.4)),
          getNum(insumo, "click_a3_color", getNum(insumo, "cor_media", 0.4) * 2),
          getNum(insumo, "click_banner_color", getNum(insumo, "click_a3_color", 0.8) * 2),
        ];
        const saveDensModes = (nextModes: MachineDensityMode[]) => {
          onChange({ ...machine, modos_impressao_json: nextModes });
        };
        const getModeVtb = (dm: MachineDensityMode): number[] =>
          Array.isArray(dm.vtb) && dm.vtb.length >= 6
            ? dm.vtb.slice(0, 6).map((x) => Number(x) || 0)
            : [
                defaultVtb[0] ?? 0,
                defaultVtb[1] ?? 0,
                defaultVtb[2] ?? 0,
                dm.custo_unitario || (defaultVtb[3] ?? 0),
                defaultVtb[4] ?? (dm.custo_unitario * 2),
                defaultVtb[5] ?? (dm.custo_unitario * 3),
              ];
        const updateModeVtb = (idx: number, dm: MachineDensityMode, pos: number, val: number) => {
          const nextVtb = [...getModeVtb(dm)];
          nextVtb[pos] = Number.isFinite(val) && val >= 0 ? val : 0;
          const next = [...densModes];
          next[idx] = {
            ...dm,
            vtb: nextVtb,
            custo_unitario: pos === 3 ? nextVtb[3]! : dm.custo_unitario,
          };
          saveDensModes(next);
        };
        return (
          <SectionCard>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <FieldGroupLabel
                  label={
                    isDigitalClickTable
                      ? t("Densidades & Tabela de Cliques por Tamanho (A4 / A3 / Banner)")
                      : t("Densidades / Coberturas (DENS — ligadas ao Orçamento)")
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  {isDigitalClickTable
                    ? t(
                        "Cada modo (Leve / Médio / HQ) aplica automaticamente o preço de A4 (≤33cm), A3 (33,1–48,6cm) ou Banner (≥48,7cm) conforme o corte da folha no orçamento.",
                      )
                    : t(
                        "Ao escolher esta máquina em IMPRES no orçamento, o seletor DENS carrega exatamente estas opções com seu custo e velocidade.",
                      )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  saveDensModes([
                    ...densModes,
                    {
                      id: `dens_${Date.now().toString(36)}`,
                      label: `Densidade ${densModes.length + 1}`,
                      custo_unitario: isDigitalClickTable ? (defaultVtb[3] ?? 0.4) : 0.6,
                      unidade: familia === "grande_formato" ? "m2" : "clq",
                      velocidade_nominal: machine.velocidade_nominal,
                      ...(isDigitalClickTable ? { vtb: [...defaultVtb] } : {}),
                    },
                  ])
                }
                className="rounded-md border border-sky-700 bg-info-bg px-2.5 py-1 text-xs font-semibold text-info-fg hover:bg-info-bg"
              >
                + {t("Adicionar Densidade")}
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-border">
              {isDigitalClickTable ? (
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-elevated text-[10px] font-bold uppercase text-muted-foreground">
                      <th className="min-w-[140px] px-2 py-1.5 text-left">Modo / Qualidade</th>
                      <th className="w-[74px] px-1 py-1.5 text-right text-muted-foreground">A4 P&amp;B</th>
                      <th className="w-[74px] px-1 py-1.5 text-right text-muted-foreground">A3 P&amp;B</th>
                      <th className="w-[78px] px-1 py-1.5 text-right text-muted-foreground">Banner P&amp;B</th>
                      <th className="w-[74px] px-1 py-1.5 text-right text-info-fg">A4 Cor</th>
                      <th className="w-[74px] px-1 py-1.5 text-right text-info-fg">A3 Cor</th>
                      <th className="w-[78px] px-1 py-1.5 text-right text-info-fg">Banner Cor</th>
                      <th className="w-[76px] px-1 py-1.5 text-right">Vel (fl/h)</th>
                      <th className="w-8 px-1 py-1.5"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {densModes.map((dm, idx) => {
                      const vtb = getModeVtb(dm);
                      return (
                        <tr key={`${dm.id}-${idx}`} className="border-b border-border">
                          <td className="px-1.5 py-1">
                            <input
                              type="text"
                              value={dm.label}
                              onChange={(e) => {
                                const next = [...densModes];
                                next[idx] = { ...dm, label: e.target.value };
                                saveDensModes(next);
                              }}
                              className="h-7 w-full rounded-md border border-border bg-surface px-2 text-xs font-medium outline-hidden focus:border-primary"
                            />
                          </td>
                          {[0, 1, 2, 3, 4, 5].map((pos) => (
                            <td key={pos} className="px-1 py-1">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={vtb[pos] ?? 0}
                                onChange={(e) => updateModeVtb(idx, dm, pos, parseFloat(e.target.value))}
                                className={`h-7 w-full rounded-md border px-1 text-right font-mono text-[11px] font-semibold outline-hidden focus:border-primary ${
                                  pos >= 3
                                    ? "border-info/30 bg-sky-50/40 text-info-fg"
                                    : "border-border bg-surface text-foreground"
                                }`}
                              />
                            </td>
                          ))}
                          <td className="px-1 py-1">
                            <input
                              type="number"
                              step="1"
                              min={1}
                              value={dm.velocidade_nominal ?? machine.velocidade_nominal}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                const next = [...densModes];
                                next[idx] = {
                                  ...dm,
                                  velocidade_nominal: Number.isFinite(v) && v > 0 ? v : undefined,
                                };
                                saveDensModes(next);
                              }}
                              className="h-7 w-full rounded-md border border-border bg-surface px-1 text-right font-mono text-[11px] outline-hidden focus:border-primary"
                            />
                          </td>
                          <td className="px-1 py-1 text-center">
                            <button
                              type="button"
                              onClick={() => saveDensModes(densModes.filter((_, i) => i !== idx))}
                              className="text-sm font-bold text-text-subtle hover:text-error-fg"
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {densModes.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-3 py-4 text-center text-xs text-text-subtle">
                          Nenhuma densidade cadastrada ainda. Clique em &ldquo;+ Adicionar Densidade&rdquo;.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-elevated text-[10.5px] font-bold uppercase text-muted-foreground">
                      <th className="w-28 px-2 py-1.5 text-left">Código</th>
                      <th className="px-2 py-1.5 text-left">Nome (exibido em DENS)</th>
                      <th className="w-28 px-2 py-1.5 text-right">Custo (R$)</th>
                      <th className="w-24 px-2 py-1.5 text-center">Unidade</th>
                      <th className="w-28 px-2 py-1.5 text-right">Velocidade</th>
                      <th className="w-9 px-1 py-1.5"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {densModes.map((dm, idx) => (
                      <tr key={`${dm.id}-${idx}`} className="border-b border-border">
                        <td className="px-1.5 py-1">
                          <input
                            type="text"
                            value={dm.id}
                            onChange={(e) => {
                              const next = [...densModes];
                              next[idx] = { ...dm, id: e.target.value };
                              saveDensModes(next);
                            }}
                            className="h-7 w-full rounded-md border border-border bg-surface px-1.5 font-mono text-xs outline-hidden focus:border-primary"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="text"
                            value={dm.label}
                            onChange={(e) => {
                              const next = [...densModes];
                              next[idx] = { ...dm, label: e.target.value };
                              saveDensModes(next);
                            }}
                            className="h-7 w-full rounded-md border border-border bg-surface px-2 text-xs font-medium outline-hidden focus:border-primary"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={dm.custo_unitario}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              const next = [...densModes];
                              next[idx] = { ...dm, custo_unitario: Number.isFinite(v) && v >= 0 ? v : 0 };
                              saveDensModes(next);
                            }}
                            className="h-7 w-full rounded-md border border-border bg-surface px-1.5 text-right font-mono text-xs font-semibold outline-hidden focus:border-primary"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <select
                            value={dm.unidade}
                            onChange={(e) => {
                              const next = [...densModes];
                              next[idx] = { ...dm, unidade: e.target.value };
                              saveDensModes(next);
                            }}
                            className="h-7 w-full rounded-md border border-border bg-surface px-1 text-xs outline-hidden focus:border-primary"
                          >
                            <option value="clq">clq</option>
                            <option value="m2">m²</option>
                          </select>
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            step="1"
                            min={1}
                            value={dm.velocidade_nominal ?? machine.velocidade_nominal}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              const next = [...densModes];
                              next[idx] = {
                                ...dm,
                                velocidade_nominal: Number.isFinite(v) && v > 0 ? v : undefined,
                              };
                              saveDensModes(next);
                            }}
                            className="h-7 w-full rounded-md border border-border bg-surface px-1.5 text-right font-mono text-xs outline-hidden focus:border-primary"
                          />
                        </td>
                        <td className="px-1 py-1 text-center">
                          <button
                            type="button"
                            onClick={() => saveDensModes(densModes.filter((_, i) => i !== idx))}
                            className="text-sm font-bold text-text-subtle hover:text-error-fg"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                    {densModes.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-xs text-text-subtle">
                          Nenhuma densidade cadastrada ainda. Clique em &ldquo;+ Adicionar Densidade&rdquo;.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </SectionCard>
        );
      })()}
      </>
      )}

      {/* LIMITES, MÍNIMOS & REGRAS OPERACIONAIS */}
      {fichaTab === "avancado" && (
      <SectionCard>
        <FieldGroupLabel
          label={t("Limites de Mídia, Mínimos & Regras Operacionais")}
          badge={`${t("Mancha Útil:")} ${Math.max(0, machine.formato_max_w_mm - 2 * machine.margem_lateral_mm)}×${Math.max(0, machine.formato_max_h_mm - machine.pinca_mm - machine.contrapinca_mm)} mm`}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <NumericField
            label={t("Gramatura Mín. (g/m²)")}
            hint={t("0 = sem limite")}
            value={weightBounds.grmin}
            min={0}
            max={2000}
            onValueChange={(v) => setParamsBatch({ grmin: v, gramatura_min_g: v })}
          />
          <NumericField
            label={t("Gramatura Máx. (g/m²)")}
            hint={t("Ex.: 300g • 0 = livre")}
            value={weightBounds.grmax}
            min={0}
            max={2000}
            onValueChange={(v) => setParamsBatch({ grmax: v, gramatura_max_g: v })}
          />
          <NumericField
            label={t("Espessura Máx. (mm)")}
            hint={t("Chapas/rígidos • 0 = livre")}
            value={getNum(params, "altmax", 0)}
            min={0}
            max={500}
            step={0.5}
            onValueChange={(v) => setParam("altmax", v)}
          />
          <PercentField
            label={t("Acréscimo de Tempo (%)")}
            value={getNum(params, "pacrtp", 0)}
            min={0}
            max={200}
            onValueChange={(v) => setParam("pacrtp", v)}
          />
          <NumericField
            label={t("Tempo Mínimo (min)")}
            hint={t("Mínimo cobrado por ordem")}
            value={getNum(params, "tmin", 0)}
            min={0}
            max={600}
            onValueChange={(v) => setParam("tmin", v)}
          />
          <NumericField
            label={t("Fração de Tempo (min)")}
            hint={t("Ex.: 5 = arredonda de 5 em 5 min")}
            value={getNum(params, "fracao", 0)}
            min={0}
            max={120}
            onValueChange={(v) => setParam("fracao", v)}
          />
          <CurrencyField
            label={t("Valor Mínimo Produção (R$)")}
            value={getNum(params, "prmin", 0)}
            step={1}
            onValueChange={(v) => setParam("prmin", v)}
          />
          <CurrencyField
            label={t("Preço Fixo de Acerto (R$)")}
            value={getNum(params, "prac", 0)}
            step={1}
            onValueChange={(v) => setParam("prac", v)}
          />
          <NumericField
            label={t("Nº de Operadores")}
            integer
            min={1}
            max={10}
            value={Math.max(1, getNum(params, "npess", 1))}
            onValueChange={(v) => setParam("npess", Math.max(1, Math.round(v)))}
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <CheckboxField
            label={t("Validar medidas e gramatura no orçamento")}
            checked={getBool(params, "checmed", true)}
            onChange={(v) => setParam("checmed", v)}
          />
          <CheckboxField
            label={t("Cálculo automático no comparador")}
            checked={getBool(params, "calcauto", true)}
            onChange={(v) => setParam("calcauto", v)}
          />
          <CheckboxField
            label={t("Atua em Pré-impressão")}
            checked={getBool(params, "papel_pre", false)}
            onChange={(v) => setParam("papel_pre", v)}
          />
          <CheckboxField
            label={t("Atua em Impressão")}
            checked={getBool(
              params,
              "papel_impr",
              (machine.grupo_maquina ?? inferMachineGroup(machine.categoria)) === "impressao",
            )}
            onChange={(v) => setParam("papel_impr", v)}
          />
          <CheckboxField
            label={t("Atua em Acabamento")}
            checked={getBool(
              params,
              "papel_acab",
              (machine.grupo_maquina ?? inferMachineGroup(machine.categoria)) === "acabamento",
            )}
            onChange={(v) => setParam("papel_acab", v)}
          />
        </div>
      </SectionCard>
      )}

      {fichaTab === "custos" && (
      <SectionCard>
        <FieldGroupLabel
          label={t("Investimento, Depreciação/h & Vínculo RKW")}
          badge={`${t("Deprec. Calc:")} ${formatBRL(depCalculada)}/h`}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CurrencyField label={t("Valor do Equipamento")} value={machine.valor_equipamento} step={500} onValueChange={(v) => onChange({ ...machine, valor_equipamento: v })} />
          <CurrencyField label={t("Valor Residual")} value={machine.valor_residual} step={500} onValueChange={(v) => onChange({ ...machine, valor_residual: v })} />
          <NumericField label={t("Vida Útil (meses)")} value={machine.vida_util_meses} integer min={1} max={600} onValueChange={(v) => onChange({ ...machine, vida_util_meses: v })} />
          <NumericField label={t("Horas/Mês Referência")} value={machine.horas_mes_referencia} min={1} max={744} onValueChange={(v) => onChange({ ...machine, horas_mes_referencia: v })} />
          <NumericField label={t("Consumo Energia (kWh)")} value={machine.consumo_kwh} min={0} step={0.1} onValueChange={(v) => onChange({ ...machine, consumo_kwh: v })} />
          <FieldShell label={t("Depreciação / hora")}>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <CurrencyField
                  label=""
                  value={machine.depreciacao_hora}
                  step={0.25}
                  onValueChange={(v) => onChange({ ...machine, depreciacao_hora: v })}
                />
              </div>
              <button
                type="button"
                onClick={() => onChange({ ...machine, depreciacao_hora: depCalculada })}
                title={t("Aplicar depreciação calculada pela fórmula (Aquisição - Residual) / (Vida × Horas)")}
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition hover:opacity-85"
                style={{
                  borderColor: "var(--crm-accent)",
                  backgroundColor: "var(--crm-accent-soft)",
                  color: "var(--crm-accent)",
                }}
              >
                <Calculator className="h-3.5 w-3.5" />
                {t("Auto")}
              </button>
            </div>
          </FieldShell>
          <CurrencyField
            label={t("Custo-Hora RKW Efetivo (R$/hora)")}
            hint={t("Setor RKW + Depreciação/h")}
            value={machine.custo_hora_rkw_efetivo}
            step={1}
            colSpan={2}
            onValueChange={(v) => onChange({ ...machine, custo_hora_rkw_efetivo: v, custo_hora_rkw_manual: v })}
          />
        </div>

        <div
          className="space-y-3 rounded-xl border p-3.5 text-xs"
          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
              {t("As despesas e o valor/h base do setor são calculados no")}{" "}
              <strong>{t("Mapa RKW")}</strong>{" "}
              {t("e somados automaticamente à depreciação acima.")}
            </span>
            <Link
              href="/app/rkw"
              className="inline-flex items-center gap-1 text-[11px] font-bold hover:underline"
              style={{ color: "var(--crm-accent)" }}
            >
              {t("Abrir Mapa RKW")}
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          {centrosRkw.length > 0 && (
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="min-w-[220px] flex-1">
                <FieldShell label={t("Centro de Custo RKW Vinculado")}>
                  <SearchableSelect
                    value={machine.rkw_centro_custo_id ?? ""}
                    onChange={(val) => {
                      const nextId = val || null;
                      if (!nextId) {
                        onChange({ ...machine, rkw_centro_custo_id: null });
                        return;
                      }
                      const cc = centrosRkw.find((c) => c.id === nextId);
                      onChange({
                        ...machine,
                        rkw_centro_custo_id: nextId,
                        custo_hora_rkw_manual: null,
                        ...(cc
                          ? {
                              depreciacao_hora: depCalculada,
                              custo_hora_rkw_efetivo:
                                Math.round((cc.custo_hora_rkw_calculado + depCalculada) * 100) / 100,
                            }
                          : {}),
                      });
                    }}
                    allowClear
                    clearLabel={t("Manual / Sem vínculo RKW")}
                    placeholder={t("Selecionar centro de custo...")}
                    searchPlaceholder={t("Buscar centro de custo pelo nome...")}
                    options={centrosRkw.map((c) => ({
                      value: c.id,
                      label: `${c.codigo} • ${c.nome}`,
                      rightText: `${formatBRL(c.custo_hora_rkw_calculado)}/h`,
                    }))}
                  />
                </FieldShell>
              </div>
              {machine.rkw_centro_custo_id && (
                <button
                  type="button"
                  onClick={() => {
                    const cc = centrosRkw.find((c) => c.id === machine.rkw_centro_custo_id);
                    if (!cc) return;
                    onChange({
                      ...machine,
                      depreciacao_hora: depCalculada,
                      custo_hora_rkw_manual: null,
                      custo_hora_rkw_efetivo: Math.round((cc.custo_hora_rkw_calculado + depCalculada) * 100) / 100,
                    });
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition hover:opacity-85"
                  style={{
                    borderColor: "var(--crm-accent)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-accent)",
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {t("Somar Setor + Depreciação")}
                </button>
              )}
            </div>
          )}
        </div>
      </SectionCard>
      )}

      <FichaActions
        isNew={machine.isNew}
        saving={saving}
        onSave={onSave}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />

      {calcModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-3 sm:p-6"
          onClick={() => setCalcModalOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-border-strong bg-surface-elevated p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {t("Calculadora de Custo Real:")} {machine.nome}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t("Calcule tinta/toner + peças periódicas e aplique direto nesta ficha.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCalcModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-muted-foreground hover:bg-surface-elevated"
                aria-label="Fechar calculadora"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <CalculadoraCustoMaquina
              boundMachine={machine}
              saving={saving}
              onApplyToMachine={(updated) => {
                onChange(updated);
                setCalcModalOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
