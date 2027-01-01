import { useEffect, useState } from "react";

interface JarvisBriefingData {
  ok: boolean;
  generatedAt: string;
  demoMode?: boolean;
  counts: {
    repliedProspects: number;
    dueFollowups: number;
    draftsWaiting: number;
    priorityDossiers: number;
    unreadEmails: number;
    memoriesCount: number;
    mcpConnected: number;
    mcpTotal: number;
  };
  offlineServers: string[];
  activeNotes: Array<{ id: number; category: string; content: string }>;
}

interface MorningBriefingCardProps {
  onOpenCrm: () => void;
  onAskAlf: (prompt: string) => void;
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function MorningBriefingCard({
  onOpenCrm,
  onAskAlf,
}: MorningBriefingCardProps) {
  const storageKey = "alf_briefing_dismissed_day";
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === getTodayKey();
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<JarvisBriefingData | null>(null);

  const apiBase =
    (import.meta.env.VITE_API_BASE as string | undefined) || "http://127.0.0.1:3001";

  async function loadBriefing() {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/jarvis/briefing`);
      if (!res.ok) return;
      const json = (await res.json()) as JarvisBriefingData;
      if (json.ok) setData(json);
    } catch {
      // silent: card stays hidden if backend is still starting
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!dismissed) {
      void loadBriefing();
    }
  }, [dismissed]);

  if (dismissed || !data) return null;

  const { counts, offlineServers, activeNotes } = data;
  const totalAttention =
    counts.repliedProspects + counts.dueFollowups + counts.priorityDossiers + counts.unreadEmails;

  return (
    <div className="mx-4 mt-3 mb-1 rounded-xl border border-alf-border bg-alf-panel/70 px-4 py-3 text-xs text-alf-text shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          <span>Briefing du jour</span>
          <span className="rounded-full bg-alf-surface px-2 py-0.5 text-[11px] font-normal text-alf-muted">
            {totalAttention > 0 ? `${totalAttention} point(s) à voir` : "RAS"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadBriefing()}
            disabled={loading}
            className="text-[11px] text-alf-muted hover:text-alf-text disabled:opacity-50"
          >
            {loading ? "..." : "Actualiser"}
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(storageKey, getTodayKey());
              } catch {
                // ignore
              }
              setDismissed(true);
            }}
            className="text-[11px] text-alf-muted hover:text-alf-text"
            title="Masquer jusqu'à demain"
          >
            Masquer
          </button>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-lg border border-alf-border/60 bg-alf-bg/60 px-2.5 py-1.5">
          <div className="text-[10px] text-alf-muted">Réponses prospects</div>
          <div className="text-sm font-semibold">{counts.repliedProspects}</div>
        </div>
        <div className="rounded-lg border border-alf-border/60 bg-alf-bg/60 px-2.5 py-1.5">
          <div className="text-[10px] text-alf-muted">Relances dues</div>
          <div className="text-sm font-semibold">{counts.dueFollowups}</div>
        </div>
        <div className="rounded-lg border border-alf-border/60 bg-alf-bg/60 px-2.5 py-1.5">
          <div className="text-[10px] text-alf-muted">Dossiers prioritaires</div>
          <div className="text-sm font-semibold">{counts.priorityDossiers}</div>
        </div>
        <div className="rounded-lg border border-alf-border/60 bg-alf-bg/60 px-2.5 py-1.5">
          <div className="text-[10px] text-alf-muted">Emails non lus</div>
          <div className="text-sm font-semibold">{counts.unreadEmails}</div>
        </div>
        <div className="rounded-lg border border-alf-border/60 bg-alf-bg/60 px-2.5 py-1.5">
          <div className="text-[10px] text-alf-muted">MCP / Mémoire</div>
          <div className="text-sm font-semibold">
            {counts.mcpConnected}/{counts.mcpTotal} · {counts.memoriesCount}
          </div>
        </div>
      </div>

      {offlineServers.length > 0 && (
        <div className="mt-2 text-[11px] text-amber-400">
          Serveurs MCP en veille / arrêtés : {offlineServers.join(", ")}
        </div>
      )}

      {!data.demoMode && activeNotes.length > 0 && (
        <div className="mt-2 space-y-0.5 text-[11px] text-alf-muted">
          {activeNotes.map((n) => (
            <div key={n.id} className="truncate">
              • <span className="text-alf-text/80">{n.category}</span> : {n.content.replace(/\*\*/g, "")}
            </div>
          ))}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpenCrm}
          className="rounded-md border border-alf-border bg-alf-surface px-2.5 py-1 text-[11px] hover:border-alf-accent"
        >
          Ouvrir le CRM
        </button>
        <button
          type="button"
          onClick={() =>
            onAskAlf(
              "Fais-moi une synthèse courte de mon briefing du jour (réponses prospects, relances dues, dossiers prioritaires et emails non lus) et propose les brouillons à valider sans rien envoyer."
            )
          }
          className="rounded-md border border-alf-accent/50 bg-alf-accent/15 px-2.5 py-1 text-[11px] font-medium text-alf-text hover:bg-alf-accent/25"
        >
          Demander une synthèse à Alf
        </button>
      </div>
    </div>
  );
}
