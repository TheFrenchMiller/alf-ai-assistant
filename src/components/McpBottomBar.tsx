import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import type { UiLang } from "../i18n";

export interface McpServerItem {
  id: string;
  connected: boolean;
  toolCount: number;
  group?: string;
  disabled?: boolean;
  error?: string;
}

interface McpBottomBarProps {
  serverStatus: McpServerItem[];
  lang?: UiLang;
}

/**
 * Barre horizontale minimaliste et épurée en bas de l'application.
 * Surélève visuellement la colonne de droite (liste MCP) et annonce les mises à jour
 * disponibles sans décaler le haut de l'interface.
 */
export default function McpBottomBar({ serverStatus, lang = "fr" }: McpBottomBarProps) {
  const [update, setUpdate] = useState<Update | null>(null);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await check();
        if (active && res) setUpdate(res);
      } catch {
        // Offline or dev mode — stay quiet
      }
    }, 2500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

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
      setErrMsg(err instanceof Error ? err.message : "Échec mise à jour.");
      setInstalling(false);
    }
  }

  const activeCount = serverStatus.filter((s) => s.connected && !s.disabled).length;
  const totalTools = serverStatus.reduce(
    (acc, s) => acc + (s.connected && !s.disabled ? s.toolCount : 0),
    0
  );

  return (
    <div className="w-full h-10 shrink-0 px-4 flex items-center justify-between gap-3 border-t border-alf-border bg-alf-panel/85 text-[11px] text-alf-muted">
      <div className="flex items-center gap-2 shrink-0">
        <span
          className="inline-block w-1.5 h-1.5 rounded-full"
          style={{ background: activeCount > 0 ? "#4dffb8" : "#64748b" }}
        />
        <span className="font-medium text-alf-text/80">Alf</span>
        <span className="opacity-60 font-mono">{__APP_VERSION__}</span>
      </div>

      {/* Zone centrale : annonce sobre de mise à jour (sinon vide & épurée) */}
      <div className="flex-1 flex items-center justify-center min-w-0">
        {update && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-alf-accent shrink-0" />
            <span className="text-alf-text font-medium truncate">
              {lang === "en"
                ? `Alf ${update.version} available`
                : `Alf ${update.version} disponible`}
            </span>
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstall()}
              className="shrink-0 px-2.5 py-0.5 rounded bg-alf-cta text-white text-[10px] font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {installing
                ? progress !== null
                  ? `${progress}%…`
                  : lang === "en"
                    ? "Installing…"
                    : "Installation…"
                : lang === "en"
                  ? "Update & restart"
                  : "Installer et redémarrer"}
            </button>
            {errMsg && <span className="text-alf-danger text-[10px] truncate">{errMsg}</span>}
          </div>
        )}
      </div>

      <div className="font-mono text-[10px] opacity-75 shrink-0">
        {serverStatus.length > 0
          ? `${activeCount}/${serverStatus.length} MCP · ${totalTools} ${lang === "en" ? "tools" : "outils"}`
          : lang === "en"
            ? "Standalone"
            : "Mode autonome"}
      </div>
    </div>
  );
}
