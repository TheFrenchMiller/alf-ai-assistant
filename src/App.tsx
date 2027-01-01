import { useEffect, useRef, useState } from "react";
import Avatar from "./components/Avatar";
import Sidebar from "./components/Sidebar";
import ChatPanel from "./components/ChatPanel";
import ActionPanel from "./components/ActionPanel";
import CrmPanel from "./components/CrmPanel";
import MorningBriefingCard from "./components/MorningBriefingCard";
import ReportingPanel from "./components/ReportingPanel";
import ColabOffloadPanel from "./components/ColabOffloadPanel";
import PressRelationsPanel from "./components/PressRelationsPanel";
import TeamProfilesPanel from "./components/TeamProfilesPanel";
import McpBottomBar from "./components/McpBottomBar";
import MemoryModal from "./components/MemoryModal";
import {
  SETTINGS_TABS,
  SettingsExtraTab,
  type SettingsTab,
} from "./components/SettingsExtraTab";
import {
  getStatus,
  getTools,
  sendMessage,
  executeAction,
  rejectAction,
  setApiKey,
  toggleDemoMode,
  getMemory,
  saveMemory,
  appendMemoryNote,
  getRadarStatus,
  getAutostartStatus,
  setAutostartEnabled,
  getGoogleWorkspaceStatus,
  getGoogleOAuthUrl,
  openExternalUrl,
  getReportingClients,
  getHardwareTelemetry,
  getLlmConfig,
  setLlmConfig,
  getProfilesStateApi,
} from "./api";
import type { AlfModuleId, HardwareTelemetry, LocalLlmProbeResult, ProfilesState, ToolDefinition } from "./api";
import type {
  AgentState,
  AlfMode,
  AlfNotification,
  ChatMessage,
  Domain,
  PendingAction,
  Action,
} from "./types";

const NEURAL_VOICES = [
  { id: "default", label: "Par défaut (.env / voix clonée locale)" },
  { id: "javert", label: "Javert (Masculine posée)" },
  { id: "marius", label: "Marius (Masculine dynamique)" },
  { id: "estelle", label: "Estelle (Féminine douce)" },
  { id: "alba", label: "Alba (Féminine claire)" },
  { id: "cosette", label: "Cosette (Féminine naturelle)" },
  { id: "fantine", label: "Fantine (Féminine chaleureuse)" },
  { id: "eponine", label: "Éponine (Féminine expressive)" },
  { id: "azelma", label: "Azelma (Féminine vive)" },
];

import { useSpeech, type VoiceEngine } from "./hooks/useSpeech";
import { useBackend } from "./hooks/useBackend";
import { UI_TEXT, type UiLang } from "./i18n";

