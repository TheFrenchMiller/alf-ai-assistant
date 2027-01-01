import { useState } from "react";

const FEEDBACK_URL = "https://alf-feedback.thefrenchmiller.workers.dev/feedback";
const APP_VERSION = __APP_VERSION__;

interface FeedbackModalProps {
  onClose: () => void;
}

export default function FeedbackModal({ onClose }: FeedbackModalProps) {
  const [type, setType] = useState<"bug" | "idea" | "question">("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = message.trim();
    if (cleaned.length < 3) {
      setErrMsg("Écris quelques mots avant d'envoyer.");
      return;
    }
    setSending(true);
    setErrMsg("");
    try {
      const res = await fetch(FEEDBACK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          message: cleaned,
          email: email.trim() || undefined,
          version: APP_VERSION,
          platform: "windows-x86_64",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Envoi impossible.");
      }
      setDone(true);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Erreur réseau.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl border border-alf-border bg-alf-panel shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-alf-border">
          <div>
            <h3 className="text-sm font-bold text-alf-text">Retour / Signaler un bug</h3>
            <p className="text-[11px] text-alf-muted">
              Envoie uniquement ton message et la version ({APP_VERSION}) — aucune donnée locale.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-alf-muted hover:text-alf-text px-2 py-1 text-sm"
          >
            ✕
          </button>
        </div>

        {done ? (
          <div className="p-5 space-y-3 text-center text-xs">
            <div className="text-emerald-400 font-bold text-sm">Merci pour ton retour !</div>
            <p className="text-alf-muted">Ton message a bien été enregistré pour la prochaine mise à jour.</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md bg-alf-cta text-white font-semibold"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
            <div className="flex gap-1.5">
              {(
                [
                  { id: "bug", label: "Bug" },
                  { id: "idea", label: "Idée" },
                  { id: "question", label: "Question" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={`flex-1 py-1.5 rounded-md border font-medium ${
                    type === opt.id
                      ? "border-alf-accent bg-alf-accent/20 text-alf-text"
                      : "border-alf-border text-alf-muted hover:text-alf-text"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Décris le bug, l'idée ou ta question..."
              className="w-full p-2.5 rounded-md border border-alf-border bg-alf-bg text-alf-text focus:outline-none focus:border-alf-accent"
            />

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ton email (optionnel, si tu veux une réponse)"
              className="w-full px-2.5 py-1.5 rounded-md border border-alf-border bg-alf-bg text-alf-text focus:outline-none focus:border-alf-accent"
            />

            {errMsg && <div className="text-alf-danger font-medium">{errMsg}</div>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-alf-border text-alf-muted"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={sending}
                className="px-3 py-1.5 rounded-md bg-alf-cta text-white font-semibold disabled:opacity-50"
              >
                {sending ? "Envoi…" : "Envoyer"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
