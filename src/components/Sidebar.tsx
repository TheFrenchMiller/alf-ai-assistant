import { useEffect, useState } from "react";
import type { Domain } from "../types";
import type { ToolDefinition } from "../api";
import {
  DOMAIN_LABELS_I18N,
  DOMAIN_SUMMARIES_I18N,
  MODE_OPTIONS_I18N,
  UI_TEXT,
  type UiLang,
} from "../i18n";
import type { AlfMode } from "../types";

interface SidebarProps {
  tools: ToolDefinition[];
  activeDomain: Domain | "all";
  onDomainChange: (domain: Domain | "all") => void;
  activeMode: AlfMode;
  onModeChange: (mode: AlfMode) => void;
  isDemoMode: boolean;
  onToggleDemo: () => void;
  onOpenReporting: () => void;
  pendingCsvBadge: number;
  onOpenCrm: () => void;
  newSignalsBadge: number;
  onOpenColab: () => void;
  onOpenMemory: () => void;
  onOpenSettings: () => void;
  hardwareBadge: string;
  lang: UiLang;
  onLangChange: (lang: UiLang) => void;
}

const DOMAIN_ICONS: Record<Domain, string> = {
  messagerie: "✉",
  code: "⌨",
  "reseaux-sociaux": "◎",
  wordpress: "✎",
  recherche: "⌕",
  prospection: "🎯",
  dossiers: "📁",
  reporting: "📊",
  "google-workspace": "☁",
  general: "◈",
};

function formatToolLabel(rawName: string): string {
  return rawName
    .replace(/^(wp_|analytics_|gdrive_|gsheets_|gdocs_|instagram_|brave_)/, "")
    .replace(/_/g, " ");
}

