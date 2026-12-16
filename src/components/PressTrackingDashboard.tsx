import { useState } from "react";
import {
  PRESS_CIRCLES,
  PRESS_COVERAGE_TYPES,
  PRESS_EMAILING_STATUSES,
  PRESS_PRIORITIES,
  type PressCampaign,
  type PressContact,
  type PressContactTracking,
  type PressCoverageType,
  type PressEmailingStatus,
  type PressPriority,
} from "../api";
import { IconDownload, IconMail } from "./Icons";

interface PressTrackingDashboardProps {
  campaign: PressCampaign;
  contacts: PressContact[];
  onUpdateTracking: (contactId: string, patch: Partial<PressContactTracking>) => Promise<void>;
  onSendSelectedToEmailing: (contactIds: string[], stage: "first" | "followup1" | "followup2") => void;
}

const DEFAULT_TR: PressContactTracking = {
  priority: "P2 - Moyenne",
  status: "Non contacté",
  dateFirstSent: "",
  dateFollowup1: "",
  dateFollowup2: "",
  coverageType: "En attente",
  notes: "",
};

function daysSince(isoDate: string): number | null {
  if (!isoDate) return null;
  const t = new Date(`${isoDate}T00:00:00Z`).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}

export default function PressTrackingDashboard({
  campaign,
  contacts,
  onUpdateTracking,
  onSendSelectedToEmailing,
}: PressTrackingDashboardProps) {
  const [circleFilter, setCircleFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [coverageFilter, setCoverageFilter] = useState("ALL");
  const [onlyFollowupDue, setOnlyFollowupDue] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showFunnel, setShowFunnel] = useState(true);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const trackingMap = campaign.contactTracking || {};
  const getTr = (id: string): PressContactTracking => ({
    ...DEFAULT_TR,
    ...(trackingMap[id] || {}),
  });

  // Calcul KPI calqué 100 % sur Calculs_RP & Dashboard_RP de SUIVI_RELATION_PRESSE.xlsx
  const totalMedias = contacts.length;
  let emailsSent = 0;
  let followupsDone = 0;
  let inDiscussion = 0;
  let confirmed = 0;
  let followupDueCount = 0;
  const coverageCounts: Record<string, number> = {};

  for (const c of contacts) {
    const tr = getTr(c.id);
    if (tr.status !== "Non contacté") emailsSent++;
    if (tr.status === "Relance 1 Effectuée" || tr.status === "Relance 2 Effectuée") followupsDone++;
    if (tr.status === "En Discussion") inDiscussion++;
    if (tr.status === "Retombée Confirmée") {
      confirmed++;
      coverageCounts[tr.coverageType] = (coverageCounts[tr.coverageType] || 0) + 1;
    }
    // Relance due : 1er mail ou R1 envoyé depuis >= 7 jours sans réponse
    if (tr.status === "1er Mail Envoyé" || tr.status === "Relance 1 Effectuée") {
      const refDate = tr.status === "Relance 1 Effectuée" ? tr.dateFollowup1 || tr.dateFirstSent : tr.dateFirstSent;
      const d = daysSince(refDate);
      if (d !== null && d >= 7) followupDueCount++;
    }
  }

  const coverageRate = totalMedias ? Math.round((emailsSent / totalMedias) * 1000) / 10 : 0;
  const responseRate = emailsSent ? Math.round(((inDiscussion + confirmed) / emailsSent) * 1000) / 10 : 0;
  const conversionRate = emailsSent ? Math.round((confirmed / emailsSent) * 1000) / 10 : 0;

  const filtered = contacts.filter((c) => {
    const tr = getTr(c.id);
    if (circleFilter !== "ALL" && c.circle !== circleFilter) return false;
    if (priorityFilter !== "ALL" && tr.priority !== priorityFilter) return false;
    if (statusFilter !== "ALL" && tr.status !== statusFilter) return false;
    if (coverageFilter !== "ALL" && tr.coverageType !== coverageFilter) return false;
    if (onlyFollowupDue) {
      if (tr.status !== "1er Mail Envoyé" && tr.status !== "Relance 1 Effectuée") return false;
      const refDate = tr.status === "Relance 1 Effectuée" ? tr.dateFollowup1 || tr.dateFirstSent : tr.dateFirstSent;
      const d = daysSince(refDate);
      if (d === null || d < 7) return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [c.media, c.name, c.email, c.category, c.city, c.address, tr.notes].some((v) =>
      String(v || "").toLowerCase().includes(q)
    );
  });

  function toggleId(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const statusBadgeClass = (st: PressEmailingStatus) => {
    if (st === "Retombée Confirmée") return "border-alf-success/50 bg-alf-success/15 text-alf-success";
    if (st === "En Discussion") return "border-alf-accent/50 bg-alf-accent/15 text-alf-accent";
    if (st === "Refus / Sans suite") return "border-alf-danger/40 bg-alf-danger/10 text-alf-danger";
    if (st === "Relance 1 Effectuée" || st === "Relance 2 Effectuée") return "border-amber-500/40 bg-amber-500/10 text-amber-400";
    if (st === "1er Mail Envoyé") return "border-sky-500/40 bg-sky-500/10 text-sky-400";
    return "border-alf-border bg-alf-panel text-alf-muted";
  };

  return (
    <div className="space-y-4 text-xs">
      {/* 5 KPI Dashboard_RP */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-alf-muted">Total Médias</div>
          <div className="text-xl font-extrabold text-alf-text mt-0.5">{totalMedias}</div>
          <div className="text-[10px] text-alf-muted">Base qualifiée</div>
        </div>
        <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-alf-muted">E-mails Envoyés</div>
          <div className="text-xl font-extrabold text-sky-400 mt-0.5">{emailsSent}</div>
          <div className="text-[10px] text-alf-muted">Taux couverture : {coverageRate} %</div>
        </div>
        <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-alf-muted">Relances R1 & R2</div>
          <div className="text-xl font-extrabold text-amber-400 mt-0.5">{followupsDone}</div>
          <div className="text-[10px] text-alf-muted">
            {followupDueCount > 0 ? `${followupDueCount} relance(s) J+7 due(s)` : "À jour"}
          </div>
        </div>
        <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-alf-muted">Retombées Confirmées</div>
          <div className="text-xl font-extrabold text-alf-success mt-0.5">{confirmed}</div>
          <div className="text-[10px] text-alf-muted">Taux succès : {conversionRate} %</div>
        </div>
        <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-alf-muted">Taux de Réponse</div>
          <div className="text-xl font-extrabold text-alf-accent mt-0.5">{responseRate} %</div>
          <div className="text-[10px] text-alf-muted">{inDiscussion + confirmed} intérêt / confirmé(s)</div>
        </div>
      </div>

      {/* Entonnoir & Types de retombées (repliable) */}
      <div className="rounded-xl border border-alf-border bg-alf-bg/50 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowFunnel((v) => !v)}
            className="font-semibold text-alf-text hover:text-alf-accent"
          >
            {showFunnel ? "▾" : "▸"} Entonnoir de campagne RP & Formats de retombées
          </button>
          <a
            href={`http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(campaign.id)}/tracking-csv`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent text-[11px]"
          >
            <IconDownload size={12} />Exporter CSV Suivi (16 col.)
          </a>
        </div>

        {showFunnel && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              {[
                { label: "Base Totale Contacts", val: totalMedias, max: Math.max(1, totalMedias), color: "bg-slate-500" },
                { label: "E-mails Envoyés", val: emailsSent, max: Math.max(1, totalMedias), color: "bg-sky-500" },
                { label: "Relances R1 & R2", val: followupsDone, max: Math.max(1, totalMedias), color: "bg-amber-500" },
                { label: "En Discussion / Réponses", val: inDiscussion + confirmed, max: Math.max(1, totalMedias), color: "bg-indigo-500" },
                { label: "Retombées Confirmées", val: confirmed, max: Math.max(1, totalMedias), color: "bg-emerald-500" },
              ].map((step) => {
                const pct = Math.round((step.val / step.max) * 100);
                return (
                  <div key={step.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-alf-muted">{step.label}</span>
                      <span className="font-semibold text-alf-text">{step.val} ({pct} %)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-alf-surface overflow-hidden">
                      <div className={`h-full rounded-full ${step.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-alf-muted">Types de retombées confirmées</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(["Chronique d'album", "Interview", "Passage Radio", "Live Report", "Partage Réseaux"] as const).map((fmt) => (
                  <div key={fmt} className="px-2.5 py-1.5 rounded-lg border border-alf-border bg-alf-panel flex items-center justify-between">
                    <span className="text-alf-muted truncate">{fmt}</span>
                    <span className="font-bold text-alf-text">{coverageCounts[fmt] || 0}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Barre de filtres & actions de lot vers Emailing */}
      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select value={circleFilter} onChange={(e) => setCircleFilter(e.target.value)} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px] max-w-[200px]">
            <option value="ALL">Toutes catégories (21)</option>
            {PRESS_CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]">
            <option value="ALL">Toutes priorités</option>
            {PRESS_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]">
            <option value="ALL">Tous statuts</option>
            {PRESS_EMAILING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={coverageFilter} onChange={(e) => setCoverageFilter(e.target.value)} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]">
            <option value="ALL">Toutes retombées</option>
            {PRESS_COVERAGE_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setOnlyFollowupDue((v) => !v)}
            className={`px-2.5 py-1.5 rounded border text-[11px] font-medium transition-colors ${
              onlyFollowupDue
                ? "border-amber-500 bg-amber-500/20 text-amber-300"
                : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
            }`}
          >
            Relances J+7 ({followupDueCount})
          </button>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher média, contact, ville, note..."
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-alf-border/60">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-alf-muted">
            <span><strong className="text-alf-text">{filtered.length}</strong> média(s) affiché(s)</span>
            <button
              type="button"
              onClick={() => setSelectedIds(filtered.slice(0, 50).map((c) => c.id))}
              className="px-2 py-0.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
            >
              Sélectionner filtrés (max 50)
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-0.5 rounded border border-alf-border text-alf-muted hover:text-alf-text"
              >
                Vider ({selectedIds.length})
              </button>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSendSelectedToEmailing(selectedIds, "first")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-alf-cta text-white font-semibold hover:opacity-90 text-[11px]"
              >
                <IconMail size={12} />1er Envoi ({selectedIds.length}) →
              </button>
              <button
                type="button"
                onClick={() => onSendSelectedToEmailing(selectedIds, "followup1")}
                className="px-2.5 py-1 rounded border border-amber-500/50 bg-amber-500/15 text-amber-300 font-medium hover:bg-amber-500/25 text-[11px]"
              >
                Relance 1 ({selectedIds.length}) →
              </button>
              <button
                type="button"
                onClick={() => onSendSelectedToEmailing(selectedIds, "followup2")}
                className="px-2.5 py-1 rounded border border-amber-500/50 bg-amber-500/15 text-amber-300 font-medium hover:bg-amber-500/25 text-[11px]"
              >
                Relance 2 ({selectedIds.length}) →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tableau opérationnel 16 colonnes (édition directe en ligne) */}
      <div className="rounded-xl border border-alf-border bg-alf-bg/60 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px] min-w-[1060px]">
          <thead>
            <tr className="bg-alf-panel border-b border-alf-border text-[10px] uppercase tracking-wider text-alf-muted">
              <th className="p-2 w-8"></th>
              <th className="p-2">Média & Catégorie</th>
              <th className="p-2">Contact / Ville</th>
              <th className="p-2 w-28">Priorité</th>
              <th className="p-2 w-40">Statut Emailing</th>
              <th className="p-2 w-28">1er Envoi</th>
              <th className="p-2 w-28">Relance 1</th>
              <th className="p-2 w-28">Relance 2</th>
              <th className="p-2 w-36">Type Retombée</th>
              <th className="p-2">Notes / Liens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-alf-border/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-6 text-center text-alf-muted">
                  Aucun média pour ces filtres. Importe ton fichier presse CSV depuis l'onglet Fichier Presse.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const tr = getTr(c.id);
                const checked = selectedIds.includes(c.id);
                return (
                  <tr key={c.id} className={checked ? "bg-alf-accent/10" : "hover:bg-alf-surface/30"}>
                    <td className="p-2">
                      <input type="checkbox" checked={checked} onChange={() => toggleId(c.id)} />
                    </td>
                    <td className="p-2">
                      <div className="font-semibold text-alf-text">{c.media}</div>
                      <div className="text-[10px] text-alf-muted truncate max-w-[200px]">{c.category || c.circle}</div>
                    </td>
                    <td className="p-2">
                      <div className="text-alf-text truncate max-w-[170px]">{c.name || "—"}</div>
                      <div className="text-[10px] text-alf-muted truncate max-w-[170px]">
                        {c.city || c.address || c.email || "—"}
                      </div>
                    </td>
                    <td className="p-2">
                      <select
                        value={tr.priority}
                        onChange={(e) => void onUpdateTracking(c.id, { priority: e.target.value as PressPriority })}
                        className={`w-full px-1.5 py-1 rounded border text-[11px] bg-alf-panel ${
                          tr.priority === "P1 - Haute"
                            ? "border-alf-cta/60 text-alf-cta font-semibold"
                            : tr.priority === "P3 - Basse"
                              ? "border-alf-border text-alf-muted"
                              : "border-alf-border text-alf-text"
                        }`}
                      >
                        {PRESS_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                    <td className="p-2">
                      <select
                        value={tr.status}
                        onChange={(e) => {
                          const nextSt = e.target.value as PressEmailingStatus;
                          const today = new Date().toISOString().slice(0, 10);
                          const patch: Partial<PressContactTracking> = { status: nextSt };
                          if (nextSt === "1er Mail Envoyé" && !tr.dateFirstSent) patch.dateFirstSent = today;
                          if (nextSt === "Relance 1 Effectuée" && !tr.dateFollowup1) patch.dateFollowup1 = today;
                          if (nextSt === "Relance 2 Effectuée" && !tr.dateFollowup2) patch.dateFollowup2 = today;
                          void onUpdateTracking(c.id, patch);
                        }}
                        className={`w-full px-1.5 py-1 rounded border text-[11px] font-medium ${statusBadgeClass(tr.status)}`}
                      >
                        {PRESS_EMAILING_STATUSES.map((s) => <option key={s} value={s} className="bg-alf-panel text-alf-text">{s}</option>)}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="date"
                        value={tr.dateFirstSent}
                        onChange={(e) => void onUpdateTracking(c.id, { dateFirstSent: e.target.value })}
                        className="w-full px-1 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[10px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="date"
                        value={tr.dateFollowup1}
                        onChange={(e) => void onUpdateTracking(c.id, { dateFollowup1: e.target.value })}
                        className="w-full px-1 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[10px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="date"
                        value={tr.dateFollowup2}
                        onChange={(e) => void onUpdateTracking(c.id, { dateFollowup2: e.target.value })}
                        className="w-full px-1 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[10px]"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={tr.coverageType}
                        onChange={(e) => void onUpdateTracking(c.id, { coverageType: e.target.value as PressCoverageType })}
                        className="w-full px-1.5 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                      >
                        {PRESS_COVERAGE_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
                      </select>
                    </td>
                    <td className="p-2">
                      {editingNoteId === c.id ? (
                        <div className="flex gap-1">
                          <input
                            autoFocus
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                void onUpdateTracking(c.id, { notes: noteDraft });
                                setEditingNoteId(null);
                              }
                            }}
                            className="flex-1 px-1.5 py-0.5 rounded bg-alf-panel border border-alf-accent text-alf-text"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              void onUpdateTracking(c.id, { notes: noteDraft });
                              setEditingNoteId(null);
                            }}
                            className="px-1.5 py-0.5 rounded bg-alf-cta text-white"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(c.id);
                            setNoteDraft(tr.notes || "");
                          }}
                          className="text-left text-alf-muted hover:text-alf-text truncate max-w-[180px] block"
                          title={tr.notes || "Cliquer pour ajouter une note ou un lien"}
                        >
                          {tr.notes || "+ Note / lien"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
