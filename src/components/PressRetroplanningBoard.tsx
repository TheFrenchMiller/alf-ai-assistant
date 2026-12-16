import { useEffect, useState } from "react";
import {
  openExternalUrl,
  type PressCampaign,
  type RetroplanningBoard,
  type RetroplanningPhase,
} from "../api";
import { IconEdit, IconFileText, IconPlus } from "./Icons";

interface PressRetroplanningBoardProps {
  campaign: PressCampaign;
  onSaveBoard: (board: RetroplanningBoard) => Promise<void>;
  onNotify: (title: string, msg: string, kind: "success" | "warning" | "info") => void;
}

const PHASE_COLORS = [
  { label: "Bleu Pétrole", hex: "#0284c7" },
  { label: "Violet Indigo", hex: "#6366f1" },
  { label: "Corail / Rose", hex: "#e11d48" },
  { label: "Ambre / Or", hex: "#d97706" },
  { label: "Cyan", hex: "#06b6d4" },
  { label: "Émeraude", hex: "#10b981" },
  { label: "Orange", hex: "#ea580c" },
];

export default function PressRetroplanningBoard({
  campaign,
  onSaveBoard,
  onNotify,
}: PressRetroplanningBoardProps) {
  const [board, setBoard] = useState<RetroplanningBoard>(campaign.retroBoard);
  const [editMode, setEditMode] = useState<boolean>(true);
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setBoard(campaign.retroBoard);
    setDirty(false);
    setEditingPhaseId(null);
  }, [campaign.id, campaign.updatedAt]);

  function updateBoard(patch: Partial<RetroplanningBoard>) {
    setBoard((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  }

  function updatePhase(phaseId: string, patch: Partial<RetroplanningPhase>) {
    setBoard((prev) => ({
      ...prev,
      phases: prev.phases.map((ph) => (ph.id === phaseId ? { ...ph, ...patch } : ph)),
    }));
    setDirty(true);
  }

  function addPhase() {
    const colCount = Math.max(1, board.columns.length);
    const nextIdx = Math.min(colCount - 1, board.phases.length);
    const color = PHASE_COLORS[board.phases.length % PHASE_COLORS.length].hex;
    const created: RetroplanningPhase = {
      id: `ph-${Date.now().toString(36)}`,
      title: `PHASE ${board.phases.length + 1} : NOUVELLE ÉTAPE`,
      color,
      actions: ["Action clé n°1", "Action clé n°2"],
      startCol: nextIdx,
      endCol: nextIdx,
      milestoneLabel: "Jalon clé",
      milestoneCol: nextIdx,
    };
    setBoard((prev) => ({ ...prev, phases: [...prev.phases, created] }));
    setEditingPhaseId(created.id);
    setDirty(true);
  }

  function removePhase(phaseId: string) {
    setBoard((prev) => ({ ...prev, phases: prev.phases.filter((p) => p.id !== phaseId) }));
    if (editingPhaseId === phaseId) setEditingPhaseId(null);
    setDirty(true);
  }

  function movePhase(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= board.phases.length) return;
    const copy = [...board.phases];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setBoard((prev) => ({ ...prev, phases: copy }));
    setDirty(true);
  }

  function addColumn() {
    const nextCols = [...board.columns, `ÉTAPE ${board.columns.length + 1}`];
    updateBoard({ columns: nextCols });
  }

  function renameColumn(idx: number, label: string) {
    const nextCols = board.columns.map((c, i) => (i === idx ? label : c));
    updateBoard({ columns: nextCols });
  }

  function removeColumn(idx: number) {
    if (board.columns.length <= 2) {
      onNotify("Minimum 2 colonnes", "Un rétroplanning doit garder au moins 2 colonnes temporelles.", "info");
      return;
    }
    const nextCols = board.columns.filter((_, i) => i !== idx);
    const maxIdx = nextCols.length - 1;
    const nextPhases = board.phases.map((ph) => {
      const s = Math.min(ph.startCol, maxIdx);
      const e = Math.max(s, Math.min(ph.endCol, maxIdx));
      const m = Math.min(ph.milestoneCol, maxIdx);
      return { ...ph, startCol: s, endCol: e, milestoneCol: m };
    });
    updateBoard({ columns: nextCols, phases: nextPhases });
  }

  function handleLogoUpload(field: "agencyLogoUrl" | "clientLogoUrl", e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1_500_000) {
      onNotify("Image trop lourde", "Choisis un logo sous 1,5 Mo (PNG / JPG / SVG).", "warning");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateBoard({ [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveBoard(board);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  const colCount = Math.max(1, board.columns.length);

  return (
    <div className="space-y-4 text-xs">
      {/* Barre d'outils du builder */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-alf-border bg-alf-bg/70">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium border transition-colors ${
              editMode
                ? "border-alf-accent bg-alf-accent/15 text-alf-accent"
                : "border-alf-border bg-alf-surface text-alf-text"
            }`}
          >
            <IconEdit size={13} />
            {editMode ? "Mode Édition actif" : "Passer en Mode Édition"}
          </button>
          <button
            type="button"
            onClick={addPhase}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
          >
            <IconPlus size={12} />Ajouter une phase
          </button>
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
          >
            <IconPlus size={12} />Ajouter une colonne
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              if (dirty) await handleSave();
              openExternalUrl(`http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(campaign.id)}/retro-html`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
          >
            <IconFileText size={13} />Exporter PDF / HTML Paysage
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className={`px-3.5 py-1.5 rounded font-semibold text-white transition-opacity ${
              dirty ? "bg-alf-cta hover:opacity-90" : "bg-alf-accent hover:opacity-90"
            }`}
          >
            {saving ? "Sauvegarde..." : dirty ? "Enregistrer les modifications *" : "Enregistré ✓"}
          </button>
        </div>
      </div>

      {/* Panneau de configuration globale (en-tête, logos, colonnes, légende) */}
      {editMode && (
        <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <label className="space-y-1 text-alf-muted">
              Titre principal du rétroplanning
              <input
                value={board.title}
                onChange={(e) => updateBoard({ title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text font-semibold"
              />
            </label>
            <label className="space-y-1 text-alf-muted">
              Sous-titre
              <input
                value={board.subtitle}
                onChange={(e) => updateBoard({ subtitle: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <label className="space-y-1 text-alf-muted">
              Format
              <input value={board.formatLabel} onChange={(e) => updateBoard({ formatLabel: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
            </label>
            <label className="space-y-1 text-alf-muted">
              Durée
              <input value={board.durationLabel} onChange={(e) => updateBoard({ durationLabel: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
            </label>
            <label className="space-y-1 text-alf-muted">
              Client / Artiste
              <input value={board.clientLabel} onChange={(e) => updateBoard({ clientLabel: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
            </label>
            <label className="space-y-1 text-alf-muted">
              Responsable
              <input value={board.ownerLabel} onChange={(e) => updateBoard({ ownerLabel: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="flex items-center gap-2">
              <input
                value={board.agencyLogoUrl.startsWith("data:") ? "(Logo agence importé)" : board.agencyLogoUrl}
                onChange={(e) => updateBoard({ agencyLogoUrl: e.target.value })}
                placeholder="Logo agence (URL ou importer image)"
                className="flex-1 px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <label className="px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent cursor-pointer shrink-0">
                Importer logo
                <input type="file" accept="image/*" onChange={(e) => handleLogoUpload("agencyLogoUrl", e)} className="hidden" />
              </label>
              {board.agencyLogoUrl && (
                <button type="button" onClick={() => updateBoard({ agencyLogoUrl: "" })} className="px-2 py-1.5 rounded border border-alf-danger/40 text-alf-danger">
                  ✕
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={board.clientLogoUrl.startsWith("data:") ? "(Logo client importé)" : board.clientLogoUrl}
                onChange={(e) => updateBoard({ clientLogoUrl: e.target.value })}
                placeholder="Logo client / artiste (URL ou importer image)"
                className="flex-1 px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <label className="px-2.5 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20 cursor-pointer shrink-0">
                Logo client
                <input type="file" accept="image/*" onChange={(e) => handleLogoUpload("clientLogoUrl", e)} className="hidden" />
              </label>
              {board.clientLogoUrl && (
                <button type="button" onClick={() => updateBoard({ clientLogoUrl: "" })} className="px-2 py-1.5 rounded border border-alf-danger/40 text-alf-danger">
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Édition rapide des colonnes temporelles */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-alf-muted">Colonnes temporelles ({board.columns.length}) :</div>
            <div className="flex flex-wrap gap-1.5">
              {board.columns.map((col, idx) => (
                <div key={idx} className="inline-flex items-center gap-1 bg-alf-panel border border-alf-border rounded px-1.5 py-1">
                  <input
                    value={col}
                    onChange={(e) => renameColumn(idx, e.target.value)}
                    className="w-28 bg-transparent text-alf-text text-[11px] font-semibold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeColumn(idx)}
                    title="Supprimer cette colonne"
                    className="text-alf-muted hover:text-alf-danger text-[11px]"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CANEVAS VISUEL DU RÉTROPLANNING GANTT (STYLE AGENCE SOMBRE) */}
      <div className="rounded-2xl border border-slate-700/80 bg-[#0a1222] text-slate-100 p-5 space-y-4 overflow-x-auto shadow-xl">
        {/* En-tête 3 colonnes */}
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_210px] items-center gap-3">
          <div>
            {board.agencyLogoUrl ? (
              <img src={board.agencyLogoUrl} alt={board.agencyName} className="max-h-12 object-contain" />
            ) : (
              <div>
                <div className="text-base font-extrabold tracking-wider text-white">{board.agencyName}</div>
                <div className="text-[11px] text-slate-400">{board.agencySub}</div>
              </div>
            )}
          </div>
          <div className="text-center">
            <h2 className="text-base md:text-lg font-extrabold tracking-wide text-white">{board.title}</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">{board.subtitle}</p>
          </div>
          <div className="flex justify-end">
            {board.clientLogoUrl ? (
              <img src={board.clientLogoUrl} alt="Logo client" className="max-h-12 object-contain" />
            ) : (
              <div className="border border-dashed border-slate-600 rounded-lg px-3 py-2 text-center bg-slate-900/60">
                <div className="text-[10px] font-bold text-slate-300">[ LOGO CLIENT / ARTISTE ]</div>
                <div className="text-[10px] text-slate-500">Importer via « Logo client »</div>
              </div>
            )}
          </div>
        </div>

        {/* Bandeau méta */}
        <div className="rounded-full border border-slate-700/80 bg-slate-900/80 px-4 py-1.5 text-center text-[11px] text-slate-300">
          <strong className="text-white">Format :</strong> {board.formatLabel} ·{" "}
          <strong className="text-white">Durée :</strong> {board.durationLabel} ·{" "}
          <strong className="text-white">Client :</strong> {board.clientLabel} ·{" "}
          <strong className="text-white">Responsable :</strong> {board.ownerLabel}
        </div>

        {/* Grille Gantt */}
        <div className="min-w-[820px] space-y-2.5">
          {/* En-têtes colonnes */}
          <div className="grid grid-cols-[310px_1fr]">
            <div />
            <div
              className="grid bg-slate-800/80 border border-slate-700 rounded-t-lg overflow-hidden"
              style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
            >
              {board.columns.map((c, idx) => (
                <div key={idx} className="px-2 py-2 text-center text-[11px] font-bold text-slate-200 border-r border-slate-700 last:border-r-0 truncate">
                  {c}
                </div>
              ))}
            </div>
          </div>

          {/* Lignes de phases */}
          {board.phases.map((ph, idx) => {
            const safeStart = Math.max(0, Math.min(colCount - 1, ph.startCol));
            const safeEnd = Math.max(safeStart, Math.min(colCount - 1, ph.endCol));
            const safeMile = Math.max(0, Math.min(colCount - 1, ph.milestoneCol));
            const leftPct = (safeStart / colCount) * 100;
            const widthPct = ((safeEnd - safeStart + 1) / colCount) * 100;
            const mileLeftPct = ((safeMile + 0.5) / colCount) * 100;
            const isEditing = editMode && editingPhaseId === ph.id;

            return (
              <div key={ph.id} className="rounded-lg border border-slate-700/80 bg-slate-900/70 overflow-hidden">
                <div className="grid grid-cols-[310px_1fr]">
                  {/* Colonne info phase */}
                  <div className="border-r border-slate-700/80">
                    <div
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: ph.color }}
                    >
                      <span className="truncate">{ph.title}</span>
                      {editMode && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" onClick={() => movePhase(idx, -1)} className="px-1 rounded bg-black/25 hover:bg-black/45" title="Monter">↑</button>
                          <button type="button" onClick={() => movePhase(idx, 1)} className="px-1 rounded bg-black/25 hover:bg-black/45" title="Descendre">↓</button>
                          <button
                            type="button"
                            onClick={() => setEditingPhaseId(isEditing ? null : ph.id)}
                            className="px-1.5 rounded bg-black/30 hover:bg-black/50"
                          >
                            {isEditing ? "OK" : "Éditer"}
                          </button>
                          <button type="button" onClick={() => removePhase(ph.id)} className="px-1 rounded bg-black/25 hover:bg-red-600/80" title="Supprimer">✕</button>
                        </div>
                      )}
                    </div>
                    <div className="px-3 py-2 text-[11px] text-slate-300 leading-snug">
                      {ph.actions.join(" · ")}
                    </div>
                  </div>

                  {/* Colonne timeline Gantt */}
                  <div className="relative min-h-[72px]">
                    <div
                      className="absolute inset-0 grid"
                      style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                    >
                      {board.columns.map((_, cIdx) => (
                        <div key={cIdx} className="border-r border-slate-700/30 last:border-r-0" />
                      ))}
                    </div>

                    {/* Barre horizontale Gantt */}
                    <div
                      className="absolute top-2.5 h-4 rounded-full shadow-md transition-all"
                      style={{
                        left: `calc(${leftPct}% + 5px)`,
                        width: `calc(${widthPct}% - 10px)`,
                        backgroundColor: ph.color,
                      }}
                    />

                    {/* Jalon losange ◆ */}
                    {ph.milestoneLabel && (
                      <div
                        className="absolute bottom-2 -translate-x-1/2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#070d19]/85 text-[11px] font-bold text-white whitespace-nowrap"
                        style={{ left: `${mileLeftPct}%` }}
                      >
                        <span
                          className="inline-block w-2 h-2 rotate-45 border border-white/60"
                          style={{ backgroundColor: ph.color }}
                        />
                        <span>{ph.milestoneLabel}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Éditeur inline de la phase */}
                {isEditing && (
                  <div className="p-3 border-t border-slate-700 bg-slate-950/90 space-y-2.5 text-slate-200">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <label className="md:col-span-2 space-y-1 text-[11px] text-slate-400">
                        Nom de la phase
                        <input
                          value={ph.title}
                          onChange={(e) => updatePhase(ph.id, { title: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <div className="space-y-1 text-[11px] text-slate-400">
                        <span>Couleur</span>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {PHASE_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => updatePhase(ph.id, { color: c.hex })}
                              title={c.label}
                              className={`w-5 h-5 rounded-full border-2 ${ph.color === c.hex ? "border-white scale-110" : "border-transparent"}`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                          <input
                            type="color"
                            value={ph.color}
                            onChange={(e) => updatePhase(ph.id, { color: e.target.value })}
                            className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <label className="space-y-1 text-[11px] text-slate-400">
                        Barre : Colonne début
                        <select
                          value={safeStart}
                          onChange={(e) => {
                            const s = Number(e.target.value);
                            updatePhase(ph.id, { startCol: s, endCol: Math.max(s, ph.endCol) });
                          }}
                          className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                        >
                          {board.columns.map((col, i) => <option key={i} value={i}>{col}</option>)}
                        </select>
                      </label>
                      <label className="space-y-1 text-[11px] text-slate-400">
                        Barre : Colonne fin
                        <select
                          value={safeEnd}
                          onChange={(e) => {
                            const en = Number(e.target.value);
                            updatePhase(ph.id, { endCol: en, startCol: Math.min(ph.startCol, en) });
                          }}
                          className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                        >
                          {board.columns.map((col, i) => <option key={i} value={i}>{col}</option>)}
                        </select>
                      </label>
                      <label className="space-y-1 text-[11px] text-slate-400">
                        Jalon clé ◆ (libellé)
                        <input
                          value={ph.milestoneLabel}
                          onChange={(e) => updatePhase(ph.id, { milestoneLabel: e.target.value })}
                          placeholder="Ex. Validation Kit Presse"
                          className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="space-y-1 text-[11px] text-slate-400">
                        Position jalon ◆
                        <select
                          value={safeMile}
                          onChange={(e) => updatePhase(ph.id, { milestoneCol: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                        >
                          {board.columns.map((col, i) => <option key={i} value={i}>{col}</option>)}
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1 text-[11px] text-slate-400">
                      Actions de la phase (une action par ligne)
                      <textarea
                        rows={4}
                        value={ph.actions.join("\n")}
                        onChange={(e) =>
                          updatePhase(ph.id, {
                            actions: e.target.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Légende & pied de page */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-400 uppercase tracking-wider">Typologie des actions :</span>
            {board.legend.map((leg) => (
              <span key={leg.id} className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: leg.color }} />
                {leg.label}
              </span>
            ))}
          </div>
          <span className="text-slate-500">{board.footerNote}</span>
        </div>
      </div>
    </div>
  );
}
