import { useEffect, useRef, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Action, PendingAction } from "../types";
import { UI_TEXT, type UiLang } from "../i18n";
import {
  ActionDispatcher,
  PendingActionDispatcher,
} from "./actions/ActionDispatcher";

interface ActionPanelProps {
  actions: Action[];
  pendingActions?: PendingAction[];
  executedPendingMap?: Record<string, Action>;
  rejectedPendingIds?: Set<string>;
  onExecutePending?: (pending: PendingAction) => void | Promise<void>;
  onRejectPending?: (pending: PendingAction) => void | Promise<void>;
  serverStatus: {
    id: string;
    connected: boolean;
    toolCount: number;
    group?: "core" | "pro" | "community" | "extension";
    disabled?: boolean;
    error?: string;
  }[];
  expanded: boolean;
  onToggleExpanded: () => void;
  voiceSupported: boolean;
  voiceEnabled: boolean;
  voiceEngineLabel: string;
  onToggleVoice: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onToggleMcp?: (id: string, enabled: boolean) => Promise<void>;
  lang: UiLang;
}

export default function ActionPanel({
  actions,
  pendingActions = [],
  executedPendingMap = {},
  rejectedPendingIds = new Set(),
  onExecutePending = () => {},
  onRejectPending,
  serverStatus,
  expanded,
  onToggleExpanded,
  voiceSupported,
  voiceEnabled,
  voiceEngineLabel,
  onToggleVoice,
  focusMode,
  onToggleFocusMode,
  onToggleMcp,
  lang,
}: ActionPanelProps) {
  const t = UI_TEXT[lang];
  const [studioLaunching, setStudioLaunching] = useState(false);
  const [studioStatusMsg, setStudioStatusMsg] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [mcpOpen, setMcpOpen] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    pro: true,
    extensions: true,
  });
  const activeCount = serverStatus.filter(
    (s) => s.connected && !(s as { disabled?: boolean }).disabled
  ).length;

  const handleOpenFrenchStudio = async () => {
    if (studioLaunching) return;
    setStudioLaunching(true);
    setStudioStatusMsg(null);
    const apiBase =
      (import.meta.env.VITE_API_BASE as string | undefined) || "http://localhost:3001";
    const studioUrl = "http://127.0.0.1:3000/";
    try {
      const res = await fetch(`${apiBase}/execute-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolName: "tfm_studio_social_app_start", args: {} }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      // Laisse un court instant au serveur local pour écouter sur le port 3000
      for (let i = 0; i < 12; i++) {
        try {
          await fetch(studioUrl, { mode: "no-cors" });
          break;
        } catch {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
      try {
        await openUrl(studioUrl);
      } catch {
        window.open(studioUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setStudioStatusMsg(
        err instanceof Error ? `Erreur : ${err.message}` : "Impossible de démarrer Studio Social"
      );
    } finally {
      setStudioLaunching(false);
    }
  };

  // Évite d'afficher en doublon dans la liste "actions" les exécutions déjà représentées par leur carte pending
  const linkedTimestamps = new Set(
    Object.values(executedPendingMap).map((a) => a.timestamp)
  );

  const allItems = [
    ...actions
      .filter((a) => !linkedTimestamps.has(a.timestamp))
      .map((a) => ({
        type: "action" as const,
        data: a,
        ts: a.timestamp,
      })),
    ...pendingActions.map((p) => ({
      type: "pending" as const,
      data: p,
      ts: p.createdAt,
    })),
  ].sort((a, b) => b.ts - a.ts);

  const total = allItems.length;
  const unresolvedPendingCount = pendingActions.filter(
    (p) => !executedPendingMap[p.id] && !rejectedPendingIds.has(p.id)
  ).length;

  // Auto-déplie les détails dès qu'une nouvelle action ou demande de validation arrive
  const prevTotalRef = useRef(total);
  useEffect(() => {
    if (total > prevTotalRef.current && !expanded) {
      onToggleExpanded();
    }
    prevTotalRef.current = total;
  }, [total, expanded, onToggleExpanded]);


  return (
    <div className="flex flex-col h-full border-l bg-alf-panel border-alf-border">
      {/* Section 0 (EN HAUT DE LA COLONNE DROITE) : Contrôle Voix identifiable & tactile */}
      {voiceSupported && (
        <div className="p-3 border-b border-alf-border">
          <button
            type="button"
            onClick={onToggleVoice}
            className={`w-full px-3 py-2.5 rounded-lg border transition-all flex items-center justify-between gap-2 ${
              voiceEnabled
                ? "border-alf-accent/70 bg-alf-accent/15 text-alf-text hover:bg-alf-accent/25 shadow-sm"
                : "border-alf-border bg-alf-bg/60 text-alf-muted hover:text-alf-text hover:border-alf-muted"
            }`}
            title={
              voiceEnabled
                ? "Cliquer pour couper la synthèse vocale d'Alf"
                : "Cliquer pour activer la synthèse vocale d'Alf"
            }
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-base leading-none shrink-0">
                {voiceEnabled ? "🔊" : "🔇"}
              </span>
              <div className="text-left min-w-0">
                <div className="text-xs font-semibold leading-tight truncate">
                  {voiceEnabled ? t.voiceOn : t.voiceOff}
                </div>
                <div className="text-[10px] text-alf-muted truncate mt-0.5">
                  {voiceEngineLabel}
                </div>
              </div>
            </div>

            {/* Interrupteur visuel ON / OFF */}
            <span
              className={`shrink-0 inline-flex items-center w-9 h-5 rounded-full p-0.5 transition-colors ${
                voiceEnabled ? "bg-alf-accent justify-end" : "bg-alf-border justify-start"
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow" />
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`mt-2 w-full px-3 py-2 rounded-lg border transition-all flex items-center justify-between gap-2 text-xs ${
              focusMode
                ? "border-amber-400/60 bg-amber-500/15 text-alf-text"
                : "border-alf-border bg-alf-bg/50 text-alf-muted hover:text-alf-text hover:border-alf-muted"
            }`}
            title="Mode Focus : coupe les alertes et la voix non critiques (les validations humaines restent visibles)"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <span aria-hidden="true">{focusMode ? "🔕" : "🔔"}</span>
              <span className="truncate font-medium">
                {focusMode ? "Mode Focus actif" : "Mode Focus"}
              </span>
            </span>
            <span className="text-[10px] shrink-0">{focusMode ? "ON" : "OFF"}</span>
          </button>
        </div>
      )}

      {/* Raccourci privé Studio Social (affiché uniquement si pack-tfm-studio est installé) */}
      {serverStatus.some((s) => s.id === "pack-tfm-studio") && (
        <div className="px-3.5 py-2.5 border-b border-alf-border">
          <button
            type="button"
            onClick={() => void handleOpenFrenchStudio()}
            disabled={studioLaunching}
            className="w-full px-3 py-2 rounded-lg border border-alf-accent/50 bg-alf-bg/60 hover:bg-alf-accent/15 disabled:opacity-60 text-alf-text flex items-center justify-between gap-2 text-xs font-semibold transition-colors"
            title="Démarrer et ouvrir Le French Studio (carrousels, Stories, vidéo, bibliothèque & polices)"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <span aria-hidden="true">🎬</span>
              <span className="truncate">
                {studioLaunching ? "Démarrage…" : "Le French Studio"}
              </span>
            </span>
            <span className="text-[10px] text-alf-muted shrink-0">
              {studioLaunching ? "…" : "Lancer ↗"}
            </span>
          </button>
          {studioStatusMsg && (
            <div className="mt-1.5 text-[10px] text-red-400 truncate">
              {studioStatusMsg}
            </div>
          )}
        </div>
      )}

      {/* Section 1 : Actions de la session (déroulables à la demande) */}
      <button
        type="button"
        onClick={onToggleExpanded}
        className="w-full px-3.5 py-3 border-b border-alf-border flex items-center justify-between gap-2 text-left hover:bg-alf-bg/40 transition-colors"
        title={
          expanded
            ? "Réduire le panneau de détail des actions"
            : "Déplier le détail des actions effectuées par Alf"
        }
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent shrink-0" />
          <span className="text-[11px] uppercase tracking-widest text-alf-accent font-semibold">
            {t.actionsTitle}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-alf-bg border border-alf-border text-alf-muted font-mono">
            {total}
          </span>
          {unresolvedPendingCount > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-alf-cta text-white font-bold">
              {unresolvedPendingCount}
            </span>
          )}
        </div>
        <span className="text-[11px] text-alf-accent shrink-0">
          {expanded ? t.collapse : t.details}
        </span>
      </button>

      {/* Contenu Actions : compact si réduit, cartes complètes si déplié */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {total === 0 ? (
          <div className="px-2 mt-4 text-[11px] text-center text-alf-muted leading-relaxed">
            {t.actionsEmpty}
          </div>
        ) : !expanded ? (
          <div className="space-y-1.5">
            {allItems.map((item, i) => {
              const name =
                item.type === "action"
                  ? (item.data as Action).toolName
                  : (item.data as PendingAction).toolName;
              const isPending =
                item.type === "pending" &&
                !executedPendingMap[(item.data as PendingAction).id] &&
                !rejectedPendingIds.has((item.data as PendingAction).id);

              return (
                <button
                  key={`compact-${item.ts}-${i}`}
                  type="button"
                  onClick={onToggleExpanded}
                  className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] truncate transition-colors ${
                    isPending
                      ? "border-alf-cta/60 bg-alf-cta/15 text-alf-cta hover:bg-alf-cta/25 font-medium"
                      : "border-alf-border bg-alf-bg/50 text-alf-muted hover:text-alf-text hover:border-alf-accent/50"
                  }`}
                  title={`Cliquer pour déplier : ${name}`}
                >
                  {isPending ? "⏳ " : "✓ "}
                  <span className="font-mono">{name}</span>
                </button>
              );
            })}
          </div>
        ) : (
          allItems.map((item, i) => {
            if (item.type === "action") {
              return (
                <ActionDispatcher
                  key={`action-${item.data.timestamp}-${i}`}
                  action={item.data as Action}
                />
              );
            } else {
              const pending = item.data as PendingAction;
              const executedAction = executedPendingMap[pending.id];
              const isRejected = rejectedPendingIds.has(pending.id);

              return (
                <PendingActionDispatcher
                  key={`pending-${pending.id}`}
                  pending={pending}
                  executed={executedAction}
                  rejected={isRejected}
                  onValidate={onExecutePending}
                  onReject={onRejectPending}
                />
              );
            }
          })
        )}
      </div>

      {/* Section 2 : Serveurs MCP (liste verticale lisible + ON/OFF) */}
      <div className="border-t border-alf-border">
        <button
          type="button"
          onClick={() => setMcpOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-alf-bg/40 transition-colors"
        >
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent shrink-0" />
            <span className="text-[11px] uppercase tracking-widest text-alf-accent font-semibold">
              {t.mcpServers}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-alf-bg border border-alf-border text-alf-muted font-mono">
              {activeCount}/{serverStatus.length}
            </span>
          </div>
          <span className="text-[11px] text-alf-muted">{mcpOpen ? "▾" : "▸"}</span>
        </button>

        {mcpOpen && (
          <div className="px-3.5 pb-3 space-y-2 max-h-[42vh] overflow-y-auto">
            {serverStatus.length === 0 ? (
              <div className="text-[11px] text-alf-muted italic">
                {t.mcpAutonomous}
              </div>
            ) : (
              (() => {
                const classify = (s: { id: string; group?: string }) => {
                  if (
                    s.group === "pro" ||
                    s.id.startsWith("pack-agence") ||
                    s.id.startsWith("pack-media") ||
                    s.id.startsWith("pack-prospection") ||
                    s.id.startsWith("pack-social") ||
                    s.id.startsWith("pack-tfm") ||
                    s.id === "mcp-eval-pro"
                  ) {
                    return "pro";
                  }
                  if (
                    s.group === "community" ||
                    s.group === "extension" ||
                    s.id === "pack-association" ||
                    s.id === "pack-instagram-agent" ||
                    s.id === "colab-offload"
                  ) {
                    return "extensions";
                  }
                  return "core";
                };
                const groups: Array<{ key: "core" | "pro" | "extensions"; label: string }> = [
                  { key: "core", label: "Core" },
                  { key: "pro", label: "Packs Pro" },
                  { key: "extensions", label: lang === "en" ? "Community & Ext." : "Communauté & Ext." },
                ];
                return groups.map(({ key, label }) => {
                  const items = serverStatus.filter((s) => classify(s) === key);
                  if (items.length === 0) return null;
                  const isOpen = openGroups[key] !== false;
                  return (
                    <div key={key} className="space-y-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenGroups((prev) => ({ ...prev, [key]: !isOpen }))
                        }
                        className="w-full flex items-center justify-between text-[10px] uppercase tracking-wider text-alf-muted/80 hover:text-alf-text"
                      >
                        <span>
                          {isOpen ? "▾" : "▸"} {label}
                        </span>
                        <span className="font-mono">{items.length}</span>
                      </button>
                      {isOpen &&
                        items.map((s) => {
                          const isDisabled = Boolean(s.disabled);
                          const isStandby = !s.connected && !isDisabled && !s.error;
                          const isOn = s.connected && !isDisabled;
                          const isBusy = togglingId === s.id;
                          return (
                            <div
                              key={s.id}
                              className="flex items-center gap-2 pl-2 text-xs text-alf-muted"
                            >
                              <span
                                className="inline-block w-2 h-2 rounded-full shrink-0"
                                style={{
                                  background: isOn
                                    ? "#4dffb8"
                                    : isStandby
                                      ? "#94a3b8"
                                      : isDisabled
                                        ? "#475569"
                                        : "#ff4d6d",
                                }}
                                title={
                                  isOn
                                    ? "Actif"
                                    : isStandby
                                      ? "En veille (démarre à la demande)"
                                      : isDisabled
                                        ? "Désactivé manuellement"
                                        : "Erreur"
                                }
                              />
                              <span
                                className={`capitalize truncate ${isDisabled ? "opacity-50 line-through" : "text-alf-text/90"}`}
                                title={s.id}
                              >
                                {s.id}
                              </span>
                              <span className="ml-auto text-[10px] opacity-60 font-mono">
                                {isDisabled ? "OFF" : isStandby ? "veille" : s.toolCount}
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                title={
                                  isOn
                                    ? `Désactiver ${s.id} (ne se rallumera pas automatiquement)`
                                    : isStandby
                                      ? `Réveiller ${s.id} maintenant`
                                      : `Réactiver ${s.id}`
                                }
                                onClick={async () => {
                                  if (isBusy) return;
                                  setTogglingId(s.id);
                                  const nextEnabled = !isOn;
                                  try {
                                    if (onToggleMcp) {
                                      await onToggleMcp(s.id, nextEnabled);
                                    } else {
                                      const apiBase =
                                        (import.meta.env.VITE_API_BASE as string | undefined) ||
                                        "http://127.0.0.1:3001";
                                      await fetch(`${apiBase}/mcp/toggle`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ id: s.id, enabled: nextEnabled }),
                                      });
                                    }
                                  } finally {
                                    setTogglingId(null);
                                  }
                                }}
                                className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors disabled:opacity-50 ${
                                  isDisabled
                                    ? "border-alf-border bg-alf-bg text-alf-muted hover:border-alf-accent hover:text-alf-text"
                                    : isStandby
                                      ? "border-slate-500/40 bg-slate-500/10 text-slate-300 hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-500/50"
                                      : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/50"
                                }`}
                              >
                                {isBusy ? "…" : isDisabled ? "OFF" : isStandby ? "⚡" : "ON"}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  );
                });
              })()
            )}
          </div>
        )}
      </div>
    </div>
  );
}
