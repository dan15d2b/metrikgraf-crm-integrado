"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, SlidersHorizontal } from "lucide-react";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { useT } from "@/hooks/i18n/useT";
import {
  FINISH_CATEGORY_LABELS,
  getFinishCategoryLabel,
  getMachineFamilyMeta,
} from "@/lib/metrikgraf/catalog/categories";
import { formatBRL } from "@/lib/metrikgraf/format";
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
import type {
  FinishRecord,
  FormulaRecord,
  MachineRecord,
  PresetCatalogItem,
} from "./types";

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

export function FichaAcabamento({
  finish,
  presets,
  machines,
  formulas,
  saving,
  onChange,
  onSave,
  onDuplicate,
  onDelete,
  onImportPreset,
  onOpenPresetModal,
}: {
  finish: FinishRecord;
  presets: PresetCatalogItem[];
  machines: MachineRecord[];
  formulas: FormulaRecord[];
  saving: boolean;
  onChange: (next: FinishRecord) => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImportPreset: (preset: PresetCatalogItem) => void;
  onOpenPresetModal: () => void;
}) {
  const t = useT();
  const params = (finish.parametros_json ?? {}) as Record<string, unknown>;
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const setParam = (key: string, val: unknown) => {
    onChange({
      ...finish,
      parametros_json: { ...params, [key]: val },
    });
  };

  const valorMinimo = getNum(params, "valor_minimo", 0);

  const simCustoExemplo = useMemo(() => {
    const setupCost = (finish.tempo_setup_min / 60) * finish.custo_hora_rkw;
    const qtyRef = 100;
    const prodCost =
      finish.velocidade_hora > 0
        ? (qtyRef / finish.velocidade_hora) * finish.custo_hora_rkw
        : 0;
    const insumoCost = qtyRef * finish.custo_insumo_unitario;
    const calc = setupCost + prodCost + insumoCost;
    return valorMinimo > 0 ? Math.max(calc, valorMinimo) : calc;
  }, [finish, valorMinimo]);

  return (
    <div className="space-y-5">
      <FichaHeader
        title={t("Ficha Técnica de Acabamento / Processo")}
        categoryLabel={t(getFinishCategoryLabel(finish.categoria))}
        isNew={finish.isNew}
        presetCode={finish.preset_origem_codigo}
        ativo={finish.ativo}
        onToggleAtivo={() => onChange({ ...finish, ativo: !finish.ativo })}
      />

      <PresetImportBar
        presets={presets}
        activeFamilia={finish.categoria}
        currentCodigo={finish.preset_origem_codigo}
        onSelectPreset={onImportPreset}
        onOpenModal={onOpenPresetModal}
      />

      <SectionCard>
        <FieldGroupLabel label={t("Identificação & Aplicação")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={t("Nome do Acabamento / Processo")}
            value={finish.nome}
            onChange={(nome) => onChange({ ...finish, nome })}
            colSpan={2}
          />
          <FieldShell label={t("Categoria do Processo (17+ / Livre)")}>
            <SearchableSelect
              value={finish.categoria}
              onChange={(categoria) => onChange({ ...finish, categoria })}
              placeholder={t("Selecionar categoria...")}
              searchPlaceholder={t("Buscar categoria pelo nome...")}
              options={(Object.keys(FINISH_CATEGORY_LABELS) as Array<keyof typeof FINISH_CATEGORY_LABELS>).map((value) => ({
                value,
                label: t(FINISH_CATEGORY_LABELS[value]!),
              }))}
            />
          </FieldShell>
          <SelectField
            label={t("Unidade de Cobrança / Cálculo")}
            value={finish.unidade_calculo}
            onChange={(unidade_calculo) => onChange({ ...finish, unidade_calculo })}
            options={[
              { value: "m2", label: t("Metro Quadrado (m²)") },
              { value: "metro_linear", label: t("Metro Linear (m)") },
              { value: "folha", label: t("Por Folha de Máquina") },
              { value: "golpe", label: t("Por Golpe (Guilhotina)") },
              { value: "unidade", label: t("Por Unidade (un)") },
              { value: "cento", label: t("Por Cento (100 un)") },
              { value: "milheiro", label: t("Por Milheiro (1.000 un)") },
              { value: "par", label: t("Por Par") },
              { value: "hora", label: t("Por Hora (h)") },
              { value: "fixo", label: t("Valor Fixo / Job") },
            ]}
          />
          <SelectField
            label={t("Aplicação")}
            value={finish.tipo_aplicacao}
            onChange={(tipo_aplicacao) => onChange({ ...finish, tipo_aplicacao })}
            options={[
              { value: "grafico", label: t("Gráfica Rápida / Offset") },
              { value: "comunicacao_visual", label: t("Comunicação Visual / Fachadas") },
              { value: "embalagem", label: t("Embalagens / Corte e Vinco") },
              { value: "ambas", label: t("Híbrido (Gráfica & CV)") },
            ]}
          />
          <SelectField
            label={t("Escala de Tiragem Recomendada")}
            value={finish.escala_tiragem}
            onChange={(val) =>
              onChange({ ...finish, escala_tiragem: val as FinishRecord["escala_tiragem"] })
            }
            options={[
              { value: "ambas", label: t("Ambas (Pequena e Grande)") },
              { value: "pequena", label: t("Pequena Tiragem / Sob Demanda") },
              { value: "grande", label: t("Grande Tiragem / Industrial") },
            ]}
          />
        </div>
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Parâmetros de Produção, Setup & Custos")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <CurrencyField
            label={`${t("Custo Insumo")} / ${finish.unidade_calculo}`}
            value={finish.custo_insumo_unitario}
            step={0.1}
            onValueChange={(v) => onChange({ ...finish, custo_insumo_unitario: v })}
          />
          <NumericField
            label={t("Setup / Preparo (min)")}
            value={finish.tempo_setup_min}
            min={0}
            onValueChange={(v) => onChange({ ...finish, tempo_setup_min: v })}
          />
          <NumericField
            label={t("Velocidade / Hora")}
            value={finish.velocidade_hora}
            min={0}
            onValueChange={(v) => onChange({ ...finish, velocidade_hora: v })}
          />
          <CurrencyField
            label={t("Custo-Hora RKW (R$/h)")}
            hint={finish.maquina_id ? t("Sincronizado c/ máquina") : undefined}
            value={finish.custo_hora_rkw}
            step={1}
            onValueChange={(v) => onChange({ ...finish, custo_hora_rkw: v })}
          />
          <PercentField
            label={t("Quebra Variável")}
            step={0.5}
            value={finish.quebra_variavel_pct}
            onValueChange={(v) => onChange({ ...finish, quebra_variavel_pct: v })}
          />
          <CurrencyField
            label={t("Valor Mínimo por Pedido (R$)")}
            hint={t("0 = sem mínimo")}
            value={valorMinimo}
            step={5}
            onValueChange={(v) => setParam("valor_minimo", Math.max(0, v))}
          />
          <div className="flex items-end">
            <CheckboxField
              label={t("Exige Operador (soma Hora-Homem padrão)")}
              checked={finish.exige_operador ?? true}
              onChange={(checked) => onChange({ ...finish, exige_operador: checked })}
            />
          </div>
          <div
            className="flex flex-col justify-center rounded-lg border px-3 py-2"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <span className="text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Simulação")} (100 {finish.unidade_calculo}){valorMinimo > 0 ? " • c/ mínimo" : ""}
            </span>
            <span className="font-mono text-xs font-bold tabular-nums" style={{ color: "var(--crm-accent)" }}>
              {formatBRL(simCustoExemplo)}
            </span>
          </div>
        </div>
      </SectionCard>

      <SectionCard>
        <FieldGroupLabel label={t("Vínculo Operacional (Máquina)")} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldShell label={t("Máquina Vinculada (Puxa Custo-Hora RKW)")}>
            <SearchableSelect
              value={finish.maquina_id ?? ""}
              onChange={(val) => {
                const linked = val ? machines.find((m) => m.id === val) : undefined;
                onChange({
                  ...finish,
                  maquina_id: val || null,
                  custo_hora_rkw: linked ? linked.custo_hora_rkw_efetivo : finish.custo_hora_rkw,
                });
              }}
              allowClear
              clearLabel={t("Nenhuma / Manual / Bancada")}
              placeholder={t("Selecionar máquina vinculada...")}
              searchPlaceholder={t("Buscar máquina pelo nome...")}
              options={machines
                .filter((m) => (m.grupo_maquina ?? "impressao") !== "impressao")
                .map((m) => ({
                  value: m.id,
                  label: m.nome,
                  group: t(getMachineFamilyMeta(m.categoria).label),
                  rightText: `${formatBRL(m.custo_hora_rkw_efetivo)}/h`,
                }))}
            />
          </FieldShell>
          <TextField
            label={t("Sigla / Código Curto")}
            hint={t("Opcional")}
            value={getStr(params, "sigla", "")}
            onChange={(v) => setParam("sigla", v.toUpperCase())}
            placeholder="Ex.: BOPPFOIN, ILHOS, WIREO"
          />
        </div>

        {/* Gaveta recolhível: Fórmulas & Parâmetros Avançados */}
        <div className="rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold transition hover:opacity-85"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
              {t("Avançado: Fórmulas & Parâmetros Personalizados")}
              {(Boolean(finish.formula_id) ||
                (typeof params.ge4_script === "string" && params.ge4_script.trim().length > 0)) && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                >
                  {t("Regra ativa")}
                </span>
              )}
            </span>
            {advancedOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0" />
            )}
          </button>

          {advancedOpen && (
            <div className="space-y-4 border-t p-3.5" style={{ borderColor: "var(--crm-border)" }}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldShell label={t("Fórmula Configurável")}>
                  <SearchableSelect
                    value={finish.formula_id ?? ""}
                    onChange={(val) => onChange({ ...finish, formula_id: val || null })}
                    allowClear
                    clearLabel={t("Padrão da Unidade de Cálculo")}
                    placeholder={t("Selecionar fórmula...")}
                    searchPlaceholder={t("Buscar fórmula pelo nome ou código...")}
                    options={formulas.map((f) => ({
                      value: f.id,
                      label: `${f.codigo} — ${f.nome}`,
                    }))}
                  />
                </FieldShell>
                <TextField
                  label={t("Centro de Custo RKW (referência)")}
                  value={getStr(params, "cc", "")}
                  onChange={(v) => setParam("cc", v)}
                  placeholder="Ex.: CC-ACB"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TextField
                  label={t("Rótulo Parâmetro 1")}
                  value={getStr(params, "par1_label", "")}
                  onChange={(v) => setParam("par1_label", v || undefined)}
                  placeholder="Ex.: Espaçamento (cm) ou Lados"
                />
                <TextField
                  label={t("Rótulo Parâmetro 2")}
                  value={getStr(params, "par2_label", "")}
                  onChange={(v) => setParam("par2_label", v || undefined)}
                  placeholder="Ex.: Qt. anéis/un ou Nº pessoas"
                />
                <TextField
                  label={t("Rótulo Parâmetro 3")}
                  value={getStr(params, "par3_label", "")}
                  onChange={(v) => setParam("par3_label", v || undefined)}
                  placeholder="Ex.: Deslocamento (R$)"
                />
              </div>

              {Array.isArray(params.ge4_tbvals) && (params.ge4_tbvals as number[]).length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(params.ge4_tbvals as number[]).map((val, idx) => {
                    const refs = Array.isArray(params.ge4_tbrefs) ? (params.ge4_tbrefs as string[]) : [];
                    const refLabel = refs[idx] ? `${t("Parâm.")} ${idx + 1} (${refs[idx]})` : `${t("Parâm.")} ${idx + 1}`;
                    return (
                      <NumericField
                        key={idx}
                        label={refLabel}
                        value={Number(val) || 0}
                        step={0.01}
                        onValueChange={(nextVal) => {
                          const nextArr = [...(params.ge4_tbvals as number[])];
                          nextArr[idx] = nextVal;
                          setParam("ge4_tbvals", nextArr);
                        }}
                      />
                    );
                  })}
                </div>
              )}

              <div>
                <label
                  className="mb-1 block text-xs font-semibold"
                  style={{ color: "var(--crm-text-subtle)" }}
                >
                  {t("Fórmula Avançada de Cálculo")}
                </label>
                <textarea
                  rows={4}
                  value={getStr(params, "ge4_script", "")}
                  onChange={(e) => setParam("ge4_script", e.target.value)}
                  placeholder="Opcional — usado apenas para processos com regra matemática própria"
                  className="w-full rounded-lg border px-2.5 py-2 font-mono text-xs outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {(finish.categoria === "corte_dobra_vinco" || finish.categoria === "embalagem_montagem") && (
          <>
            <FieldGroupLabel label={t("Parâmetros de Faca & Matriz")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CurrencyField
                label={t("Custo Médio Faca / Matriz")}
                value={getNum(params, "custo_faca_padrao", 180)}
                step={10}
                onValueChange={(v) => setParam("custo_faca_padrao", v)}
              />
              <div className="flex items-end">
                <CheckboxField
                  label={t("Cobra Faca Separada na Proposta")}
                  checked={getBool(params, "cobra_faca_separada", true)}
                  onChange={(c) => setParam("cobra_faca_separada", c)}
                />
              </div>
            </div>
          </>
        )}

        {finish.categoria === "ilhos" && (
          <>
            <FieldGroupLabel label={t("Regra Automática de Ilhós")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericField
                label={t("Espaçamento Padrão (cm)")}
                value={getNum(params, "espacamento_cm", 25)}
                min={5}
                onValueChange={(v) => setParam("espacamento_cm", v)}
              />
              <TextField
                label={t("Bitola / Material")}
                value={getStr(params, "material_ilhos", "Nº 0 Latão Niquelado")}
                onChange={(v) => setParam("material_ilhos", v)}
              />
            </div>
          </>
        )}

        {finish.categoria === "acabamento_lona" && (
          <>
            <FieldGroupLabel label={t("Regra de Bainha / Solda Eletrônica")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericField
                label={t("Largura Bainha / Reforço (cm)")}
                value={getNum(params, "largura_bainha_cm", 3)}
                min={0}
                step={0.5}
                onValueChange={(v) => setParam("largura_bainha_cm", v)}
              />
              <CheckboxField
                label={t("Inclui Corda / Bastão Interno")}
                checked={getBool(params, "inclui_corda", false)}
                onChange={(c) => setParam("inclui_corda", c)}
              />
            </div>
          </>
        )}

        {finish.categoria === "fachada_letra" && (
          <>
            <FieldGroupLabel label={t("Composição de Letras-Caixa & LED")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Altura Lateral Padrão (cm)")}
                value={getNum(params, "altura_lateral_cm", 5)}
                min={1}
                onValueChange={(v) => setParam("altura_lateral_cm", v)}
              />
              <NumericField
                label={t("LEDs por Metro Linear")}
                value={getNum(params, "leds_por_metro", 12)}
                min={0}
                onValueChange={(v) => setParam("leds_por_metro", v)}
              />
              <CurrencyField
                label={t("Custo Fonte Chaveada")}
                value={getNum(params, "custo_fonte_padrao", 95)}
                onValueChange={(v) => setParam("custo_fonte_padrao", v)}
              />
            </div>
          </>
        )}

        {finish.categoria === "instalacao_cv" && (
          <>
            <FieldGroupLabel label={t("Parâmetros de Instalação em Campo")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericField
                label={t("Equipe Mínima (Pessoas)")}
                value={getNum(params, "equipe_pessoas", 2)}
                integer
                min={1}
                onValueChange={(v) => setParam("equipe_pessoas", v)}
              />
              <CurrencyField
                label={t("Taxa Deslocamento / Km")}
                value={getNum(params, "deslocamento_km", 3.2)}
                step={0.1}
                onValueChange={(v) => setParam("deslocamento_km", v)}
              />
              <CurrencyField
                label={t("Adicional Andaime / Munck")}
                value={getNum(params, "adicional_andaime", 250)}
                step={10}
                onValueChange={(v) => setParam("adicional_andaime", v)}
              />
            </div>
          </>
        )}
      </SectionCard>

      <FichaActions
        isNew={finish.isNew}
        saving={saving}
        onSave={onSave}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    </div>
  );
}
