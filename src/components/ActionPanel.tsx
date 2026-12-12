import { useEffect, useRef, useState } from "react";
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
  }[];
  expanded: boolean;
  onToggleExpanded: () => void;
  voiceSupported: boolean;
  voiceEnabled: boolean;
  voiceEngineLabel: string;
  onToggleVoice: () => void;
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
  lang,
}: ActionPanelProps) {
  const t = UI_TEXT[lang];
  const [mcpOpen, setMcpOpen] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    pro: true,
    extensions: true,
  });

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

  const connectedCount = serverStatus.filter((s) => s.connected).length;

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
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          <span className="text-[11px] uppercase tracking-widest text-amber-400/90 font-semibold">
            {t.actionsTitle}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-alf-bg border border-alf-border text-alf-muted font-mono">
            {total}
          </span>
          {unresolvedPendingCount > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500 text-black font-bold">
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
                      ? "border-amber-500/60 bg-amber-950/30 text-amber-200 hover:bg-amber-900/40"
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

      {/* Section 2 (ANCRÉE EN BAS) : Serveurs MCP */}
      <div className="border-t border-alf-border">
        <button
          type="button"
          onClick={() => setMcpOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-alf-bg/40 transition-colors"
        >
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
            <span className="text-[11px] uppercase tracking-widest text-amber-400/90 font-semibold">
              {t.mcpServers}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-alf-bg border border-alf-border text-alf-muted font-mono">
              {connectedCount}/{serverStatus.length}
            </span>
          </div>
          <span className="text-[11px] text-alf-muted">{mcpOpen ? "▾" : "▸"}</span>
        </button>

        {mcpOpen && (
          <div className="px-3.5 pb-3 space-y-2 max-h-56 overflow-y-auto">
            {serverStatus.length === 0 ? (
              <div className="text-[11px] text-alf-muted italic">
                {t.mcpAutonomous}
              </div>
            ) : (
              (() => {
                const classify = (s: { id: string; group?: string }) => {
                  if (s.group === "pro" || s.id.startsWith("pack-agence") || s.id.startsWith("pack-media") || s.id.startsWith("pack-prospection") || s.id === "mcp-eval-pro") return "pro";
                  if (s.group === "community" || s.group === "extension" || s.id === "pack-association") return "extensions";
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
                        items.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center gap-2 pl-2 text-xs text-alf-muted"
                          >
                            <span
                              className="inline-block w-2 h-2 rounded-full shrink-0"
                              style={{
                                background: s.connected ? "#4dffb8" : "#ff4d6d",
                              }}
                            />
                            <span className="capitalize truncate">{s.id}</span>
                            <span className="ml-auto text-[11px] opacity-60 font-mono">
                              {s.toolCount}
                            </span>
                          </div>
                        ))}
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
