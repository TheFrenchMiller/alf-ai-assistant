import type { Action } from "../../types";
import { openExternalUrl } from "../../api";

interface DashboardReportRendererProps {
  action: Action;
}

export default function DashboardReportRenderer({
  action,
}: DashboardReportRendererProps) {
  const isError =
    action.result.startsWith("Erreur") || action.result.startsWith("ERREUR");

  let parsed: {
    report_id?: number;
    client_name?: string;
    period_label?: string;
    title?: string;
    file_path?: string;
    preview_url?: string;
    cleaned_csv_count?: number;
    google_workspace?: {
      synced?: boolean;
      reason?: string;
      google_sheet?: { url?: string; created_new?: boolean; location?: string } | null;
      google_doc?: { url?: string; title?: string; embedded_charts?: number; location?: string } | null;
    };
    totals?: {
      audience?: number;
      interactions?: number;
      engagementRate?: number | null;
    };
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
          Échec génération Dashboard
        </div>
        <div className="font-mono text-[10px] text-red-300 whitespace-pre-wrap">
          {action.result}
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 text-xs border rounded-md border-purple-600/70 bg-purple-950/25 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold text-purple-200">
          ⚡ Dashboard The French Miller prêt
        </div>
        <div className="text-alf-muted whitespace-nowrap">
          {formatTime(action.timestamp)}
        </div>
      </div>

      <div className="text-alf-text font-medium">
        {parsed.title || `${parsed.client_name} — ${parsed.period_label}`}
      </div>

      {parsed.totals && (
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="p-1.5 rounded bg-alf-panel border border-alf-border/60">
            <div className="text-[10px] text-alf-muted">Portée/Vues</div>
            <div className="font-bold text-alf-text">
              {(parsed.totals.audience ?? 0).toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="p-1.5 rounded bg-alf-panel border border-alf-border/60">
            <div className="text-[10px] text-alf-muted">Interactions</div>
            <div className="font-bold text-alf-text">
              {(parsed.totals.interactions ?? 0).toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="p-1.5 rounded bg-alf-panel border border-alf-border/60">
            <div className="text-[10px] text-alf-muted">Engagement</div>
            <div className="font-bold text-amber-300">
              {parsed.totals.engagementRate !== null &&
              parsed.totals.engagementRate !== undefined
                ? `${parsed.totals.engagementRate}%`
                : "—"}
            </div>
          </div>
        </div>
      )}

      {parsed.preview_url && (
        <button
          type="button"
          onClick={() => openExternalUrl(parsed!.preview_url!)}
          className="block w-full text-center px-3 py-2 rounded font-semibold text-white bg-gradient-to-r from-purple-700 to-fuchsia-600 hover:opacity-90 transition-opacity cursor-pointer"
        >
          🎨 Ouvrir le Dashboard (Aperçu & PDF) ↗
        </button>
      )}

      {(parsed.google_workspace?.google_sheet?.url ||
        parsed.google_workspace?.google_doc?.url) && (
        <div className="grid grid-cols-1 gap-1.5 pt-1">
          {parsed.google_workspace?.google_sheet?.url && (
            <button
              type="button"
              onClick={() =>
                openExternalUrl(parsed!.google_workspace!.google_sheet!.url!)
              }
              className="block w-full text-center px-3 py-1.5 rounded font-medium text-emerald-100 bg-emerald-800/70 hover:bg-emerald-700/80 border border-emerald-500/40 transition-colors cursor-pointer"
            >
              📊 Google Sheet KPI cumulatif ↗
            </button>
          )}
          {parsed.google_workspace?.google_doc?.url && (
            <button
              type="button"
              onClick={() =>
                openExternalUrl(parsed!.google_workspace!.google_doc!.url!)
              }
              className="block w-full text-center px-3 py-1.5 rounded font-medium text-sky-100 bg-sky-800/70 hover:bg-sky-700/80 border border-sky-500/40 transition-colors cursor-pointer"
            >
              📝 Bilan_Social_Media ({parsed.google_workspace.google_doc.embedded_charts ?? 0} graphiques) ↗
            </button>
          )}
        </div>
      )}

      {typeof parsed.cleaned_csv_count === "number" && parsed.cleaned_csv_count > 0 && (
        <div className="text-[10px] text-emerald-300">
          🧹 {parsed.cleaned_csv_count} fichier(s) CSV du mois nettoyé(s) automatiquement
        </div>
      )}

      {parsed.file_path && (
        <div className="text-[10px] text-alf-muted font-mono break-all">
          {parsed.file_path}
        </div>
      )}
    </div>
  );
}
