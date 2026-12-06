import type { Action } from "../../types";
import { openExternalUrl } from "../../api";

interface GoogleWorkspaceRendererProps {
  action: Action;
}

export default function GoogleWorkspaceRenderer({
  action,
}: GoogleWorkspaceRendererProps) {
  const isError =
    action.result.startsWith("Erreur") || action.result.startsWith("ERREUR");

  let parsed: {
    service?: string;
    title?: string;
    name?: string;
    url?: string;
    client_name?: string;
    period?: string;
    kpi_rows_written?: number;
  } | null = null;

  if (!isError) {
    try {
      parsed = JSON.parse(action.result);
    } catch {
      parsed = null;
    }
  }

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

  if (isError || !parsed) {
    return (
      <div className="p-3 text-xs border rounded-md border-red-800 bg-red-950/20">
        <div className="font-medium text-red-400 mb-1">
          Google Workspace ({action.toolName})
        </div>
        <div className="font-mono text-[10px] text-red-300 whitespace-pre-wrap">
          {action.result}
        </div>
      </div>
    );
  }

  const service = parsed.service || "gdrive";
  const label =
    service === "gsheets"
      ? "Google Sheets"
      : service === "gdocs"
        ? "Google Docs"
        : "Google Drive";

  const colorClass =
    service === "gsheets"
      ? "border-emerald-700/70 bg-emerald-950/20 text-emerald-300"
      : service === "gdocs"
        ? "border-blue-700/70 bg-blue-950/20 text-blue-300"
        : "border-amber-700/70 bg-amber-950/20 text-amber-300";

  return (
    <div className={`p-3 text-xs border rounded-md space-y-2 ${colorClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold">☁ {label}</div>
        <div className="text-alf-muted whitespace-nowrap">
          {formatTime(action.timestamp)}
        </div>
      </div>

      <div className="text-alf-text font-medium break-words">
        {parsed.title ||
          parsed.name ||
          (parsed.client_name
            ? `Reporting ${parsed.client_name} (${parsed.period || ""})`
            : action.toolName)}
      </div>

      {parsed.kpi_rows_written !== undefined && (
        <div className="text-[11px] text-alf-muted">
          {parsed.kpi_rows_written} ligne(s) KPI synchronisée(s) + graphique natif
        </div>
      )}

      {parsed.url && (
        <button
          type="button"
          onClick={() => openExternalUrl(parsed!.url!)}
          className="block w-full text-center px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text font-medium hover:border-alf-accent transition-colors cursor-pointer"
        >
          Ouvrir dans {label} ↗
        </button>
      )}
    </div>
  );
}
