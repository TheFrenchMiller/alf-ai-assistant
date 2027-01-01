import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export default function UpdateBanner() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await check();
        if (active && res) {
          setUpdate(res);
        }
      } catch {
        // Offline or dev mode — stay silent
      }
    }, 2500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (!update || dismissed) return null;

  async function handleInstall() {
    if (!update || installing) return;
    setInstalling(true);
    setErrMsg("");
    try {
      try {
        await invoke("prepare_for_update");
      } catch {
        // Ignore outside Tauri
      }
      let total = 0;
      let downloaded = 0;
      await update.downloadAndInstall((ev) => {
        if (ev.event === "Started") {
          total = ev.data.contentLength || 0;
          setProgress(0);
        } else if (ev.event === "Progress") {
          downloaded += ev.data.chunkLength || 0;
          if (total > 0) {
            setProgress(Math.min(100, Math.round((downloaded / total) * 100)));
          }
        } else if (ev.event === "Finished") {
          setProgress(100);
        }
      });
      await relaunch();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Échec de la mise à jour.");
      setInstalling(false);
    }
  }

  return (
    <div className="px-4 py-2 border-b border-alf-accent/50 bg-alf-accent/15 text-xs flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="px-2 py-0.5 rounded-full bg-alf-accent text-white font-bold text-[10px]">
          MISE À JOUR
        </span>
        <span className="font-semibold text-alf-text">
          Alf {update.version} est disponible
        </span>
        {update.body && (
          <span className="text-alf-muted truncate max-w-lg" title={update.body}>
            — {update.body}
          </span>
        )}
        {errMsg && <span className="text-alf-danger font-medium">{errMsg}</span>}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleInstall()}
          className="px-3 py-1 rounded-md bg-alf-cta text-white font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {installing
            ? progress !== null
              ? `Téléchargement ${progress}%…`
              : "Installation…"
            : "Installer et redémarrer"}
        </button>
        {!installing && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="px-2 py-1 rounded border border-alf-border text-alf-muted hover:text-alf-text"
          >
            Plus tard
          </button>
        )}
      </div>
    </div>
  );
}