function cleanForSpeech(text: string): string {
  const isLongStructured =
    text.length > 450 && (text.includes("### ") || text.split("\n").length > 6);

  const source = isLongStructured
    ? `${text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#") && !l.startsWith("-"))
        .slice(0, 2)
        .join(" ")
        .slice(0, 280)}. Le détail complet est affiché à l'écran.`
    : text;

  return source
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, "")
    .replace(/[\u{2600}-\u{26FF}]/gu, "")
    .replace(/[\u{2700}-\u{27BF}]/gu, "")
    .replace(/\//g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function App() {
  const [agentState, setAgentState] = useState<AgentState>("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allActions, setAllActions] = useState<Action[]>([]);
  const [allPendingActions, setAllPendingActions] = useState<PendingAction[]>([]);
  const [executedPendingMap, setExecutedPendingMap] = useState<
    Record<string, Action>
  >({});
  const [rejectedPendingIds, setRejectedPendingIds] = useState<Set<string>>(
    () => new Set()
  );
  const [inFlightPendingIds, setInFlightPendingIds] = useState<Set<string>>(
    () => new Set()
  );
  const [tools, setTools] = useState<ToolDefinition[]>([]);
  const [serverStatus, setServerStatus] = useState<
    { id: string; connected: boolean; toolCount: number }[]
  >([]);
  const [activeDomain, setActiveDomain] = useState<Domain | "all">("all");
  const [activeMode, setActiveMode] = useState<AlfMode>("general");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [quickVoiceTrigger, setQuickVoiceTrigger] = useState(0);
  const conversationalVoiceRef = useRef(false);
  const wasSpeakingRef = useRef(false);
  const [focusMode, setFocusMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("alf_focus_mode") === "1";
    } catch {
      return false;
    }
  });
  const [uiLang, setUiLang] = useState<UiLang>(() => {
    try {
      const saved = localStorage.getItem("alf_ui_lang");
      return saved === "en" ? "en" : "fr";
    } catch {
      return "fr";
    }
  });
  function handleChangeLang(next: UiLang) {
    setUiLang(next);
    try {
      localStorage.setItem("alf_ui_lang", next);
    } catch {
      // ignore
    }
  }
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngine>(() => {
    try {
      const saved = localStorage.getItem("alf_voice_engine");
      return saved === "instant" ? "instant" : "neural";
    } catch {
      return "neural";
    }
  });
  const [neuralVoice, setNeuralVoice] = useState<string>(() => {
    try {
      return localStorage.getItem("alf_neural_voice") || "default";
    } catch {
      return "default";
    }
  });
  const [browserVoiceName, setBrowserVoiceName] = useState<string>(() => {
    try {
      return localStorage.getItem("alf_browser_voice") || "";
    } catch {
      return "";
    }
  });

  // Mode démo et configuration clé API
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("ia");
  const [activeWorkspace, setActiveWorkspace] = useState<"chat" | "reporting" | "crm" | "press" | "colab" | "accounts">("chat");
  const [profilesState, setProfilesState] = useState<ProfilesState>({
    initialized: false,
    active_profile_id: null,
    active_profile: null,
    organization_brand: {
      name: "",
      tagline: "",
      mission: "",
      values: [],
      editorial_guidelines: "",
      forbidden_words: [],
      updated_at: "",
    },
    profiles: [],
    modules: [],
  });

  function canAccessModule(mod: AlfModuleId): boolean {
    if (!profilesState.initialized || !profilesState.active_profile) return true;
    if (profilesState.active_profile.role === "admin") return true;
    const allowed = profilesState.active_profile.permissions?.allowed_modules || [];
    return allowed.includes("*") || allowed.includes(mod);
  }
  const [actionsExpanded, setActionsExpanded] = useState(false);
  const [pendingCsvBadge, setPendingCsvBadge] = useState(0);
  const [notifications, setNotifications] = useState<AlfNotification[]>([]);
  const [newSignalsBadge, setNewSignalsBadge] = useState(0);
  const [autostartEnabled, setAutostartState] = useState(false);
  const [autostartTargetExists, setAutostartTargetExists] = useState(true);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleHasCreds, setGoogleHasCreds] = useState(false);
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false);
  const [memoryContent, setMemoryContent] = useState<string>("");
  const [memoryFeedback, setMemoryFeedback] = useState<string | null>(null);
  const [savingMemory, setSavingMemory] = useState(false);
  const [quickMemoryNote, setQuickMemoryNote] = useState("");
  const [quickMemoryCat, setQuickMemoryCat] = useState<
    "journal" | "directives" | "ecosysteme" | "jalons"
  >("journal");
  const [keyInput, setKeyInput] = useState("");
  const [configFeedback, setConfigFeedback] = useState<string | null>(null);
  const [hardwareInfo, setHardwareInfo] = useState<HardwareTelemetry | null>(null);
  const [llmProvider, setLlmProvider] = useState<"gemini" | "local">("gemini");
  const [localBaseUrl, setLocalBaseUrl] = useState("http://localhost:11434");
  const [localModel, setLocalModel] = useState("qwen2.5:14b");
  const [localProbe, setLocalProbe] = useState<LocalLlmProbeResult | null>(null);
  const [probingLocal, setProbingLocal] = useState(false);
  const [switchingLlm, setSwitchingLlm] = useState(false);

  const { status: backendStatus, error: backendError } = useBackend();

  const {
    isSupported: voiceSupported,
    isSpeaking,
    speak,
    enqueue,
    stop,
    availableVoices,
  } = useSpeech({
    lang: uiLang === "en" ? "en-US" : "fr-FR",
    rate: 1.0,
    pitch: 1.0,
    engine: voiceEngine,
    neuralVoice,
    voiceName: browserVoiceName || undefined,
  });

  async function refreshServerState() {
    try {
      const status = await getStatus();
      setServerStatus(status.servers);
      if (typeof status.demoMode === "boolean") {
        setIsDemoMode(status.demoMode);
      }
      setHasApiKey(Boolean(status.hasApiKey));

      const toolsRes = await getTools();
      setTools(toolsRes.all);
    } catch {
      setError(
        "Impossible de contacter l'orchestrateur. Vérifie que le backend tourne bien sur le port 3001."
      );
      setAgentState("error");
    }
  }

  useEffect(() => {
    if (backendStatus !== "ready") return;
    refreshServerState();

    // Charge l'état du démarrage Windows et de Google Workspace
    getAutostartStatus()
      .then((res) => {
        setAutostartState(res.enabled);
        setAutostartTargetExists(res.targetExists);
      })
      .catch(() => {});

    getGoogleWorkspaceStatus()
      .then((res) => {
        setGoogleConnected(res.connected);
        setGoogleHasCreds(res.hasCredentials);
      })
      .catch(() => {});

    getReportingClients()
      .then((res) => {
        const ready = (res.clients || []).filter(
          (c) => !c.archived && (c.pending_csv_count > 0 || c.billing_due)
        ).length;
        setPendingCsvBadge(ready);
      })
      .catch(() => {});

    getHardwareTelemetry()
      .then((hw) => setHardwareInfo(hw))
      .catch(() => {});

    getProfilesStateApi()
      .then((ps) => setProfilesState(ps))
      .catch(() => {});

    getLlmConfig()
      .then((cfg) => {
        setLlmProvider(cfg.provider);
        setLocalBaseUrl(cfg.localBaseUrl);
        setLocalModel(cfg.localModel);
        setLocalProbe(cfg.probe);
      })
      .catch(() => {});

    // Surveille la veille matinale autonome lancée au démarrage
    let stopped = false;
    let notifiedRunId: number | null = null;

    async function checkMorningRadar(attempt: number) {
      if (stopped) return;
      try {
        const st = await getRadarStatus();
        setNewSignalsBadge(st.new_signals_count || 0);

        if (
          st.last_run &&
          st.last_run.status === "DONE" &&
          st.last_run.id !== notifiedRunId &&
          st.last_run.new_signals > 0 &&
          st.ran_today
        ) {
          notifiedRunId = st.last_run.id;
          pushNotification(
            "📡 Veille matinale terminée",
            `${st.last_run.new_signals} signal(s) détecté(s) et ${st.last_run.new_prospects} nouveau(x) prospect(s) ajoutés dans Pipeline & Dossiers.`,
            "success"
          );
          return;
        }

        if (st.is_running || attempt < 4) {
          setTimeout(() => checkMorningRadar(attempt + 1), 5000);
        }
      } catch {
        // ignore if prospection server not connected
      }
    }

    const startTimer = setTimeout(() => checkMorningRadar(0), 7500);
    return () => {
      stopped = true;
      clearTimeout(startTimer);
    };
  }, [backendStatus]);

  async function handleOpenMemory() {
    setMemoryFeedback(null);
    try {
      const res = await getMemory();
      setMemoryContent(res.memory || "");
    } catch {
      setMemoryContent("Mémoire persistante active sur disque (MEMOIRE_ALF.md).");
    }
    setShowMemoryModal(true);
  }

  async function handleSaveMemory() {
    setSavingMemory(true);
    setMemoryFeedback(null);
    try {
      await saveMemory(memoryContent);
      setMemoryFeedback("Mémoire enregistrée et rechargée pour les prochains échanges.");
      setTimeout(() => setMemoryFeedback(null), 2500);
    } catch (err) {
      setMemoryFeedback(
        err instanceof Error ? err.message : "Erreur lors de la sauvegarde."
      );
    } finally {
      setSavingMemory(false);
    }
  }

  async function handleQuickAppendMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!quickMemoryNote.trim()) return;
    setSavingMemory(true);
    setMemoryFeedback(null);
    try {
      const res = await appendMemoryNote(quickMemoryNote.trim(), quickMemoryCat);
      setMemoryContent(res.memory);
      setQuickMemoryNote("");
      setMemoryFeedback(
        res.duplicate
          ? "Cette note figure déjà dans la mémoire."
          : `Entrée datée ajoutée : ${res.entry}`
      );
      setTimeout(() => setMemoryFeedback(null), 3500);
    } catch (err) {
      setMemoryFeedback(
        err instanceof Error ? err.message : "Erreur lors de l'ajout."
      );
    } finally {
      setSavingMemory(false);
    }
  }

  function pushNotification(
    title: string,
    message: string,
    variant: "success" | "info" | "warning" = "success"
  ) {
    // Mode Focus : filtre les alertes non critiques (garde les warnings)
    if (focusMode && variant !== "warning") return;
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setNotifications((prev) => [...prev.slice(-3), { id, title, message, variant }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 9000);
  }

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen("alf://quick-voice", () => {
          stop();
          conversationalVoiceRef.current = true;
          setActiveWorkspace("chat");
          setQuickVoiceTrigger((n) => n + 1);
          setTimeout(() => {
            const input = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
              'textarea, input[type="text"]'
            );
            input?.focus();
          }, 80);
        })
      )
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Hors environnement Tauri (navigateur) : ignoré
      });
    return () => {
      if (unlisten) unlisten();
    };
  }, [stop]);

  function dismissNotification(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  async function handleSelectConversation(id: string) {
    try {
      const res = await fetch(`http://127.0.0.1:3001/conversations/${encodeURIComponent(id)}`);
      if (!res.ok) return;
      const data = await res.json();
      const conv = data.conversation;
      if (!conv) return;
      const loaded: ChatMessage[] = Array.isArray(conv.messages)
        ? conv.messages.map((m: { role: string; content: string; timestamp: number }, idx: number) => ({
            id: `hist-${conv.id}-${idx}-${m.timestamp}`,
            role: m.role === "user" ? "user" : "agent",
            content: m.content,
            timestamp: m.timestamp,
          }))
        : [];
      setConversationId(conv.id);
      setMessages(loaded);
      if (conv.mode) setActiveMode(conv.mode as AlfMode);
      setActiveWorkspace("chat");
    } catch {
      // ignore
    }
  }

  function handleNewConversation() {
    setConversationId(undefined);
    setMessages([]);
    setActiveWorkspace("chat");
  }

  async function handleSend(prompt: string, overrideMode?: AlfMode) {
    stop();
    const effectiveMode = overrideMode || activeMode;
    if (overrideMode && overrideMode !== activeMode) {
      setActiveMode(overrideMode);
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setAgentState("thinking");
    setError(null);

    try {
      const streamMsgId = `agent-${Date.now()}`;
      let streamedText = "";
      let streamBubbleAdded = false;
      let res: Awaited<ReturnType<typeof sendMessage>> | null = null;
      let spokenCursor = 0;
      let streamedVoiceUsed = false;

      // Barge-in : interrompt immédiatement toute lecture TTS en cours
      stop();

      try {
        const apiBase =
          (import.meta.env.VITE_API_BASE as string | undefined) || "http://localhost:3001";
        const streamResp = await fetch(`${apiBase}/chat/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, conversationId, mode: effectiveMode }),
        });

        if (streamResp.ok && streamResp.body) {
          const reader = streamResp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n\n");
            buffer = lines.pop() || "";

            for (const block of lines) {
              const line = block.trim();
              if (!line.startsWith("data:")) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;
              try {
                const ev = JSON.parse(jsonStr) as {
                  type?: string;
                  text?: string;
                  response?: Awaited<ReturnType<typeof sendMessage>>;
                };
                if (ev.type === "delta" && ev.text) {
                  streamedText += ev.text;
                  // Voix streaming phrase par phrase (désactivée en Mode Focus)
                  if (voiceEnabled && !focusMode) {
                    const pendingSpeech = streamedText.slice(spokenCursor);
                    const sentenceEnd = pendingSpeech.search(/[.!?]\s/);
                    if (sentenceEnd !== -1) {
                      const sentence = pendingSpeech.slice(0, sentenceEnd + 1);
                      spokenCursor += sentenceEnd + 1;
                      const clean = cleanForSpeech(sentence);
                      if (clean.length >= 12) {
                        streamedVoiceUsed = true;
                        enqueue(clean);
                      }
                    }
                  }
                  if (!streamBubbleAdded) {
                    streamBubbleAdded = true;
                    setAgentState("speaking");
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: streamMsgId,
                        role: "agent",
                        content: streamedText,
                        timestamp: Date.now(),
                      },
                    ]);
                  } else {
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === streamMsgId ? { ...m, content: streamedText } : m
                      )
                    );
                  }
                } else if (ev.type === "done" && ev.response) {
                  res = ev.response;
                }
              } catch {
                // Ignore malformed SSE chunk
              }
            }
          }
        }
      } catch {
        // Fallback to classic /chat below
      }

      if (!res) {
        res = await sendMessage(prompt, conversationId, effectiveMode);
      }

      if (res.error) {
        setError(res.error);
        setAgentState("error");
        const errorMsg: ChatMessage = {
          id: streamMsgId,
          role: "agent",
          content: `Erreur : ${res.error}`,
          timestamp: Date.now(),
        };
        setMessages((prev) =>
          streamBubbleAdded
            ? prev.map((m) => (m.id === streamMsgId ? errorMsg : m))
            : [...prev, errorMsg]
        );
        return;
      }

      setConversationId(res.conversationId);
      setHistoryRefreshKey((k) => k + 1);
      setAgentState("speaking");

      const agentMsg: ChatMessage = {
        id: streamMsgId,
        role: "agent",
        content: res.response || streamedText,
        timestamp: Date.now(),
        actions: res.actions,
        pendingActions: res.pendingActions,
      };
      setMessages((prev) =>
        streamBubbleAdded
          ? prev.map((m) => (m.id === streamMsgId ? agentMsg : m))
          : [...prev, agentMsg]
      );

      if (res.actions && res.actions.length > 0) {
        setAllActions((prev) => [...prev, ...res.actions]);

        // Déclenche une notification visuelle dans Alf dès qu'un brouillon IMAP est créé ou qu'une réponse est détectée
        for (const act of res.actions) {
          if (act.toolName === "create_imap_draft") {
            if (
              act.result.startsWith("Erreur") ||
              act.result.startsWith("ERREUR")
            ) {
              pushNotification("Échec brouillon IMAP", act.result, "warning");
            } else {
              try {
                const parsed = JSON.parse(act.result);
                pushNotification(
                  `📩 Brouillon créé (${parsed.folder || "Drafts"})`,
                  `${parsed.destinataire || ""} — ${parsed.sujet || "Prêt dans Thunderbird"}`,
                  "success"
                );
              } catch {
                pushNotification(
                  "📩 Brouillon IMAP créé",
                  "Le brouillon est prêt dans Thunderbird.",
                  "success"
                );
              }
            }
          } else if (
            act.toolName === "sync_imap_activity" &&
            !act.result.startsWith("Erreur")
          ) {
            try {
              const parsed = JSON.parse(act.result);
              const replies = parsed.replies_detected?.length || 0;
              const sent = parsed.sent_detected?.length || 0;
              if (replies > 0 || sent > 0) {
                pushNotification(
                  "🔄 Activité IMAP synchronisée",
                  `${sent} envoi(s) détecté(s), ${replies} réponse(s) prospect reçue(s).`,
                  replies > 0 ? "success" : "info"
                );
              }
            } catch {
              // ignore parse error
            }
          } else if (
            act.toolName === "analytics_generate_dashboard" &&
            !act.result.startsWith("Erreur")
          ) {
            try {
              const parsed = JSON.parse(act.result);
              pushNotification(
                "⚡ Dashboard The French Miller généré",
                `${parsed.title || "Rapport prêt"} — cliquez sur la carte à droite pour l'ouvrir ou l'exporter en PDF.`,
                "success"
              );
            } catch {
              pushNotification(
                "⚡ Dashboard généré",
                "Le rapport graphique est prêt dans le panneau Actions.",
                "success"
              );
            }
          } else if (act.toolName === "gerer_mcp") {
            void getStatus()
              .then((st) => {
                if (Array.isArray(st.servers)) {
                  setServerStatus(st.servers);
                }
              })
              .catch(() => {});
          }
        }
      }

      const newPending: PendingAction[] = res.pendingActions ?? [];
      if (newPending.length > 0) {
        setAllPendingActions((prev) => [...prev, ...newPending]);
      }

      if (voiceEnabled && !focusMode && res.response) {
        if (streamedVoiceUsed) {
          const tail = cleanForSpeech(streamedText.slice(spokenCursor));
          if (tail.length > 0) enqueue(tail);
        } else {
          speak(cleanForSpeech(res.response));
        }
      }

      if (!voiceEnabled) {
        setTimeout(() => setAgentState("idle"), 1500);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setAgentState("error");
    }
  }

  async function handleExecutePending(pending: PendingAction) {
    if (
      executedPendingMap[pending.id] ||
      rejectedPendingIds.has(pending.id) ||
      inFlightPendingIds.has(pending.id)
    ) {
      return;
    }

    setError(null);
    setInFlightPendingIds((prev) => new Set(prev).add(pending.id));

    try {
      const res = await executeAction(
        pending.toolName,
        pending.args,
        pending.id,
        conversationId
      );
      if (res.error) {
        setError(res.error);
        const failedAction: Action = {
          toolName: pending.toolName,
          serverId: pending.serverId,
          args: pending.args,
          result: `ERREUR : ${res.error}`,
          timestamp: Date.now(),
        };
        setExecutedPendingMap((prev) => ({
          ...prev,
          [pending.id]: failedAction,
        }));
        return;
      }

      const executedAction: Action = {
        toolName: pending.toolName,
        serverId: pending.serverId,
        args: pending.args,
        result: res.result,
        timestamp: Date.now(),
      };
      setExecutedPendingMap((prev) => ({
        ...prev,
        [pending.id]: executedAction,
      }));
      setAllActions((prev) => [...prev, executedAction]);

      const confirmation: ChatMessage = {
        id: `agent-${Date.now()}`,
        role: "agent",
        content: `Action exécutée : ${res.result}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, confirmation]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setInFlightPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(pending.id);
        return next;
      });
    }
  }

  async function handleRejectPending(pending: PendingAction) {
    if (
      executedPendingMap[pending.id] ||
      rejectedPendingIds.has(pending.id) ||
      inFlightPendingIds.has(pending.id)
    ) {
      return;
    }

    setRejectedPendingIds((prev) => new Set(prev).add(pending.id));
    try {
      await rejectAction(pending.id, conversationId);
      const cancellation: ChatMessage = {
        id: `agent-${Date.now()}`,
        role: "agent",
        content: `Action annulée : ${pending.toolName}.`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, cancellation]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!keyInput.trim()) return;

    try {
      await setApiKey(keyInput.trim());
      setConfigFeedback("Clé API configurée avec succès !");
      setKeyInput("");
      await refreshServerState();
      setTimeout(() => {
        setConfigFeedback(null);
        setShowConfigModal(false);
      }, 1200);
    } catch (err) {
      setConfigFeedback(
        err instanceof Error ? err.message : "Erreur lors de la configuration."
      );
    }
  }

  async function handleConnectGoogleWorkspace() {
    setGoogleAuthBusy(true);
    setConfigFeedback(null);
    try {
      const { authUrl } = await getGoogleOAuthUrl();
      await openExternalUrl(authUrl);
      setConfigFeedback(
        "Autorise Alf dans ton navigateur qui vient de s'ouvrir : le statut passera sur Connecté ✓ automatiquement."
      );
      // Vérifie automatiquement la connexion pendant 60 secondes
      let checks = 0;
      const poll = setInterval(async () => {
        checks++;
        try {
          const st = await getGoogleWorkspaceStatus();
          if (st.connected) {
            clearInterval(poll);
            setGoogleConnected(true);
            setConfigFeedback("Google Workspace connecté avec succès !");
            pushNotification(
              "☁ Google Workspace connecté",
              "Google Drive, Google Sheets et Google Docs sont actifs dans Alf.",
              "success"
            );
          } else if (checks >= 20) {
            clearInterval(poll);
          }
        } catch {
          if (checks >= 20) clearInterval(poll);
        }
      }, 3000);
    } catch (err) {
      setConfigFeedback(
        err instanceof Error ? err.message : "Erreur connexion Google Workspace."
      );
    } finally {
      setGoogleAuthBusy(false);
    }
  }

  async function handleToggleAutostart() {
    setAutostartBusy(true);
    setConfigFeedback(null);
    try {
      const next = !autostartEnabled;
      const res = await setAutostartEnabled(next);
      setAutostartState(res.enabled);
      setConfigFeedback(
        res.enabled
          ? "Alf se lancera automatiquement au démarrage de Windows (avec veille matinale)."
          : "Démarrage automatique Windows désactivé."
      );
    } catch (err) {
      setConfigFeedback(
        err instanceof Error ? err.message : "Erreur configuration démarrage Windows."
      );
    } finally {
      setAutostartBusy(false);
    }
  }

  async function handleProbeLocalLlm() {
    setProbingLocal(true);
    setConfigFeedback(null);
    try {
      const cfg = await getLlmConfig(localBaseUrl);
      setLocalProbe(cfg.probe);
      if (cfg.probe.reachable && cfg.probe.models.length > 0 && !cfg.probe.models.includes(localModel)) {
        setLocalModel(cfg.probe.models[0]);
      }
      setConfigFeedback(
        cfg.probe.reachable
          ? `Serveur local détecté (${cfg.probe.provider}) : ${cfg.probe.models.length} modèle(s) prêt(s).`
          : cfg.probe.error || "Aucun serveur Ollama / LM Studio détecté sur cette adresse."
      );
    } catch (err) {
      setConfigFeedback(err instanceof Error ? err.message : "Erreur détection serveur local.");
    } finally {
      setProbingLocal(false);
    }
  }

  async function handleSwitchLlmProvider(target: "gemini" | "local") {
    setSwitchingLlm(true);
    setConfigFeedback(null);
    try {
      const res = await setLlmConfig({
        provider: target,
        localBaseUrl,
        localModel,
      });
      setLlmProvider(res.provider);
      setLocalBaseUrl(res.localBaseUrl);
      setLocalModel(res.localModel);
      if (res.probe) setLocalProbe(res.probe);
      if (typeof res.demoMode === "boolean") setIsDemoMode(res.demoMode);
      setConfigFeedback(
        res.provider === "local"
          ? `Moteur 100 % Local activé (${res.localModel} @ ${res.localBaseUrl}).`
          : "Moteur basculé sur Google Gemini Cloud."
      );
      pushNotification(
        res.provider === "local" ? "🖥️ Local AI activé" : "☁️ Gemini Cloud activé",
        res.provider === "local"
          ? `Inférence 100 % locale active sur ${res.localModel}.`
          : "Inférence cloud Gemini active.",
        "success"
      );
    } catch (err) {
      setConfigFeedback(err instanceof Error ? err.message : "Impossible de basculer le moteur IA.");
    } finally {
      setSwitchingLlm(false);
    }
  }

  function handleOpenSettings() {
    setShowConfigModal(true);
    getHardwareTelemetry(true)
      .then((hw) => setHardwareInfo(hw))
      .catch(() => {});
    getLlmConfig(localBaseUrl)
      .then((cfg) => {
        setLlmProvider(cfg.provider);
        setLocalBaseUrl(cfg.localBaseUrl);
        setLocalModel(cfg.localModel);
        setLocalProbe(cfg.probe);
      })
      .catch(() => {});
    getGoogleWorkspaceStatus()
      .then((res) => {
        setGoogleConnected(res.connected);
        setGoogleHasCreds(res.hasCredentials);
      })
      .catch(() => {});
    getAutostartStatus()
      .then((res) => {
        setAutostartState(res.enabled);
        setAutostartTargetExists(res.targetExists);
      })
      .catch(() => {});
  }

  async function handleToggleDemo() {
    const nextMode = !isDemoMode;
    setIsDemoMode(nextMode);
    try {
      await toggleDemoMode(nextMode);
      setConfigFeedback(
        nextMode
          ? "Mode Démonstration activé."
          : "Mode Écosystème Réel activé."
      );
    } catch {
      setConfigFeedback(
        nextMode
          ? "Mode Démonstration activé (interface locale)."
          : "Mode Écosystème Réel activé (interface locale)."
      );
    }
    setTimeout(() => setConfigFeedback(null), 1500);
  }

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && conversationalVoiceRef.current) {
        conversationalVoiceRef.current = false;
        stop();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stop]);

  useEffect(() => {
    if (isSpeaking) {
      wasSpeakingRef.current = true;
      return;
    }
    if (agentState === "speaking" && voiceEnabled) {
      const t = setTimeout(() => {
        setAgentState("idle");
        if (wasSpeakingRef.current && conversationalVoiceRef.current && !focusMode) {
          wasSpeakingRef.current = false;
          setQuickVoiceTrigger((n) => n + 1);
        }
      }, 450);
      return () => clearTimeout(t);
    }
  }, [isSpeaking, agentState, voiceEnabled, focusMode]);

  if (backendStatus === "starting") {
    return (
      <div className="flex items-center justify-center h-screen bg-alf-bg text-alf-text">
        <div className="text-center">
          <div className="mb-4 text-lg font-semibold">Démarrage d'Alf...</div>
          <div className="text-sm text-alf-muted">
            Initialisation du backend en cours
          </div>
        </div>
      </div>
    );
  }

  if (backendStatus === "error") {
    return (
      <div className="flex items-center justify-center h-screen text-red-400 bg-alf-bg">
        <div className="max-w-md text-center">
          <div className="mb-4 text-lg font-semibold">Erreur de démarrage</div>
          <div className="text-sm">
            {backendError || "Impossible de lancer le backend."}
          </div>
        </div>
      </div>
    );
  }

  const hardwareBadge =
    llmProvider === "local" && !isDemoMode
      ? `🖥️ Local AI · ${localModel}`
      : hardwareInfo?.gpuName
        ? `Local AI Ready · ${hardwareInfo.vramGb ? `${hardwareInfo.vramGb} Go VRAM` : "Edge"}`
        : "Local AI Ready · GPU & Colab";

  const voiceEngineLabel =
    voiceEngine === "instant"
      ? UI_TEXT[uiLang].voiceOsLabel
      : `Pocket TTS · ${neuralVoice}`;

  return (
    <div className="flex flex-col h-screen bg-alf-bg text-alf-text">

      {error && (
        <div className="px-6 py-2 text-sm text-red-300 border-b border-red-800 bg-red-950/40">
          {error}
        </div>
      )}

      {/* Notifications toast intégrées dans l'interface d'Alf */}
      {notifications.length > 0 && (
        <div className="fixed top-16 right-4 z-50 flex flex-col gap-2 w-80 pointer-events-none">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`pointer-events-auto p-3 rounded-lg border shadow-xl text-xs backdrop-blur-sm ${
                n.variant === "success"
                  ? "border-emerald-600/70 bg-emerald-950/90 text-emerald-100"
                  : n.variant === "warning"
                    ? "border-amber-600/70 bg-amber-950/90 text-amber-100"
                    : "border-blue-600/70 bg-blue-950/90 text-blue-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold">{n.title}</div>
                <button
                  type="button"
                  onClick={() => dismissNotification(n.id)}
                  className="opacity-70 hover:opacity-100"
                >
                  ✕
                </button>
              </div>
              <div className="mt-1 opacity-90 break-words">{n.message}</div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Mémoire persistante (4 onglets distincts — D2) */}
      {showMemoryModal && (
        <MemoryModal
          memoryContent={memoryContent}
          onChangeMemory={setMemoryContent}
          quickMemoryCat={quickMemoryCat}
          onChangeQuickCat={setQuickMemoryCat}
          quickMemoryNote={quickMemoryNote}
          onChangeQuickNote={setQuickMemoryNote}
          onQuickAppend={handleQuickAppendMemory}
          onSave={handleSaveMemory}
          onClose={() => setShowMemoryModal(false)}
          saving={savingMemory}
          feedback={memoryFeedback || ""}
          serverStatus={serverStatus}
        />
      )}

      {/* Modal de configuration IA, Hardware Local & Intégrations */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto p-6 rounded-xl bg-alf-panel border border-alf-border shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-alf-text">
                ⚙ Centre de Paramètres (6 onglets)
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/30">
                Alf {__APP_VERSION__}
              </span>
            </div>

            {/* Barre de 6 onglets (D3) */}
            <div className="flex flex-wrap gap-1 border-b border-alf-border pb-2">
              {SETTINGS_TABS.map((tItem) => (
                <button
                  key={tItem.id}
                  type="button"
                  onClick={() => setSettingsTab(tItem.id)}
                  className={`px-2 py-1 text-[11px] rounded transition-colors ${
                    settingsTab === tItem.id
                      ? "bg-alf-accent text-white font-medium"
                      : "bg-alf-bg border border-alf-border text-alf-muted hover:text-alf-text"
                  }`}
                >
                  {tItem.label}
                </button>
              ))}
            </div>

            {settingsTab !== "ia" && (
              <SettingsExtraTab
                tab={settingsTab}
                lang={uiLang}
                onLangChange={handleChangeLang}
                onRefreshStatus={refreshServerState}
              />
            )}

            {/* Carte Télémétrie Hardware Live (onglet IA & Voix uniquement) */}
            {settingsTab === "ia" && hardwareInfo && (
              <div className="p-3 rounded-lg border border-blue-500/30 bg-blue-950/20 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-blue-200">
                    🖥️ Diagnostic Hardware Local (Edge AI)
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                      hardwareInfo.tier === "ultra" || hardwareInfo.tier === "full"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : hardwareInfo.tier === "mid"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-purple-500/20 text-purple-200"
                    }`}
                  >
                    {hardwareInfo.tier === "ultra"
                      ? "Ultra Local AI"
                      : hardwareInfo.tier === "full"
                        ? "Full Local AI"
                        : hardwareInfo.tier === "mid"
                          ? "Mid Local AI"
                          : "Mode Hybride"}
                  </span>
                </div>
                <div className="text-[11px] text-alf-text font-mono">
                  GPU : {hardwareInfo.gpuName} ({hardwareInfo.vramGb !== null ? `${hardwareInfo.vramGb} Go VRAM` : "VRAM n/d"}) · RAM : {hardwareInfo.ramTotalGb} Go
                </div>
                <div className="text-[11px] text-alf-muted leading-snug">
                  {hardwareInfo.recommendation}
                </div>
              </div>
            )}

            {/* Switch Moteur IA Hybride (onglet IA & Voix uniquement) */}
            {settingsTab === "ia" && (
            <div className="p-3.5 rounded-lg border border-alf-border bg-alf-bg/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-alf-text">
                  Moteur d'inférence actif
                </span>
                <div className="flex gap-1 bg-alf-panel p-0.5 rounded-md border border-alf-border">
                  <button
                    type="button"
                    disabled={switchingLlm}
                    onClick={() => handleSwitchLlmProvider("gemini")}
                    className={`text-[11px] px-2.5 py-1 rounded font-medium transition-colors ${
                      llmProvider === "gemini"
                        ? "bg-alf-accent text-white"
                        : "text-alf-muted hover:text-alf-text"
                    }`}
                  >
                    ☁️ Gemini Cloud
                  </button>
                  <button
                    type="button"
                    disabled={switchingLlm}
                    onClick={() => handleSwitchLlmProvider("local")}
                    className={`text-[11px] px-2.5 py-1 rounded font-medium transition-colors ${
                      llmProvider === "local"
                        ? "bg-emerald-600 text-white"
                        : "text-alf-muted hover:text-alf-text"
                    }`}
                  >
                    🖥️ Local AI (Ollama/vLLM)
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-alf-border/60">
                <div className="text-[11px] text-alf-muted">
                  Serveur Local OpenAI-compatible (Ollama 11434, LM Studio 1234, vLLM 8000)
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={localBaseUrl}
                    onChange={(e) => setLocalBaseUrl(e.target.value)}
                    placeholder="http://localhost:11434"
                    className="flex-1 px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text font-mono focus:outline-none focus:border-alf-accent"
                  />
                  <button
                    type="button"
                    disabled={probingLocal}
                    onClick={handleProbeLocalLlm}
                    className="px-2.5 py-1.5 text-xs rounded border border-alf-border text-alf-text hover:border-alf-accent shrink-0"
                  >
                    {probingLocal ? "Scan..." : "🔍 Détecter"}
                  </button>
                </div>

                <div className="flex gap-1.5 items-center">
                  {localProbe?.reachable && localProbe.models.length > 0 ? (
                    <select
                      value={localModel}
                      onChange={(e) => setLocalModel(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                    >
                      {localProbe.models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={localModel}
                      onChange={(e) => setLocalModel(e.target.value)}
                      placeholder="Modèle local (ex: qwen2.5:14b, llama3.1:8b)"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text font-mono"
                    />
                  )}
                  <button
                    type="button"
                    disabled={switchingLlm}
                    onClick={() => handleSwitchLlmProvider("local")}
                    className="px-3 py-1.5 text-xs rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold shrink-0 disabled:opacity-50"
                  >
                    Activer Local
                  </button>
                </div>
              </div>
            </div>
            )}

            {settingsTab === "ia" && (
            <form onSubmit={handleSaveKey} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-alf-muted mb-1">
                  Clé API Google Gemini (Mode Cloud)
                </label>
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder={hasApiKey ? "Clé active (laisser vide pour conserver)" : "Collez votre clé API Gemini ici..."}
                  className="w-full px-3 py-2 text-sm rounded bg-alf-bg border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                />
              </div>

              <div className="pt-2 border-t border-alf-border space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-alf-muted">Mode actuel :</span>
                  <button
                    type="button"
                    onClick={handleToggleDemo}
                    className="px-2.5 py-1 rounded border border-alf-border text-alf-accent hover:border-alf-accent"
                  >
                    Basculer vers {isDemoMode ? "Mode Réel" : "Mode Démo"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="text-alf-text font-medium">
                      Moteur vocal d'Alf
                    </div>
                    <div className="text-[11px] text-alf-muted">
                      Neuronal = Pocket TTS pipeliné (~1,5s) · Instantané = Voix Windows (0 ms).
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceEngine("neural");
                        try { localStorage.setItem("alf_voice_engine", "neural"); } catch {}
                      }}
                      className={`px-2 py-1 rounded border text-[11px] ${
                        voiceEngine === "neural"
                          ? "border-purple-500 bg-purple-900/50 text-purple-100 font-semibold"
                          : "border-alf-border text-alf-muted"
                      }`}
                    >
                      🎙️ Neuronal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceEngine("instant");
                        try { localStorage.setItem("alf_voice_engine", "instant"); } catch {}
                      }}
                      className={`px-2 py-1 rounded border text-[11px] ${
                        voiceEngine === "instant"
                          ? "border-amber-500 bg-amber-900/40 text-amber-200 font-semibold"
                          : "border-alf-border text-alf-muted"
                      }`}
                    >
                      ⚡ 0 ms
                    </button>
                  </div>
                </div>

                {/* Sélecteur de modèle de voix (0 octet embarqué) */}
                <div className="flex items-center gap-1.5 text-xs">
                  {voiceEngine === "neural" ? (
                    <select
                      value={neuralVoice}
                      onChange={(e) => {
                        setNeuralVoice(e.target.value);
                        try { localStorage.setItem("alf_neural_voice", e.target.value); } catch {}
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text"
                    >
                      {NEURAL_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          🎙️ {v.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={browserVoiceName}
                      onChange={(e) => {
                        setBrowserVoiceName(e.target.value);
                        try { localStorage.setItem("alf_browser_voice", e.target.value); } catch {}
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text"
                    >
                      <option value="">⚡ Auto (meilleure voix Windows Natural)</option>
                      {availableVoices
                        .filter((v) => /^(fr|en)/i.test(v.lang))
                        .map((v) => (
                          <option key={`${v.name}-${v.lang}`} value={v.name}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      speak("Salut ! Voici un aperçu de ma voix dans Alf.")
                    }
                    className="px-2.5 py-1.5 rounded border border-alf-border text-alf-text hover:border-alf-accent shrink-0"
                    title="Écouter un aperçu de la voix sélectionnée"
                  >
                    ▶ Tester
                  </button>
                </div>

              </div>

              {configFeedback && (
                <div className="text-xs text-alf-accent">{configFeedback}</div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfigModal(false);
                    setConfigFeedback(null);
                  }}
                  className="px-3 py-1.5 text-xs rounded border border-alf-border text-alf-muted hover:text-alf-text"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs rounded bg-alf-accent text-white font-medium hover:opacity-90"
                >
                  Enregistrer
                </button>
              </div>
            </form>
            )}

            {settingsTab === "apparence" && (
              <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-alf-text font-medium">
                    Lancement au démarrage de Windows
                  </div>
                  <div className="text-[11px] text-alf-muted">
                    Lance Alf et sa veille réseaux quotidienne dès l'ouverture de session.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={autostartBusy || !autostartTargetExists}
                  onClick={handleToggleAutostart}
                  className={`px-2.5 py-1 rounded border text-xs shrink-0 transition-colors disabled:opacity-50 ${
                    autostartEnabled
                      ? "border-emerald-500/60 bg-emerald-950/40 text-emerald-300"
                      : "border-alf-border text-alf-muted hover:text-alf-text"
                  }`}
                >
                  {autostartEnabled ? "Activé" : "Désactivé"}
                </button>
              </div>
            )}

            {settingsTab === "messagerie" && (
              <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-alf-text font-medium">
                    Google Workspace (Drive, Sheets, Docs)
                  </div>
                  <div className="text-[11px] text-alf-muted">
                    {googleConnected
                      ? "Connecté via OAuth 2.0 (renouvellement auto)."
                      : googleHasCreds
                        ? "Credentials détectés : clique pour autoriser Alf."
                        : "gdrive-credentials.json introuvable."}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={googleAuthBusy || !googleHasCreds}
                  onClick={handleConnectGoogleWorkspace}
                  className={`px-2.5 py-1 rounded border text-xs shrink-0 transition-colors disabled:opacity-50 ${
                    googleConnected
                      ? "border-emerald-500/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/40"
                      : "border-blue-500/60 bg-blue-950/30 text-blue-300 hover:bg-blue-900/40"
                  }`}
                >
                  {googleConnected ? "Connecté ✓" : "🔗 Connecter"}
                </button>
              </div>
            )}

            {settingsTab !== "ia" && (
              <div className="flex justify-end pt-2 border-t border-alf-border">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfigModal(false);
                    setConfigFeedback(null);
                  }}
                  className="px-3 py-1.5 text-xs rounded border border-alf-border text-alf-muted hover:text-alf-text"
                >
                  Fermer
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-shrink-0 w-60">
          <Sidebar
            tools={tools}
            activeDomain={activeDomain}
            onDomainChange={setActiveDomain}
            activeMode={activeMode}
            onModeChange={setActiveMode}
            isDemoMode={isDemoMode}
            onToggleDemo={handleToggleDemo}
            activeWorkspace={activeWorkspace}
            onSelectWorkspace={(ws) => setActiveWorkspace(ws)}
            onOpenReporting={() => setActiveWorkspace("reporting")}
            pendingCsvBadge={pendingCsvBadge}
            onOpenCrm={() => setActiveWorkspace("crm")}
            newSignalsBadge={newSignalsBadge}
            onOpenPress={() => setActiveWorkspace("press")}
            onOpenColab={() => setActiveWorkspace("colab")}
            onOpenAccounts={() => setActiveWorkspace("accounts")}
            activeProfile={profilesState.active_profile}
            canAccessModule={canAccessModule}
            onOpenMemory={handleOpenMemory}
            onOpenSettings={handleOpenSettings}
            hardwareBadge={hardwareBadge}
            lang={uiLang}
            onLangChange={handleChangeLang}
            conversationId={conversationId}
            historyRefreshKey={historyRefreshKey}
            onSelectConversation={handleSelectConversation}
            onNewConversation={handleNewConversation}
          />
        </div>

        <div className="flex flex-col flex-1 min-w-0 overflow-hidden bg-alf-bg">
          {activeWorkspace === "reporting" ? (
            <ReportingPanel
              onClose={() => {
                setActiveWorkspace("chat");
                getReportingClients()
                  .then((res) => {
                    const ready = (res.clients || []).filter(
                      (cl) => !cl.archived && (cl.pending_csv_count > 0 || cl.billing_due)
                    ).length;
                    setPendingCsvBadge(ready);
                  })
                  .catch(() => {});
              }}
              onLaunchReporting={(prompt, mode) => {
                setActiveWorkspace("chat");
                setActiveMode(mode);
                handleSend(prompt, mode);
              }}
              onNotify={pushNotification}
            />
          ) : activeWorkspace === "crm" ? (
            <CrmPanel
              onClose={() => {
                setActiveWorkspace("chat");
                getRadarStatus()
                  .then((st) => setNewSignalsBadge(st.new_signals_count || 0))
                  .catch(() => {});
              }}
              onAskAlf={(prompt, mode) => {
                setActiveWorkspace("chat");
                handleSend(prompt, mode);
              }}
              onNotify={pushNotification}
            />
          ) : activeWorkspace === "press" ? (
            <PressRelationsPanel
              onClose={() => setActiveWorkspace("chat")}
              onAskAlf={(prompt, mode) => {
                setActiveWorkspace("chat");
                setActiveMode(mode);
                handleSend(prompt, mode);
              }}
              onNotify={pushNotification}
            />
          ) : activeWorkspace === "accounts" ? (
            <TeamProfilesPanel
              profilesState={profilesState}
              onStateChange={setProfilesState}
              onProfileSwitched={(prof) => {
                setConversationId(undefined);
                setMessages([]);
                if (prof.role !== "admin") {
                  setActiveWorkspace("chat");
                }
              }}
              onClose={() => setActiveWorkspace("chat")}
              onNotify={pushNotification}
            />
          ) : activeWorkspace === "colab" ? (
            <ColabOffloadPanel
              onClose={() => setActiveWorkspace("chat")}
              onAskAlf={(prompt, mode) => {
                setActiveWorkspace("chat");
                setActiveMode(mode);
                handleSend(prompt, mode);
              }}
            />
          ) : (
            <>
              <div className="flex flex-col items-center justify-center px-4 py-3.5 border-b border-alf-border bg-alf-panel/40">
                <Avatar state={agentState} size={92} isSpeaking={isSpeaking} lang={uiLang} />
              </div>
              {messages.length === 0 && (
                <MorningBriefingCard
                  onOpenCrm={() => setActiveWorkspace("crm")}
                  onAskAlf={(prompt) => handleSend(prompt)}
                />
              )}
              <div className="flex-1 overflow-hidden">
                <ChatPanel
                  messages={messages}
                  onSend={handleSend}
                  disabled={agentState === "thinking"}
                  isDemoMode={isDemoMode}
                  lang={uiLang}
                  quickVoiceTrigger={quickVoiceTrigger}
                  onCancelVoiceLoop={() => {
                    conversationalVoiceRef.current = false;
                  }}
                />
              </div>
            </>
          )}
        </div>

        <div
          className={`flex-shrink-0 transition-all duration-200 ${
            actionsExpanded ? "w-80" : "w-56"
          }`}
        >
          <ActionPanel
            actions={allActions}
            pendingActions={allPendingActions}
            executedPendingMap={executedPendingMap}
            rejectedPendingIds={rejectedPendingIds}
            onExecutePending={handleExecutePending}
            onRejectPending={handleRejectPending}
            serverStatus={serverStatus}
            expanded={actionsExpanded}
            onToggleExpanded={() => setActionsExpanded((v) => !v)}
            voiceSupported={voiceSupported}
            voiceEnabled={voiceEnabled}
            voiceEngineLabel={voiceEngineLabel}
            lang={uiLang}
              onToggleVoice={() => {
              if (voiceEnabled) {
                conversationalVoiceRef.current = false;
                stop();
              }
              setVoiceEnabled(!voiceEnabled);
            }}
            focusMode={focusMode}
            onToggleFocusMode={() => {
              setFocusMode((prev) => {
                const next = !prev;
                if (next) {
                  conversationalVoiceRef.current = false;
                  stop();
                }
                try {
                  localStorage.setItem("alf_focus_mode", next ? "1" : "0");
                } catch {
                  // ignore
                }
                return next;
              });
            }}
            onToggleMcp={async (id, enabled) => {
              const apiBase =
                (import.meta.env.VITE_API_BASE as string | undefined) || "http://127.0.0.1:3001";
              try {
                const resp = await fetch(`${apiBase}/mcp/toggle`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id, enabled }),
                });
                const data = (await resp.json().catch(() => ({}))) as {
                  ok?: boolean;
                  error?: string;
                  servers?: typeof serverStatus;
                };
                if (!resp.ok || !data.ok) {
                  pushNotification(
                    "MCP",
                    data.error || `Impossible de basculer ${id} (HTTP ${resp.status}).`,
                    "warning"
                  );
                  return;
                }
                if (Array.isArray(data.servers)) {
                  setServerStatus(data.servers);
                }
              } catch (err) {
                pushNotification(
                  "MCP",
                  err instanceof Error ? err.message : `Erreur réseau sur ${id}.`,
                  "warning"
                );
              }
            }}
          />
        </div>
      </div>

      {/* Barre horizontale MCP pleine largeur en bas de l'application */}
      <McpBottomBar serverStatus={serverStatus} lang={uiLang} />
    </div>
  );
}