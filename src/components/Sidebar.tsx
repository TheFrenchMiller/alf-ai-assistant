import { IconBuilding, IconChat, IconClose, IconCpu, IconEdit, IconMegaphone, IconPlus, IconTarget, IconUsers } from "./Icons";
import { useEffect, useState } from "react";
import type { Domain } from "../types";
import type { AlfModuleId, PublicProfile, ToolDefinition } from "../api";
import FeedbackModal from "./FeedbackModal";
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
  activeWorkspace?: "chat" | "reporting" | "crm" | "press" | "colab" | "accounts";
  onSelectWorkspace?: (ws: "chat" | "reporting" | "crm" | "press" | "colab" | "accounts") => void;
  onOpenReporting: () => void;
  pendingCsvBadge: number;
  onOpenCrm: () => void;
  newSignalsBadge: number;
  onOpenPress?: () => void;
  onOpenColab: () => void;
  onOpenAccounts?: () => void;
  activeProfile?: PublicProfile | null;
  canAccessModule?: (mod: AlfModuleId) => boolean;
  onOpenMemory: () => void;
  onOpenSettings: () => void;
  hardwareBadge: string;
  lang: UiLang;
  onLangChange: (lang: UiLang) => void;
  conversationId?: string;
  historyRefreshKey?: number;
  onSelectConversation?: (id: string) => void;
  onNewConversation?: () => void;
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
  activeWorkspace = "chat",
  onSelectWorkspace,
  onOpenReporting,
  pendingCsvBadge,
  onOpenCrm,
  newSignalsBadge,
  onOpenPress,
  onOpenColab,
  onOpenAccounts,
  activeProfile = null,
  canAccessModule = () => true,
  onOpenMemory,
  onOpenSettings,
  hardwareBadge,
  lang,
  onLangChange,
  conversationId,
  historyRefreshKey = 0,
  onSelectConversation,
  onNewConversation,
}: SidebarProps) {
  const t = UI_TEXT[lang];
  const domainLabels = DOMAIN_LABELS_I18N[lang];
  const domainSummaries = DOMAIN_SUMMARIES_I18N[lang];
  type PersonaItem = { id: string; label: string; description: string; systemPrompt?: string; custom?: boolean; overridesBuiltIn?: boolean };
  const [serverPersonas, setServerPersonas] = useState<PersonaItem[]>([]);
  const [showNewPersona, setShowNewPersona] = useState(false);
  const [editingPersonaId, setEditingPersonaId] = useState<string | null>(null);
  const [newPersonaLabel, setNewPersonaLabel] = useState("");
  const [newPersonaDesc, setNewPersonaDesc] = useState("");
  const [newPersonaPrompt, setNewPersonaPrompt] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [conversations, setConversations] = useState<
    Array<{ id: string; title: string; mode: string; messageCount: number; updatedAt: number }>
  >([]);

  useEffect(() => {
    fetch("http://127.0.0.1:3001/conversations?limit=15")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.conversations)) {
          setConversations(d.conversations);
        }
      })
      .catch(() => {});
  }, [historyRefreshKey]);

  async function handleDeleteConversation(id: string) {
    try {
      await fetch(`http://127.0.0.1:3001/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) {
        onNewConversation?.();
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    fetch("http://127.0.0.1:3001/personas")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.modes)) {
          setServerPersonas(d.modes);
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
        setServerPersonas(data.modes);
        if (activeMode === id) onModeChange("general" as AlfMode);
      }
    } catch {
      // ignore
    }
  }

  function openEditPersona(p: PersonaItem) {
    setEditingPersonaId(p.id);
    setNewPersonaLabel(p.label);
    setNewPersonaDesc(p.description || "");
    setNewPersonaPrompt(p.systemPrompt || "");
    setShowNewPersona(true);
  }

  function resetPersonaForm() {
    setEditingPersonaId(null);
    setNewPersonaLabel("");
    setNewPersonaDesc("");
    setNewPersonaPrompt("");
    setShowNewPersona(false);
  }

  async function handleCreatePersona(e: React.FormEvent) {
    e.preventDefault();
    if (!newPersonaLabel.trim() || !newPersonaPrompt.trim()) return;
    try {
      const res = await fetch("http://127.0.0.1:3001/personas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPersonaId ? { id: editingPersonaId } : {}),
          label: newPersonaLabel.trim(),
          description: newPersonaDesc.trim() || undefined,
          systemPrompt: newPersonaPrompt.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.modes)) {
        setServerPersonas(data.modes);
        if (data.persona?.id) onModeChange(data.persona.id as AlfMode);
        resetPersonaForm();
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
      {/* 0. Identité Alf 2.1.1 + Badge Local AI Ready calé à gauche (colonne fermée jusqu'en haut) */}
      <div className="px-4 py-3.5 border-b border-alf-border space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold tracking-tight text-alf-text leading-none">
            Alf {__APP_VERSION__}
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

        {/* Carte Compte actif / Équipe RBAC */}
        {onOpenAccounts && (
          <button
            type="button"
            onClick={onOpenAccounts}
            className={`mt-1.5 w-full text-left px-2.5 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              activeWorkspace === "accounts"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text"
                : "border-alf-border bg-alf-bg/60 text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <div className="min-w-0 flex items-center gap-2">
              {activeProfile ? (
                <span className="w-6 h-6 rounded-full bg-alf-accent/20 border border-alf-accent/40 text-alf-accent text-[10px] font-bold flex items-center justify-center shrink-0">
                  {activeProfile.initials}
                </span>
              ) : (
                <IconUsers size={14} className="text-alf-muted shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-semibold truncate leading-tight">
                  {activeProfile ? activeProfile.display_name : lang === "en" ? "Accounts & Team" : "Comptes & Équipe"}
                </div>
                <div className="text-[10px] text-alf-muted truncate leading-tight">
                  {activeProfile
                    ? activeProfile.role === "admin"
                      ? "Dirigeant · PIN"
                      : activeProfile.role === "manager"
                        ? "Responsable"
                        : "Collaborateur"
                    : lang === "en"
                      ? "Single user · Enable RBAC"
                      : "Mono-compte · Activer RBAC"}
                </div>
              </div>
            </div>
            <span className="text-[10px] text-alf-accent font-medium shrink-0">
              {activeProfile ? "⇄" : "+"}
            </span>
          </button>
        )}
      </div>

      {/* 1. Menu déroulant Domaines + indicateur de contenu */}
      <div className="p-4 border-b border-alf-border space-y-3">
        <div className="flex items-center justify-between">
          <label
            htmlFor="alf-domain-select"
            className="text-[11px] uppercase tracking-widest text-alf-accent font-semibold flex items-center gap-1.5"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent" />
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
            <div className="text-[10px] uppercase tracking-widest text-alf-accent font-semibold flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent" />
              {lang === "en" ? "AI Persona" : "Mode / Persona IA"}
            </div>
            <button
              type="button"
              onClick={() => (showNewPersona ? resetPersonaForm() : setShowNewPersona(true))}
              className="text-[10px] px-1.5 py-0.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent"
            >
              {showNewPersona ? <IconClose size={12} /> : <span className="inline-flex items-center gap-1"><IconPlus size={11} />Créer</span>}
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
              <input
                type="text"
                value={newPersonaDesc}
                onChange={(e) => setNewPersonaDesc(e.target.value)}
                placeholder="Courte description (optionnel)"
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
                {editingPersonaId ? "Mettre à jour" : "Enregistrer le persona"}
              </button>
            </form>
          )}
          <div className="grid grid-cols-2 gap-1">
            {(serverPersonas.length > 0
              ? serverPersonas
              : MODE_OPTIONS_I18N[lang].map((m) => ({ id: m.id, label: m.label, description: m.hint, custom: false, overridesBuiltIn: false, systemPrompt: "" }))
            ).map((p) => {
              const isActive = activeMode === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center rounded border transition-colors ${
                    isActive
                      ? p.custom
                        ? "border-alf-accent bg-alf-accent/20 text-alf-text font-semibold"
                        : "border-alf-accent bg-alf-accent/20 text-alf-text font-semibold"
                      : "border-alf-border/80 bg-alf-bg/40 text-alf-muted hover:text-alf-text hover:border-alf-accent/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onModeChange(p.id as AlfMode)}
                    title={p.description}
                    className="flex-1 min-w-0 px-1.5 py-1.5 text-[11px] text-left truncate"
                  >
                    {p.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditPersona(p)}
                    title="Modifier ce persona"
                    aria-label={`Modifier ${p.label}`}
                    className="px-1 py-1.5 text-[10px] text-alf-muted hover:text-alf-accent shrink-0"
                  ><IconEdit size={12} /></button>
                  {(p.custom || p.overridesBuiltIn) && (
                    <button
                      type="button"
                      onClick={() => handleDeletePersona(p.id)}
                      title={p.overridesBuiltIn ? "Réinitialiser ce persona" : "Supprimer ce persona"}
                      aria-label={`Supprimer ${p.label}`}
                      className="px-1 py-1.5 text-[11px] text-alf-muted hover:text-rose-400 shrink-0"
                    ><IconClose size={12} /></button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-alf-border/70 space-y-2.5">
          <div className="px-0.5 pb-0.5 text-[11px] uppercase tracking-wider text-alf-muted font-semibold flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent" />
            {lang === "en" ? "Workspaces" : "Espaces de travail"}
          </div>

          <button
            type="button"
            onClick={() => (onSelectWorkspace ? onSelectWorkspace("chat") : undefined)}
            className={`w-full text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center gap-2.5 ${
              activeWorkspace === "chat"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                : "border-alf-border bg-alf-surface/50 text-alf-muted hover:text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <IconChat size={15} className={activeWorkspace === "chat" ? "text-alf-accent shrink-0" : "shrink-0"} />
            <span className="truncate">{lang === "en" ? "Alf Chat" : "Chat Alf"}</span>
          </button>

          {canAccessModule("reporting") && (
          <button
            type="button"
            onClick={onOpenReporting}
            className={`w-full text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              activeWorkspace === "reporting"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                : "border-alf-border bg-alf-surface/50 text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <IconBuilding size={15} className={activeWorkspace === "reporting" ? "text-alf-accent shrink-0" : "text-alf-muted shrink-0"} />
              <div className="min-w-0 flex flex-col">
                <span className="truncate font-medium">{t.clientsReporting}</span>
                <span className="truncate text-[11px] text-alf-muted leading-tight mt-0.5">
                  {t.clientsReportingSub}
                </span>
              </div>
            </div>
            {pendingCsvBadge > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-alf-cta text-white shrink-0">
                {pendingCsvBadge}
              </span>
            )}
          </button>
          )}

          {canAccessModule("crm") && (
          <button
            type="button"
            onClick={onOpenCrm}
            className={`w-full text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              activeWorkspace === "crm"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                : "border-alf-border bg-alf-surface/50 text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <IconTarget size={15} className={activeWorkspace === "crm" ? "text-alf-accent shrink-0" : "text-alf-muted shrink-0"} />
              <span className="truncate font-medium">
                {lang === "en" ? "Outreach Steering" : "Pilotage Prospection"}
              </span>
            </div>
            {newSignalsBadge > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-alf-cta text-white shrink-0">
                {newSignalsBadge}
              </span>
            )}
          </button>
          )}

          {canAccessModule("press") && (
          <button
            type="button"
            onClick={() => (onOpenPress ? onOpenPress() : onSelectWorkspace?.("press"))}
            className={`w-full text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              activeWorkspace === "press"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                : "border-alf-border bg-alf-surface/50 text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <IconMegaphone size={15} className={activeWorkspace === "press" ? "text-alf-accent shrink-0" : "text-alf-muted shrink-0"} />
              <div className="min-w-0 flex flex-col">
                <span className="truncate font-medium">
                  {lang === "en" ? "Press Relations" : "Relations Presse"}
                </span>
                <span className="truncate text-[11px] text-alf-muted leading-tight mt-0.5">
                  {lang === "en" ? "Campaigns · Press DB · EPK" : "Campagnes · Fichier · EPK"}
                </span>
              </div>
            </div>
          </button>
          )}

          {canAccessModule("colab") && (
          <button
            type="button"
            onClick={onOpenColab}
            className={`w-full text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              activeWorkspace === "colab"
                ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                : "border-alf-border bg-alf-surface/50 text-alf-text hover:border-alf-accent/60"
            }`}
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <IconCpu size={15} className={activeWorkspace === "colab" ? "text-alf-accent shrink-0" : "text-alf-muted shrink-0"} />
              <div className="min-w-0 flex flex-col">
                <span className="truncate font-medium">{t.colabOffload}</span>
                <span className="truncate text-[11px] text-alf-muted leading-tight mt-0.5">
                  {t.colabOffloadSub}
                </span>
              </div>
            </div>
          </button>
          )}
        </div>

        {/* Historique SQLite des conversations (S3) */}
        <div className="mt-5 pt-4 border-t border-alf-border/70 space-y-2">
          <div className="px-0.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="text-[10px] uppercase tracking-widest text-alf-accent font-semibold flex items-center gap-1.5 hover:opacity-80"
            >
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent" />
              <span>{historyOpen ? "▾" : "▸"} {lang === "en" ? "History" : "Historique"}</span>
              <span className="text-[10px] font-mono text-alf-muted">({conversations.length})</span>
            </button>
            {onNewConversation && (
              <button
                type="button"
                onClick={onNewConversation}
                className="text-[10px] px-1.5 py-0.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent"
                title={lang === "en" ? "New chat" : "Nouvelle discussion"}
              >
                + {lang === "en" ? "New" : "Nouveau"}
              </button>
            )}
          </div>

          {historyOpen && (
            <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
              {conversations.length === 0 ? (
                <p className="text-[11px] text-alf-muted italic px-1">
                  {lang === "en" ? "No saved conversations yet." : "Aucune conversation enregistrée."}
                </p>
              ) : (
                conversations.map((conv) => {
                  const isActive = conversationId === conv.id;
                  return (
                    <div
                      key={conv.id}
                      className={`flex items-center rounded border transition-colors ${
                        isActive
                          ? "border-alf-accent bg-alf-accent/15 text-alf-text font-medium"
                          : "border-alf-border/70 bg-alf-bg/40 text-alf-muted hover:text-alf-text hover:border-alf-accent/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectConversation?.(conv.id)}
                        title={conv.title}
                        className="flex-1 min-w-0 px-2 py-1 text-[11px] text-left truncate"
                      >
                        {conv.title}
                      </button>
                      <span className="text-[9px] font-mono opacity-60 px-1 shrink-0">
                        {conv.messageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(conv.id)}
                        title={lang === "en" ? "Delete" : "Supprimer"}
                        className="px-1.5 py-1 text-[11px] text-alf-muted hover:text-rose-400 shrink-0"
                      >
                        ×
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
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

          {canAccessModule("settings") && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={lang === "fr" ? "Paramètres IA" : "AI Settings"}
            className="px-2 py-2 text-[11px] rounded-md border border-alf-border bg-alf-bg/60 text-alf-text hover:border-alf-accent hover:bg-alf-bg transition-colors flex items-center justify-center gap-1"
          >
            <span>⚙</span>
            <span className="truncate">{t.settings}</span>
          </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFeedbackOpen(true)}
          className="w-full text-[11px] px-2.5 py-1.5 rounded border border-alf-border/70 text-alf-muted hover:text-alf-text hover:border-alf-accent transition-colors flex items-center justify-center gap-1.5"
        >
          <span>💬</span>
          <span className="truncate">{lang === "fr" ? "Retour / Signaler un bug" : "Feedback / Report bug"}</span>
        </button>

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
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </div>
  );
}