export default function Sidebar({
  tools,
  activeDomain,
  onDomainChange,
  activeMode,
  onModeChange,
  isDemoMode,
  onToggleDemo,
  onOpenReporting,
  pendingCsvBadge,
  onOpenCrm,
  newSignalsBadge,
  onOpenColab,
  onOpenMemory,
  onOpenSettings,
  hardwareBadge,
  lang,
  onLangChange,
}: SidebarProps) {
  const t = UI_TEXT[lang];
  const domainLabels = DOMAIN_LABELS_I18N[lang];
  const domainSummaries = DOMAIN_SUMMARIES_I18N[lang];
  const [customPersonas, setCustomPersonas] = useState<Array<{ id: string; label: string; description: string }>>([]);
  const [showNewPersona, setShowNewPersona] = useState(false);
  const [newPersonaLabel, setNewPersonaLabel] = useState("");
  const [newPersonaPrompt, setNewPersonaPrompt] = useState("");

  useEffect(() => {
    fetch("http://127.0.0.1:3001/personas")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.modes)) {
          setCustomPersonas(d.modes.filter((m: { custom?: boolean }) => m.custom));
        }
      })
      .catch(() => {});
  }, []);

  async function handleDeletePersona(id: string) {
    try {
      const res = await fetch(`http://127.0.0.1:3001/personas/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.modes)) {
        setCustomPersonas(data.modes.filter((m: { custom?: boolean }) => m.custom));
        if (activeMode === id) onModeChange("general" as AlfMode);
      }
    } catch {
      // ignore
    }
  }

  async function handleCreatePersona(e: React.FormEvent) {
    e.preventDefault();
    if (!newPersonaLabel.trim() || !newPersonaPrompt.trim()) return;
    try {
      const res = await fetch("http://127.0.0.1:3001/personas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newPersonaLabel.trim(),
          systemPrompt: newPersonaPrompt.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.modes)) {
        setCustomPersonas(data.modes.filter((m: { custom?: boolean }) => m.custom));
        if (data.persona?.id) onModeChange(data.persona.id as AlfMode);
        setNewPersonaLabel("");
        setNewPersonaPrompt("");
        setShowNewPersona(false);
      }
    } catch {
      // ignore
    }
  }

  // Regroupe les outils par domaine
  const domains = new Map<Domain, ToolDefinition[]>();
  for (const tool of tools) {
    const d = tool.domain as Domain;
    const arr = domains.get(d) || [];
    arr.push(tool);
    domains.set(d, arr);
  }

  const domainList = Array.from(domains.entries());
  const selectedTools =
    activeDomain === "all" ? [] : domains.get(activeDomain) || [];

  return (
    <div className="h-full flex flex-col bg-alf-panel border-r border-alf-border">
      {/* 0. Identité Alf 2.1.1 + Badge ASUS AI Ready calé à gauche (colonne fermée jusqu'en haut) */}
      <div className="px-4 py-3.5 border-b border-alf-border space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold tracking-tight text-alf-text leading-none">
            Alf 2.2.0
          </h1>
          {/* Switch rapide FR / EN */}
          <div
            className="inline-flex rounded border border-alf-border bg-alf-bg p-0.5 text-[10px] font-mono"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => onLangChange("fr")}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                lang === "fr"
                  ? "bg-alf-accent text-white font-semibold"
                  : "text-alf-muted hover:text-alf-text"
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => onLangChange("en")}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                lang === "en"
                  ? "bg-alf-accent text-white font-semibold"
                  : "text-alf-muted hover:text-alf-text"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div>
          <span className="inline-block max-w-full truncate text-[10px] px-2 py-0.5 rounded font-mono bg-blue-500/10 text-blue-400 border border-blue-500/30">
            {hardwareBadge}
          </span>
        </div>

        <p className="text-[11px] text-alf-muted leading-snug pt-0.5">
          {isDemoMode ? (
            <>
              {t.subtitleDemoLine1}
              <br />
              {t.subtitleDemoLine2}
            </>
          ) : (
            <>
              {t.subtitleLiveLine1}
              <br />
              {t.subtitleLiveLine2}
            </>
          )}
        </p>
      </div>

      {/* 1. Menu déroulant Domaines + indicateur de contenu */}
      <div className="p-4 border-b border-alf-border space-y-3">
        <div className="flex items-center justify-between">
          <label
            htmlFor="alf-domain-select"
            className="text-[11px] uppercase tracking-widest text-amber-400/90 font-semibold flex items-center gap-1.5"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400" />
            {t.domainsLabel}
          </label>
          <span className="text-[11px] text-alf-muted font-mono">
            {tools.length} {tools.length > 1 ? t.toolPlural : t.toolSingular}
          </span>
        </div>

        <select
          id="alf-domain-select"
          aria-label={t.domainsLabel}
          value={activeDomain}
          onChange={(e) => onDomainChange(e.target.value as Domain | "all")}
          className="w-full px-2.5 py-2 text-xs rounded-md bg-alf-bg border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent cursor-pointer"
        >
          <option value="all">
            ◇ {t.allDomains} ({tools.length})
          </option>
          {domainList.map(([domain, list]) => (
            <option key={domain} value={domain}>
              {DOMAIN_ICONS[domain] || "•"} {domainLabels[domain] || domain} (
              {list.length})
            </option>
          ))}
        </select>

        {/* Indicateur du contenu du domaine sélectionné */}
        {activeDomain === "all" ? (
          <p className="text-[11px] text-alf-muted leading-snug">
            {tools.length > 0 ? t.selectDomainHint : t.standaloneHint}
          </p>
        ) : (
          <div className="rounded-md border border-alf-border/80 bg-alf-bg/60 p-2 space-y-1.5">
            {domainSummaries[activeDomain] && (
              <p className="text-[11px] text-alf-muted leading-snug">
                {domainSummaries[activeDomain]}
              </p>
            )}
            <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
              {selectedTools.map((tItem) => (
                <div
                  key={tItem.name}
                  title={tItem.description || tItem.name}
                  className="px-2 py-1 rounded bg-alf-panel/80 border border-alf-border/50"
                >
                  <div className="text-[11px] font-medium text-alf-text capitalize truncate">
                    {formatToolLabel(tItem.name)}
                  </div>
                  {tItem.description && (
                    <div className="text-[10px] text-alf-muted line-clamp-1">
                      {tItem.description}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Mode / Persona IA en premier, puis les 2 hubs métier */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="space-y-2.5">
          <div className="px-0.5 flex items-center justify-between gap-2">
            <div className="text-[10px] uppercase tracking-widest text-amber-400/90 font-semibold flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400" />
              {lang === "en" ? "AI Persona" : "Mode / Persona IA"}
            </div>
            <button
              type="button"
              onClick={() => setShowNewPersona((v) => !v)}
              className="text-[10px] px-1.5 py-0.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent"
            >
              {showNewPersona ? "×" : "+ Créer"}
            </button>
          </div>
          {showNewPersona && (
            <form onSubmit={handleCreatePersona} className="p-2 rounded border border-alf-border bg-alf-bg/70 space-y-1.5">
              <input
                type="text"
                value={newPersonaLabel}
                onChange={(e) => setNewPersonaLabel(e.target.value)}
                placeholder="Nom du persona"
                className="w-full px-2 py-1 text-[11px] rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <textarea
                value={newPersonaPrompt}
                onChange={(e) => setNewPersonaPrompt(e.target.value)}
                placeholder="Ton, règles et rôle..."
                rows={2}
                className="w-full px-2 py-1 text-[11px] rounded bg-alf-panel border border-alf-border text-alf-text resize-none"
              />
              <button
                type="submit"
                className="w-full py-1 text-[11px] rounded bg-alf-accent text-white font-medium hover:opacity-90"
              >
                Enregistrer le persona
              </button>
            </form>
          )}
          <div className="grid grid-cols-2 gap-1">
            {MODE_OPTIONS_I18N[lang].map((m) => {
              const isActive = activeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  title={m.hint}
                  className={`px-2 py-1.5 text-[11px] rounded border transition-colors truncate ${
                    isActive
                      ? "border-alf-accent bg-alf-accent/20 text-alf-text font-semibold"
                      : "border-alf-border/80 bg-alf-bg/40 text-alf-muted hover:text-alf-text hover:border-alf-accent/50"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
            {customPersonas.map((p) => {
              const isActive = activeMode === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center rounded border transition-colors ${
                    isActive
                      ? "border-emerald-400 bg-emerald-500/20 text-alf-text font-semibold"
                      : "border-alf-border/80 bg-alf-bg/40 text-alf-muted hover:text-alf-text hover:border-emerald-400/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onModeChange(p.id as AlfMode)}
                    title={p.description}
                    className="flex-1 min-w-0 px-2 py-1.5 text-[11px] text-left truncate"
                  >
                    {p.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePersona(p.id)}
                    title="Supprimer ce persona"
                    aria-label={`Supprimer ${p.label}`}
                    className="px-1.5 py-1.5 text-[11px] text-alf-muted hover:text-rose-400 shrink-0"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-alf-border/70 space-y-2.5">
          <div className="px-0.5 pb-0.5 text-[10px] uppercase tracking-widest text-amber-400/90 font-semibold flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400" />
            {lang === "en" ? "Workspaces" : "Modules métier"}
          </div>
          <button
            type="button"
            onClick={onOpenReporting}
            className="w-full text-left text-xs px-3 py-2 rounded-md border border-alf-border bg-alf-bg/70 text-alf-text hover:border-amber-400/60 hover:bg-amber-500/5 transition-colors flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex flex-col">
              <span className="truncate font-medium">🏢 {t.clientsReporting}</span>
              <span className="truncate text-[10px] text-alf-muted leading-tight mt-0.5">
                {t.clientsReportingSub}
              </span>
            </div>
            {pendingCsvBadge > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500 text-black shrink-0">
                {pendingCsvBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCrm}
            className="w-full text-left text-xs px-3 py-2.5 rounded-md border border-alf-border bg-alf-bg/70 text-alf-text hover:border-amber-400/60 hover:bg-amber-500/5 transition-colors flex items-center justify-between gap-2"
          >
            <span className="truncate font-medium">{t.pipelineDossiers}</span>
            {newSignalsBadge > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-alf-accent text-white shrink-0">
                {newSignalsBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenColab}
            className="w-full text-left text-xs px-3 py-2 rounded-md border border-alf-border bg-alf-bg/70 text-alf-text hover:border-cyan-400/60 hover:bg-cyan-500/5 transition-colors flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex flex-col">
              <span className="truncate font-medium">⚡ {t.colabOffload}</span>
              <span className="truncate text-[10px] text-alf-muted leading-tight mt-0.5">
                {t.colabOffloadSub}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 3. Pied utilitaire : Mémoire & Paramètres côte à côte + micro-toggle Démo/Réel discret */}
      <div className="p-3 border-t border-alf-border space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenMemory}
            className="px-2 py-2 text-[11px] rounded-md border border-alf-border bg-alf-bg/60 text-alf-text hover:border-alf-accent hover:bg-alf-bg transition-colors flex items-center justify-center gap-1"
          >
            <span>🧠</span>
            <span className="truncate">{t.memory}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={lang === "fr" ? "Paramètres IA" : "AI Settings"}
            className="px-2 py-2 text-[11px] rounded-md border border-alf-border bg-alf-bg/60 text-alf-text hover:border-alf-accent hover:bg-alf-bg transition-colors flex items-center justify-center gap-1"
          >
            <span>⚙</span>
            <span className="truncate">{t.settings}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleDemo}
          className={`w-full text-[11px] px-2.5 py-1.5 rounded border transition-all flex items-center justify-center gap-1.5 ${
            isDemoMode
              ? "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 font-medium"
              : "border-transparent text-alf-muted/75 hover:text-alf-text hover:border-alf-border"
          }`}
        >
          <span
            className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: isDemoMode ? "#f59e0b" : "#34d399" }}
          />
          <span className="truncate">
            {isDemoMode ? t.demoMode : t.liveMode}
          </span>
        </button>
      </div>
    </div>
  );
}
