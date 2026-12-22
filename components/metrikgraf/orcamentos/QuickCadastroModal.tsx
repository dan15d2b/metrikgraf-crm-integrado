"use client";

import React, { useEffect, useState } from "react";
import { Layers, Printer, Scissors, X } from "lucide-react";
import { toast } from "sonner";
import { FichaAcabamento } from "@/components/metrikgraf/cadastros/FichaAcabamento";
import { FichaMaquina } from "@/components/metrikgraf/cadastros/FichaMaquina";
import { FichaSubstrato } from "@/components/metrikgraf/cadastros/FichaSubstrato";
import {
  createFinishDefaults,
  createMachineDefaultsForFamily,
  createSubstrateDefaultsForFamily,
  type FinishRecord,
  type MachineRecord,
  type SubstrateRecord,
} from "@/components/metrikgraf/cadastros/types";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import type { CatalogoCalculo } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  FinishSchema,
  MachineSchema,
  SubstrateSchema,
} from "@/lib/metrikgraf/validators/cadastros";

export type QuickCadastroKind = "substrato" | "acabamento" | "maquina";

interface QuickCadastroModalProps {
  open: boolean;
  kind: QuickCadastroKind;
  initialName?: string;
  catalog: CatalogoCalculo;
  onClose: () => void;
  onCreatedSubstrato?: (saved: SubstrateRecord) => void;
  onCreatedAcabamento?: (saved: FinishRecord) => void;
  onCreatedMaquina?: (saved: MachineRecord) => void;
}

const TITLES: Record<QuickCadastroKind, { title: string; subtitle: string }> = {
  substrato: {
    title: "Novo Substrato / Material",
    subtitle: "Cadastre o papel, lona, adesivo ou chapa e use imediatamente neste orçamento.",
  },
  acabamento: {
    title: "Novo Acabamento / Processo",
    subtitle: "Cadastre o acabamento (corte, dobra, laminação, serralheria...) e inclua no item atual.",
  },
  maquina: {
    title: "Nova Máquina / Equipamento",
    subtitle: "Cadastre a impressora, plotter ou equipamento e selecione imediatamente no plano atual.",
  },
};

export function QuickCadastroModal({
  open,
  kind,
  initialName = "",
  catalog,
  onClose,
  onCreatedSubstrato,
  onCreatedAcabamento,
  onCreatedMaquina,
}: QuickCadastroModalProps) {
  const t = useT();
  const [saving, setSaving] = useState(false);

  const [draftSubstrate, setDraftSubstrate] = useState<SubstrateRecord>(() => {
    const base = createSubstrateDefaultsForFamily("papeis");
    return {
      ...base,
      id: `new-sub-${Date.now()}`,
      nome: initialName.trim() || base.nome,
      isNew: true,
    };
  });

  const [draftFinish, setDraftFinish] = useState<FinishRecord>(() => {
    const base = createFinishDefaults("corte_dobra_vinco");
    return {
      ...base,
      id: `new-acab-${Date.now()}`,
      nome: initialName.trim() || base.nome,
      isNew: true,
    };
  });

  const [draftMachine, setDraftMachine] = useState<MachineRecord>(() => {
    const base = createMachineDefaultsForFamily("digital_folha");
    return {
      ...base,
      id: `new-maq-${Date.now()}`,
      nome: initialName.trim() || base.nome,
      isNew: true,
    };
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const meta = TITLES[kind];

  const handleSaveSubstrate = async () => {
    const parsed = SubstrateSchema.safeParse(draftSubstrate);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos do substrato."));
      return;
    }
    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: SubstrateRecord }>(
        "/api/v1/mg/cadastros",
        {
          action: "save_substrato",
          payload: parsed.data,
        },
      );
      toast.success(t("Substrato cadastrado e aplicado ao orçamento!"));
      onCreatedSubstrato?.(saved);
      onClose();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao cadastrar substrato.")));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFinish = async () => {
    const parsed = FinishSchema.safeParse(draftFinish);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos do acabamento."));
      return;
    }
    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: FinishRecord }>(
        "/api/v1/mg/cadastros",
        {
          action: "save_acabamento",
          payload: parsed.data,
        },
      );
      toast.success(t("Acabamento cadastrado e incluído no orçamento!"));
      onCreatedAcabamento?.(saved);
      onClose();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao cadastrar acabamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMachine = async () => {
    const parsed = MachineSchema.safeParse(draftMachine);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos da máquina."));
      return;
    }
    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: MachineRecord }>(
        "/api/v1/mg/cadastros",
        {
          action: "save_maquina",
          payload: parsed.data,
        },
      );
      toast.success(t("Máquina cadastrada e selecionada no plano!"));
      onCreatedMaquina?.(saved);
      onClose();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao cadastrar máquina.")));
    } finally {
      setSaving(false);
    }
  };

  const noop = () => {};

  return (
    <div
      className="crm-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="crm-modal-panel flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--crm-surface, #ffffff)",
          borderColor: "var(--crm-border-strong, #cbd5e1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{
            borderColor: "var(--crm-border, #e2e8f0)",
            backgroundColor: "var(--crm-surface-muted, #f8fafc)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--crm-accent, #0f172a)",
                color: "var(--crm-accent-fg, #ffffff)",
              }}
            >
              {kind === "substrato" ? (
                <Layers className="h-4 w-4" />
              ) : kind === "acabamento" ? (
                <Scissors className="h-4 w-4" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: "var(--crm-text, #0f172a)" }}>
                {t(meta.title)}
              </h3>
              <p className="text-[11.5px]" style={{ color: "var(--crm-text-muted, #475569)" }}>
                {t(meta.subtitle)}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={t("Fechar")}
            className="rounded-lg border p-1.5 transition hover:bg-surface-elevated"
            style={{ borderColor: "var(--crm-border, #cbd5e1)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body (reuses production Ficha forms) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {kind === "substrato" && (
            <FichaSubstrato
              substrate={draftSubstrate}
              presets={[]}
              saving={saving}
              onChange={setDraftSubstrate}
              onSave={() => void handleSaveSubstrate()}
              onDuplicate={noop}
              onDelete={noop}
              onImportPreset={noop}
              onOpenPresetModal={noop}
            />
          )}
          {kind === "acabamento" && (
            <FichaAcabamento
              finish={draftFinish}
              presets={[]}
              machines={catalog.machines}
              formulas={[]}
              saving={saving}
              onChange={setDraftFinish}
              onSave={() => void handleSaveFinish()}
              onDuplicate={noop}
              onDelete={noop}
              onImportPreset={noop}
              onOpenPresetModal={noop}
            />
          )}
          {kind === "maquina" && (
            <FichaMaquina
              machine={draftMachine}
              presets={[]}
              centrosRkw={[]}
              saving={saving}
              onChange={setDraftMachine}
              onSave={() => void handleSaveMachine()}
              onDuplicate={noop}
              onDelete={noop}
              onImportPreset={noop}
              onOpenPresetModal={noop}
            />
          )}
        </div>
      </div>
    </div>
  );
}
