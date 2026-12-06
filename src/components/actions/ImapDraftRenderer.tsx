import { useState } from "react";
import type { Action } from "../../types";

interface ImapDraftRendererProps {
  action: Action;
}

export default function ImapDraftRenderer({ action }: ImapDraftRendererProps) {
  const [expanded, setExpanded] = useState(true);

  const isError =
    action.result.startsWith("Erreur") || action.result.startsWith("ERREUR");

  let parsed: {
    compte?: string;
    folder?: string;
    destinataire?: string;
    sujet?: string;
    notification?: string;
  } | null = null;

  if (!isError) {
    try {
      parsed = JSON.parse(action.result);
    } catch {
      parsed = null;
    }
  }

  const compte = parsed?.compte || (action.args.compte as string) || "thefrenchmiller";
  const folder = parsed?.folder || "Drafts";
  const destinataire = parsed?.destinataire || (action.args.destinataire as string) || "?";
  const sujet = parsed?.sujet || (action.args.sujet as string) || "(sans objet)";
  const corps = (action.args.corps as string) || "";

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div
      className={`rounded-md border p-3 text-xs ${
        isError
          ? "border-red-800 bg-red-950/20"
          : "border-emerald-700/70 bg-emerald-950/20"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <button
          onClick={() => setExpanded(!expanded)}
          className={`font-medium text-left hover:opacity-80 ${
            isError ? "text-red-400" : "text-emerald-400"
          }`}
        >
          {expanded ? "▼" : "▶"}{" "}
          {isError ? "Échec brouillon IMAP" : `Brouillon créé (${folder})`}
        </button>
        <div className="text-alf-muted whitespace-nowrap">
          {formatTime(action.timestamp)}
        </div>
      </div>

      {!expanded && (
        <div className="italic text-alf-muted">
          {destinataire} — {sujet}
        </div>
      )}

      {expanded && (
        <>
          <div className="text-alf-muted mb-2 space-y-0.5">
            <div>
              Compte : <span className="font-medium text-alf-text">{compte}</span>{" "}
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                Draft-First
              </span>
            </div>
            <div>
              Vers : <span className="font-medium text-alf-text">{destinataire}</span>
            </div>
            <div>
              Sujet : <span className="font-medium text-alf-text">{sujet}</span>
            </div>
          </div>

          {corps && (
            <div className="p-2 mb-2 overflow-y-auto border rounded bg-alf-panel border-alf-border/50 max-h-48">
              <pre className="font-sans text-xs leading-relaxed break-words whitespace-pre-wrap text-alf-text/80">
                {corps}
              </pre>
            </div>
          )}

          <div
            className={`rounded p-2 text-[11px] ${
              isError
                ? "text-red-300 bg-red-950/40 font-mono"
                : "text-emerald-300 bg-emerald-950/40"
            }`}
          >
            {isError
              ? action.result
              : parsed?.notification ||
                `Brouillon enregistré dans ${folder}. Prêt à relire et envoyer dans Thunderbird.`}
          </div>
        </>
      )}
    </div>
  );
}
