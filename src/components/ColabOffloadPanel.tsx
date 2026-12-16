import { useState } from "react";
import type { AlfMode } from "../types";

interface ColabOffloadPanelProps {
  onClose: () => void;
  onAskAlf: (prompt: string, mode: AlfMode) => void;
}

export default function ColabOffloadPanel({
  onClose,
  onAskAlf,
}: ColabOffloadPanelProps) {
  const [sessionId, setSessionId] = useState("");
  const [inputFolder, setInputFolder] = useState("");
  const [blendPath, setBlendPath] = useState("");
  const [ollamaGpu, setOllamaGpu] = useState<"L4" | "T4">("L4");

  function launch(prompt: string, mode: AlfMode = "dev") {
    onAskAlf(prompt, mode);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl border border-cyan-500/40 bg-alf-panel shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-alf-border bg-gradient-to-r from-cyan-950/60 via-alf-panel to-sky-950/20">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-alf-text">
                ⚡ Colab Offload
              </span>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/30">
                GPU · Transcription · 3D
              </span>
            </div>
            <p className="text-xs text-alf-muted mt-0.5">
              Pilote tes sessions GPU Google Colab (plugin MCP{" "}
              <code className="font-mono text-[11px] text-cyan-300">
                colab-offload
              </code>
              ) pour le Client Studio, le dev ou la production média.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-white hover:bg-alf-border transition-colors"
          >
            ✕ Fermer
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Row 1 : Monitoring & Contrôle */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
              <div>
                <div className="text-xs font-semibold text-alf-text">
                  Solde CU & sessions actives
                </div>
                <div className="text-[11px] text-alf-muted mt-0.5">
                  Vérifie tes unités de calcul (CU), estimation USD et GPU en
                  cours via <code className="font-mono">colab_usage</code> /{" "}
                  <code className="font-mono">colab_sessions</code>.
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    launch(
                      "Utilise colab_usage et colab_sessions pour afficher mon solde Google Colab en CU (avec estimation USD) et la liste des sessions GPU actives."
                    )
                  }
                  className="text-xs px-3 py-1.5 rounded-md border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors"
                >
                  📊 Solde & sessions
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launch(
                      "Lance colab_gpu_speed_test pour vérifier la disponibilité et la vitesse d'un GPU T4 puis arrêter automatiquement la session."
                    )
                  }
                  className="text-xs px-3 py-1.5 rounded-md border border-alf-border bg-alf-panel text-alf-text hover:border-cyan-400/60 transition-colors"
                >
                  🧪 Test T4 rapide
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
              <div>
                <div className="text-xs font-semibold text-alf-text">
                  Arrêt d’urgence session GPU
                </div>
                <div className="text-[11px] text-alf-muted mt-0.5">
                  Stoppe immédiatement une session active via{" "}
                  <code className="font-mono">colab_stop</code>.
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                  placeholder="ID session (optionnel)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    launch(
                      sessionId.trim()
                        ? `Arrête immédiatement la session Google Colab "${sessionId.trim()}" avec colab_stop.`
                        : "Liste mes sessions actives avec colab_sessions et arrête-les immédiatement avec colab_stop si nécessaire."
                    )
                  }
                  className="shrink-0 text-xs px-3 py-1.5 rounded-md border border-rose-500/50 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50 transition-colors"
                >
                  ⏹ Arrêter
                </button>
              </div>
            </div>
          </div>

          {/* Row 2 : Production Média & 3D */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-alf-text">
                    Transcription Batch Whisper → .srt
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Validation
                  </span>
                </div>
                <div className="text-[11px] text-alf-muted mt-0.5">
                  Transcrit un lot audio/vidéo avec Whisper{" "}
                  <code className="font-mono">large-v3-turbo</code> puis arrêt
                  auto (<code className="font-mono">colab_transcribe_batch</code>
                  ).
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputFolder}
                  onChange={(e) => setInputFolder(e.target.value)}
                  placeholder="Dossier source (optionnel)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    launch(
                      inputFolder.trim()
                        ? `Lance une transcription batch Whisper large-v3-turbo avec colab_transcribe_batch sur le dossier "${inputFolder.trim()}" (sortie .srt + batch_receipt.json, arrêt auto GPU).`
                        : "Prépare et lance une transcription batch Whisper large-v3-turbo avec colab_transcribe_batch (demande-moi d'abord de confirmer le dossier source si besoin)."
                    )
                  }
                  className="shrink-0 text-xs px-3 py-1.5 rounded-md border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors"
                >
                  🎙 Transcrire
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-alf-text">
                    Rendu 3D Blender headless
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Validation
                  </span>
                </div>
                <div className="text-[11px] text-alf-muted mt-0.5">
                  Rendu Cycles sur GPU Colab (T4 → repli L4) puis arrêt auto (
                  <code className="font-mono">colab_render_blender</code>).
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={blendPath}
                  onChange={(e) => setBlendPath(e.target.value)}
                  placeholder="Chemin fichier .blend (optionnel)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    launch(
                      blendPath.trim()
                        ? `Lance un rendu 3D Blender Cycles headless avec colab_render_blender pour "${blendPath.trim()}" avec arrêt auto GPU.`
                        : "Lance un rendu 3D Blender Cycles headless avec colab_render_blender (demande-moi le chemin .blend et la plage d'images si nécessaire)."
                    )
                  }
                  className="shrink-0 text-xs px-3 py-1.5 rounded-md border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors"
                >
                  🎬 Rendre
                </button>
              </div>
            </div>
          </div>

          {/* Row 3 : Tunnel Ollama */}
          <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-alf-text">
                  Session Ollama GPU temporaire (tunnel SSH)
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Validation
                </span>
              </div>
              <div className="text-[11px] text-alf-muted mt-0.5">
                Démarre Ollama sur Colab avec{" "}
                <code className="font-mono">--keep</code> pour exposer un modèle
                distant sur <code className="font-mono">127.0.0.1:11435</code> (
                <code className="font-mono">colab_start_ollama</code>).
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={ollamaGpu}
                onChange={(e) => setOllamaGpu(e.target.value as "L4" | "T4")}
                className="px-2.5 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-cyan-400"
              >
                <option value="L4">GPU L4</option>
                <option value="T4">GPU T4</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  launch(
                    `Démarre une session Ollama temporaire sur Google Colab avec colab_start_ollama sur GPU ${ollamaGpu} pour le tunnel local 127.0.0.1:11435.`
                  )
                }
                className="text-xs px-3 py-1.5 rounded-md border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors"
              >
                🚀 Démarrer Ollama
              </button>
            </div>
          </div>

          <div className="text-[11px] text-alf-muted px-1">
            Les actions marquées{" "}
            <span className="text-amber-300 font-medium">Validation</span>{" "}
            consomment des unités de calcul Colab et demandent une confirmation
            humaine avant exécution.
          </div>
        </div>
      </div>
    </div>
  );
}
