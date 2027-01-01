import { normalizeFrenchForSpeech } from "./french-tts-normalizer.js";
import { auditPressText, deletePressCampaign, deletePressContact, exportPressContactsCsv, exportPressDeliverableHtml, exportPressReportHtml, exportPressReportMarkdown, extractContactEmails, generateCampaignDeliverable, getConfiguredPressEmailAccounts, importPressContactsCsv, readPressStore, recordPressEmailBatch, renderPressEmailTemplate, upsertPressCampaign, upsertPressContact, type PitchStatus, type PressEmailAccount, type PressEmailLog, type PressEmailMode } from "./press-relations.js";
import {
  SUPPORTED_CMS_CATALOG,
  normalizeSiteConfig,
  sanitizeSiteForUi,
  testSiteConnection,
  validateSiteEntry,
  type StoredSiteEntry,
} from "./site-connectors.js";
import { buildPressEmailHtml, exportRetroplanningHtml, exportTrackingCsv, type PressContactTracking, type PressEmailConfig } from "./press-studio.js";
import {
  canActiveProfileAccessModule,
  canActiveProfileUseTool,
  createSubProfile,
  deleteSubProfile,
  initializeOwnerProfile,
  listProfilesState,
  switchProfile,
  updateOrganizationBrand,
  updateOwnPersonalization,
  updateSubProfilePermissions,
} from "./profiles.js";
import { analyzeTargetsWithLocalLlm, deleteProspectionProfile, readProspectLinks, readProspectionConfig, readProspectionStore, setActiveProspectionProfile, upsertProspectLinks, upsertProspectionProfile } from "./prospection-config.js";
import { deleteSocialPost, exportSocialCsv, exportSocialMarkdown, generateSocialPlanBatch, importSocialPostsCsv, readSocialPlan, upsertSocialPost } from "./social-planner.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { basename, dirname, join, resolve, sep } from "path";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "fs";
import { execFileSync, spawn, ChildProcess } from "child_process";
import { McpManager } from "./mcp-manager.js";
import { Orchestrator } from "./orchestrator.js";
import { ALF_MODES, isValidMode } from "./prompts/index.js";
import {
  TFM_CLIENTS_ROOT,
  TFM_FACTURES_ROOT,
  compactClientKey,
  generateClientInvoiceHtml,
  getClientInvoiceBaseDir,
  isClientBillingDue,
  listClientInvoices,
  loadAgencyBillingProfile,
  loadClientsConfigMap,
  mergeClientProfile,
  resolveInvoiceFilePath,
  saveAgencyBillingProfile,
  saveClientsConfigMap,
  type ClientReportingProfile,
} from "./clients-hub.js";
import {
  getDemoClientsHubResponse,
  getDemoCrmData,
  getDemoDashboardHtml,
  getDemoInvoiceHtml,
  upsertDemoDossier,
  upsertDemoProspect,
} from "./asus-demo.js";
import {
  chatWithLocalLlm,
  detectHardwareTelemetry,
  probeLocalLlmServer,
  resetLocalSession,
} from "./local-llm.js";
import {
  appendMemoryEntry,
  deleteStructuredMemory,
  loadPersistentMemory,
  savePersistentMemory,
  searchStructuredMemories,
  type MemoryCategory,
} from "./memory.js";
import { purgeExpiredMemories } from "./memory-db.js";
import {
  clearAuditEvents,
  listAuditEvents,
  recordAuditEvent,
  type AuditSource,
} from "./audit-log.js";
import { LocalScheduler } from "./scheduler.js";
import {
  deleteCustomPersona,
  getModesWithCustomPersonas,
  loadAndRegisterCustomPersonas,
  upsertCustomPersona,
} from "./personas.js";
import {
  deleteStoredConversation,
  getStoredConversation,
  listStoredConversations,
  recordConversationTurn,
} from "./conversations-db.js";
import { registerPluginSecurityRules } from "./security.js";
import os from "os";
import type {
  ChatRequest,
  ChatResponse,
  ExecuteActionRequest,
  RejectActionRequest,
  StatusResponse,
  Action,
} from "./types.js";

// Chargement optionnel de la config de chemins locaux privés (%APPDATA%\Alf\data\runtime.local.json)
// Permet de ne coder aucun chemin personnel en dur dans le binaire public.
try {
  const runtimeCfgPath =
    process.env.ALF_RUNTIME_CONFIG_PATH?.trim() ||
    join(process.env.APPDATA || "", "Alf", "data", "runtime.local.json");
  if (runtimeCfgPath && existsSync(runtimeCfgPath)) {
    const parsed = JSON.parse(readFileSync(runtimeCfgPath, "utf-8")) as Record<string, unknown>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.trim() && !process.env[k]) {
        process.env[k] = v.trim();
      }
    }
    console.log(`[Orchestrateur] Config locale chargée depuis : ${runtimeCfgPath}`);
  }
} catch (err) {
  console.warn("[Orchestrateur] Impossible de lire runtime.local.json :", err);
}

const envPath =
  process.env.ALF_ENV_PATH || resolve(process.cwd(), "../mcp-servers/.env");

console.log(`[Orchestrateur] Chargement du .env depuis : ${envPath}`);
dotenv.config({ path: envPath, override: true });

const PORT = Number(process.env.ALF_PORT) || 3001;
const POCKET_TTS_PORT = 8000;
let POCKET_TTS_URL = `http://localhost:${POCKET_TTS_PORT}`;
const POCKET_TTS_VOICE = process.env.POCKET_TTS_VOICE || "estelle";
const POCKET_TTS_LANG = process.env.POCKET_TTS_LANG || "french";

console.log(`[Orchestrateur] Voix de synthese active : ${POCKET_TTS_VOICE}`);

let pocketTtsProcess: ChildProcess | null = null;
let pocketTtsAvailable = false;
let forceDemoMode = false;
let llmProvider: "gemini" | "local" =
  process.env.ALF_LLM_PROVIDER === "local" ? "local" : "gemini";
let localLlmBaseUrl = process.env.LOCAL_LLM_URL || "http://localhost:11434";
let localLlmModel = process.env.LOCAL_LLM_MODEL || "qwen2.5:14b";

async function isPocketTtsAlive(timeoutMs = 400): Promise<boolean> {
  const candidates = [
    `http://127.0.0.1:${POCKET_TTS_PORT}`,
    `http://localhost:${POCKET_TTS_PORT}`,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status < 500) {
        POCKET_TTS_URL = url;
        return true;
      }
    } catch {
      // test suivant
    }
  }
  return false;
}

async function warmupPocketTts(): Promise<void> {
  try {
    const form = new FormData();
    form.append("text", "Prêt.");
    const res = await fetch(`${POCKET_TTS_URL}/tts`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      await res.arrayBuffer();
      console.log("[PocketTTS] Pré-chauffe vocale terminée (modèle chaud en RAM).");
    }
  } catch {
    // non bloquant
  }
}

async function waitForPocketTts(timeoutMs = 90000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPocketTtsAlive(400)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function startPocketTts(): Promise<void> {
  if (await isPocketTtsAlive(400)) {
    console.log("[PocketTTS] Serveur déjà en cours, réutilisation de la voix naturelle.");
    pocketTtsAvailable = true;
    warmupPocketTts().catch(() => {});
    return;
  }

  const defaultUvx = join(os.homedir(), ".local", "bin", "uvx.exe");
  const uvxExecutable = existsSync(defaultUvx) ? defaultUvx : "uvx";
  const resolvedVoice =
    existsSync(POCKET_TTS_VOICE) ? resolve(POCKET_TTS_VOICE) : POCKET_TTS_VOICE;

  console.log(`[PocketTTS] Lancement de uvx pocket-tts serve avec la voix ${resolvedVoice}...`);

  try {
    pocketTtsProcess = spawn(
      uvxExecutable,
      [
        "--with",
        "tokenizers<0.22",
        "pocket-tts",
        "serve",
        "--language",
        POCKET_TTS_LANG,
        "--default-voice",
        resolvedVoice,
      ],
      {
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
        windowsHide: true,
      }
    );

    pocketTtsProcess.stdout?.on("data", (data) => {
      const line = data.toString().trim();
      if (line) console.log(`[PocketTTS] ${line}`);
    });

    pocketTtsProcess.stderr?.on("data", (data) => {
      const line = data.toString().trim();
      if (line) console.log(`[PocketTTS] ${line}`);
    });

    pocketTtsProcess.on("error", (err) => {
      console.warn("[PocketTTS] Impossible de lancer le binaire uvx, bascule navigateur :", err.message);
      pocketTtsAvailable = false;
    });

    pocketTtsProcess.on("exit", (code) => {
      console.log(`[PocketTTS] Processus arrêté (code ${code})`);
      pocketTtsAvailable = false;
      pocketTtsProcess = null;
    });

    const ready = await waitForPocketTts(90000);
    if (ready) {
      console.log("[PocketTTS] Serveur de voix naturelle prêt.");
      pocketTtsAvailable = true;
      warmupPocketTts().catch(() => {});
    } else {
      console.warn("[PocketTTS] Délai d'attente dépassé, voix navigateur active.");
      pocketTtsAvailable = false;
    }
  } catch (err) {
    console.error("[PocketTTS] Erreur spawn:", err);
    pocketTtsAvailable = false;
  }
}

function stopPocketTts(): void {
  if (pocketTtsProcess) {
    try {
      pocketTtsProcess.kill();
    } catch {
      // ignore
    }
    pocketTtsProcess = null;
  }
}

function isEnglishPrompt(text: string): boolean {
  const englishKeywords = /\b(the|is|in|at|which|on|this|that|with|for|and|here|welcome|review|music|album|code|project|ready|draft|analyzed|inspected|hardware|autonomous|write|inspect|check|audit|suggest|suggests|please|hello|hi|hey|show)\b/i;
  return englishKeywords.test(text);
}

function generateDemoResponse(prompt: string, conversationId = "demo-conv"): ChatResponse {
  const lower = prompt.toLowerCase();
  const timestamp = Date.now();
  const isEn = isEnglishPrompt(prompt);

  if (
    lower.includes("reporting") ||
    lower.includes("dashboard") ||
    lower.includes("bilan") ||
    lower.includes("analytics") ||
    lower.includes("studio nova") ||
    lower.includes("csv")
  ) {
    const demoDashJson = JSON.stringify({
      ok: true,
      report_id: 9901,
      client_name: "STUDIO NOVA (Démo)",
      period: "2026-11",
      period_label: "Novembre 2026",
      title: "Reporting STUDIO NOVA — Novembre 2026",
      preview_url: `http://localhost:${PORT}/reports/view/9901`,
      cleaned_csv_count: 6,
      totals: {
        audience: 18420,
        interactions: 1190,
        engagementRate: 6.46,
      },
      google_workspace: {
        synced: true,
        google_sheet: {
          url: "https://docs.google.com/spreadsheets/",
          location: "03_REPORTING_ANALYTICS (maître cumulatif)",
        },
        google_doc: {
          url: "https://docs.google.com/document/",
          title: "Bilan_Social_Media — STUDIO NOVA — Novembre 2026",
          embedded_charts: 2,
          location: "03_REPORTING_ANALYTICS/2026-11 - Novembre 2026",
        },
      },
    });

    const demoActions: Action[] = [
      {
        toolName: "analytics_import_folder",
        serverId: "analytics",
        args: { client_name: "STUDIO NOVA", period: "2026-11" },
        result: isEn
          ? "6 CSV exports parsed in 1 local pass (Instagram, Facebook, YouTube + Top Posts). Total: 18,420 views, 1,190 interactions, 6.46% engagement."
          : "6 fichiers CSV analysés en 1 seul appel local (Instagram, Facebook, YouTube + Top Publications). Total : 18 420 vues, 1 190 interactions, 6,46 % d'engagement.",
        timestamp,
      },
      {
        toolName: "analytics_generate_dashboard",
        serverId: "analytics",
        args: { client_name: "STUDIO NOVA", period: "2026-11", sync_google_workspace: true },
        result: demoDashJson,
        timestamp: timestamp + 250,
      },
    ];

    const response = isEn
      ? "Monthly reporting completed for **STUDIO NOVA (Demo)** in 2 local actions:\n- **18,420 views** (+34.2% MoM) and **1,190 interactions** (6.46% engagement rate).\n- **8,830 total followers** (+142 organic net gain).\n- Interactive HTML/PDF Dashboard generated, 6 source CSVs archived/cleaned, cumulative Google Sheet updated, and monthly Google Doc created with 2 embedded charts. Click **Open Dashboard** on the right panel to preview!"
      : "Bilan mensuel terminé pour **STUDIO NOVA (Démo)** en 2 actions locales :\n- **18 420 vues** (+34,2 % vs M-1) et **1 190 interactions** (6,46 % de taux d'engagement).\n- **8 830 abonnés cumulés** (+142 nouveaux abonnés organiques).\n- Dashboard HTML/PDF généré, 6 CSV nettoyés, Google Sheet cumulatif mis à jour et Google Doc créé avec 2 graphiques intégrés. Clique sur **Ouvrir le Dashboard** dans le panneau de droite pour voir l'aperçu !";

    return {
      conversationId,
      mode: "reporting",
      response,
      actions: demoActions,
    };
  }

  if (
    lower.includes("chronique") ||
    lower.includes("album") ||
    lower.includes("warm") ||
    lower.includes("rock") ||
    lower.includes("metal") ||
    lower.includes("gojira") ||
    lower.includes("review")
  ) {
    const demoActions: Action[] = [
      {
        toolName: "preparer_article_avec_images",
        serverId: "wordpress",
        args: {
          titre: isEn
            ? "Gojira strikes hard with their monumental new release"
            : "Gojira frappe un grand coup avec son nouveau chef d'oeuvre",
          categorie: "Chroniques",
          yoast_mot_cle: isEn ? "Gojira new album" : "Gojira nouvel album",
        },
        result: isEn
          ? "Draft article created on WordPress (ID: 4128). Featured image and galleries inserted."
          : "Article brouillon créé avec succès sur WordPress (ID: 4128). Image à la une et galeries insérées.",
        timestamp,
      },
    ];

    const response = isEn
      ? "Here is the pre-formatted editorial draft ready on WordPress: **Gojira** strikes hard with their monumental new release. Mario Duplantier's thunderous drumming crushes the speakers while Joe Duplantier's progressive riffs take the listener on a visceral sonic storm. I automatically extracted the high-resolution cover art, prepared the WordPress draft with editorial styling tags, and configured the Yoast SEO title and meta description."
      : "Voici la chronique préformatée prête sur WordPress : Gojira ne fait pas semblant avec leur nouvelle sortie monumentale. Les rythmiques lourdes de Mario Duplantier fracassent les tympans tandis que les riffs de Joe Duplantier emmènent l'auditeur dans une tornade progressive. J'ai automatiquement extrait la pochette haute définition, préparé le brouillon WordPress avec les balises de mise en valeur éditoriale et configuré le titre SEO ainsi que la méta description pour Yoast.";

    return {
      conversationId,
      response,
      actions: demoActions,
    };
  }

  if (
    lower.includes("email") ||
    lower.includes("mail") ||
    lower.includes("presse") ||
    lower.includes("communique") ||
    lower.includes("rp") ||
    lower.includes("press")
  ) {
    const demoActions: Action[] = [
      {
        toolName: "chercher_emails",
        serverId: "email",
        args: { compte: "thefrenchmiller", limit: 5 },
        result: isEn
          ? "3 new emails retrieved from Listenable Records and Century Media."
          : "3 nouveaux emails détectés depuis Listenable Records et Century Media.",
        timestamp,
      },
      {
        toolName: "lire_email_complet",
        serverId: "email",
        args: { compte: "thefrenchmiller", uid: 1042 },
        result: isEn
          ? "Email parsed: European tour announcement and new single. 2 promo pictures downloaded to sources-editorial."
          : "Email extrait : Annonce de la tournée européenne et du single. 2 photos de promo téléchargées dans sources-editorial.",
        timestamp: timestamp + 200,
      },
    ];

    const response = isEn
      ? "I inspected the press relations inbox: a priority email announces the upcoming European tour and new single. I extracted the high-res promo visuals into the sources directory, eliminated tracking pixels, and drafted a structured news summary for the editorial desk."
      : "J'ai inspecté la boîte de relations presse : un email prioritaire annonce la nouvelle tournée européenne avec un single exclusif. J'ai extrait les visuels en haute résolution dans le dossier sources, supprimé les logos superflus et préparé une synthèse pour alimenter la rubrique News.";

    return {
      conversationId,
      response,
      actions: demoActions,
    };
  }

  if (
    lower.includes("code") ||
    lower.includes("inspect") ||
    lower.includes("projet") ||
    lower.includes("optimisation") ||
    lower.includes("asus") ||
    lower.includes("architecture") ||
    lower.includes("memoire") ||
    lower.includes("memory")
  ) {
    const demoActions: Action[] = [
      {
        toolName: "lister_dossier",
        serverId: "systeme",
        args: { chemin: "./src" },
        result: isEn
          ? "Directories found: components, hooks, assets. 6 TypeScript/React source files."
          : "Dossiers détectés : components, hooks, assets. 6 fichiers sources TypeScript/React.",
        timestamp,
      },
      {
        toolName: "lire_fichier",
        serverId: "systeme",
        args: { fichier: "MEMOIRE_ALF.md" },
        result: isEn
          ? "Persistent memory loaded: long-term knowledge base active across sessions."
          : "Mémoire persistante chargée : base de connaissances à long terme active entre sessions.",
        timestamp: timestamp + 150,
      },
    ];

    const response = isEn
      ? "I analyzed the architecture of Alf 2.1.1. The system incorporates an active on-disk persistent memory via MEMOIRE_ALF.md with a built-in memoriser_note tool, a 1-click Cloud ↔ Local AI switch (Ollama / LM Studio / vLLM), real-time GPU/VRAM telemetry, and 6.79× faster local Pocket TTS speech synthesis across 8 voices."
      : "J'ai analysé l'architecture d'Alf 2.1.1. Le système intègre une mémoire persistante active sur disque via MEMOIRE_ALF.md (avec outil intégré memoriser_note), un switch 1-clic Cloud ↔ IA Locale (Ollama / LM Studio / vLLM), un diagnostic GPU/VRAM en direct et une synthèse vocale Pocket TTS pipelinée 6,79× plus rapide avec 8 voix locales.";

    return {
      conversationId,
      response,
      actions: demoActions,
    };
  }

  const response = isEn
    ? `Welcome to **Alf** Demo Mode. I received your message: "${prompt}". Explore the MCP ecosystem, local persistent memory, Prompt Injection Sandbox, **Client & Communication** (Social Planner, reporting & billing), **Pilotage Prospection**, and **Colab Offload** — or enter an API key / connect a local LLM in Settings to switch to live mode.`
    : `Bienvenue dans le mode démo d'**Alf**. J'ai bien reçu votre message : "${prompt}". Vous pouvez tester les scénarios guidés, ouvrir **Client & Communication** (Planning Social, reporting, facturation A4), **Pilotage Prospection** ou **Colab Offload**, ou renseigner une clé API / connecter un LLM local dans les paramètres pour passer en direct.`;

  return {
    conversationId,
    response,
    actions: [],
  };
}

async function main() {
  let apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    forceDemoMode = true;
    console.warn(
      `[Orchestrateur] Clé GEMINI_API_KEY non détectée sur ${envPath}. Activation automatique du Mode Démonstration.`
    );
  } else {
    console.log("[Orchestrateur] Clé GEMINI_API_KEY détectée avec succès.");
  }

  const mcp = new McpManager();
  console.log("[Orchestrateur] Démarrage, connexion aux serveurs MCP...");
  await mcp.connectAll();

  let orchestrator: Orchestrator | null = apiKey ? new Orchestrator(apiKey, mcp) : null;

  startPocketTts().catch(() => {});

  const app = express();
  // CORS strict : autorise uniquement l'UI desktop Tauri et localhost (bloque les attaques CSRF cross-origin depuis un site externe)
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        try {
          const u = new URL(origin);
          const allowedHost =
            u.hostname === "localhost" ||
            u.hostname === "127.0.0.1" ||
            u.hostname === "[::1]" ||
            u.hostname === "tauri.localhost";
          const allowedProto =
            u.protocol === "http:" ||
            u.protocol === "https:" ||
            u.protocol === "tauri:";
          callback(null, allowedHost && allowedProto);
        } catch {
          callback(null, false);
        }
      },
    })
  );
  app.use(express.json({ limit: "5mb" }));

  // --- GET /status : état des serveurs MCP & mode d'inférence ---
  app.get("/status", (_req, res) => {
    const isCurrentlyDemo = forceDemoMode || (llmProvider === "gemini" && !Boolean(apiKey));
    const status = {
      servers: mcp.getStatus(),
      totalTools: mcp.getAllTools().length,
      hasApiKey: Boolean(apiKey),
      demoMode: isCurrentlyDemo,
      llmProvider,
      localBaseUrl: localLlmBaseUrl,
      localModel: localLlmModel,
    };
    res.json(status);
  });

  // --- POST /mcp/toggle : active ou désactive à chaud un serveur/pack MCP (libère RAM/CPU) ---
  app.post("/mcp/toggle", async (req, res) => {
    try {
      const id = String(req.body?.id || "").trim();
      const enabled = Boolean(req.body?.enabled);
      if (!id) {
        res.status(400).json({ error: "Identifiant de serveur MCP requis." });
        return;
      }
      const updated = await mcp.setServerEnabled(id, enabled);
      if (!updated) {
        res.status(404).json({ error: `Serveur MCP introuvable : ${id}` });
        return;
      }
      orchestrator?.resetSessions();
      res.json({
        ok: true,
        server: updated,
        servers: mcp.getStatus(),
        totalTools: mcp.getAllTools().length,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- GET /system/hardware : télémétrie matérielle locale (CPU, RAM, GPU, VRAM) ---
  app.get("/system/hardware", (req, res) => {
    try {
      const refresh = String(req.query.refresh || "") === "1";
      res.json(detectHardwareTelemetry(refresh));
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- GET/POST /llm/config : bascule Hybride Gemini Cloud <-> Local AI (Ollama / LM Studio / vLLM) ---
  app.get("/llm/config", async (req, res) => {
    const targetUrl = String(req.query.baseUrl || localLlmBaseUrl).trim();
    const probe = await probeLocalLlmServer(targetUrl);
    res.json({
      provider: llmProvider,
      demoMode: forceDemoMode || (llmProvider === "gemini" && !Boolean(apiKey)),
      hasGeminiKey: Boolean(apiKey),
      localBaseUrl: targetUrl,
      localModel: localLlmModel,
      probe,
    });
  });

  app.post("/llm/config", async (req, res) => {
    const body = (req.body || {}) as {
      provider?: "gemini" | "local";
      localBaseUrl?: string;
      localModel?: string;
    };

    if (body.localBaseUrl && typeof body.localBaseUrl === "string") {
      localLlmBaseUrl = body.localBaseUrl.trim().replace(/\/+$/, "");
    }
    if (body.localModel && typeof body.localModel === "string" && body.localModel.trim()) {
      localLlmModel = body.localModel.trim();
    }

    if (body.provider === "local") {
      const probe = await probeLocalLlmServer(localLlmBaseUrl);
      if (!probe.reachable) {
        res.status(400).json({
          error:
            probe.error ||
            `Impossible de joindre le serveur local sur ${localLlmBaseUrl}. Lance Ollama ou LM Studio d'abord.`,
          probe,
        });
        return;
      }
      if (!body.localModel && probe.models.length > 0 && !probe.models.includes(localLlmModel)) {
        localLlmModel = probe.models[0];
      }
      llmProvider = "local";
      forceDemoMode = false;
      console.log(
        `[Orchestrateur] Moteur IA basculé en 100 % LOCAL (${probe.provider} · ${localLlmModel} @ ${localLlmBaseUrl})`
      );
      res.json({
        ok: true,
        provider: llmProvider,
        localBaseUrl: localLlmBaseUrl,
        localModel: localLlmModel,
        demoMode: false,
        probe,
      });
      return;
    }

    llmProvider = "gemini";
    if (!orchestrator) {
      forceDemoMode = true;
    }
    res.json({
      ok: true,
      provider: llmProvider,
      demoMode: forceDemoMode,
      localBaseUrl: localLlmBaseUrl,
      localModel: localLlmModel,
    });
  });

  // --- GET /memory : lire la mémoire persistante locale ---
  app.get("/memory", (_req, res) => {
    try {
      res.json({ memory: loadPersistentMemory() });
    } catch {
      res.status(500).json({ error: "Erreur lecture mémoire" });
    }
  });

  // Recharge les personas personnalisés enregistrés localement
  loadAndRegisterCustomPersonas();

  // --- GET /modes : liste des modes/personas disponibles (natifs + personnalisés) ---
  app.get("/modes", (_req, res) => {
    res.json({ modes: getModesWithCustomPersonas() });
  });

  // --- Personas personnalisés (D2) ---
  app.get("/personas", (_req, res) => {
    res.json({ modes: getModesWithCustomPersonas() });
  });

  app.post("/personas", (req, res) => {
    try {
      const created = upsertCustomPersona(req.body || {});
      res.json({ ok: true, persona: created, modes: getModesWithCustomPersonas() });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete("/personas/:id", (req, res) => {
    const deleted = deleteCustomPersona(req.params.id);
    res.json({ ok: deleted, modes: getModesWithCustomPersonas() });
  });

  // --- Plugins externes auto-chargés (D1 / D3) ---
  app.get("/plugins", (_req, res) => {
    res.json({ plugins: mcp.getLoadedPlugins() });
  });

  // --- Persistance SQLite des conversations (D6) ---
  app.get("/conversations", (req, res) => {
    try {
      const limit = Number(req.query.limit) || 50;
      res.json({ conversations: listStoredConversations(limit) });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.get("/conversations/:id", (req, res) => {
    try {
      const conv = getStoredConversation(req.params.id);
      if (!conv) {
        res.status(404).json({ error: "Conversation introuvable" });
        return;
      }
      res.json({ conversation: conv });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete("/conversations/:id", (req, res) => {
    try {
      const ok = deleteStoredConversation(req.params.id);
      res.json({ ok });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // --- Multi-sites WordPress Phase A (D3) ---
  const sitesConfigPath = resolve(
    process.env.ALF_SITES_CONFIG_PATH ||
      join(process.env.APPDATA || join(os.homedir(), "AppData", "Roaming"), "Alf", "data", "sites.json")
  );

  app.get("/settings/sites", (_req, res) => {
    try {
      if (!existsSync(sitesConfigPath)) {
        res.json({ catalog: SUPPORTED_CMS_CATALOG, sites: [] });
        return;
      }
      const parsed = JSON.parse(readFileSync(sitesConfigPath, "utf-8"));
      const rawSites: StoredSiteEntry[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.sites)
          ? parsed.sites
          : [];
      res.json({
        catalog: SUPPORTED_CMS_CATALOG,
        sites: rawSites.map(sanitizeSiteForUi),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post("/settings/sites", (req, res) => {
    try {
      const body = req.body as {
        id?: string;
        name?: string;
        type?: string;
        url?: string;
        username?: string;
        app_password?: string;
        config?: Record<string, string>;
      };
      const existingRaw = existsSync(sitesConfigPath)
        ? JSON.parse(readFileSync(sitesConfigPath, "utf-8"))
        : [];
      const existingSites: StoredSiteEntry[] = Array.isArray(existingRaw)
        ? existingRaw
        : Array.isArray(existingRaw?.sites)
          ? existingRaw.sites
          : [];
      const id =
        String(body.id || "").trim() ||
        `site-${Date.now().toString(36)}`;
      const prev = existingSites.find((s) => s.id === id);
      const prevCfg = prev ? normalizeSiteConfig(prev) : {};
      const mergedCfg = {
        ...prevCfg,
        ...normalizeSiteConfig({
          url: body.url,
          username: body.username,
          app_password: body.app_password,
          config: body.config,
        }),
      };
      const normType = validateSiteEntry(String(body.type || "wordpress"), mergedCfg);
      const entry: StoredSiteEntry = {
        id,
        name: String(body.name || mergedCfg.site_url || mergedCfg.project_id || mergedCfg.site_id || mergedCfg.content_dir || id).trim(),
        type: normType,
        url: mergedCfg.site_url || "",
        username: mergedCfg.username || "",
        app_password: mergedCfg.app_password || "",
        config: mergedCfg,
        updatedAt: new Date().toISOString(),
      };
      const next = [...existingSites.filter((s) => s.id !== id), entry];
      mkdirSync(dirname(sitesConfigPath), { recursive: true });
      writeFileSync(sitesConfigPath, JSON.stringify({ sites: next }, null, 2) + "\n", "utf-8");
      res.json({
        ok: true,
        site: sanitizeSiteForUi(entry),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete("/settings/sites/:id", (req, res) => {
    try {
      if (!existsSync(sitesConfigPath)) {
        res.json({ ok: true });
        return;
      }
      const parsed = JSON.parse(readFileSync(sitesConfigPath, "utf-8"));
      const rawSites: StoredSiteEntry[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.sites)
          ? parsed.sites
          : [];
      const next = rawSites.filter((s) => s.id !== req.params.id);
      mkdirSync(dirname(sitesConfigPath), { recursive: true });
      writeFileSync(sitesConfigPath, JSON.stringify({ sites: next }, null, 2) + "\n", "utf-8");
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post("/settings/sites/test", async (req, res) => {
    try {
      const { id } = req.body as { id?: string };
      if (!existsSync(sitesConfigPath)) {
        res.status(404).json({ ok: false, error: "Aucun site configuré." });
        return;
      }
      const parsed = JSON.parse(readFileSync(sitesConfigPath, "utf-8"));
      const rawSites: StoredSiteEntry[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.sites)
          ? parsed.sites
          : [];
      const site = rawSites.find((s) => s.id === id);
      if (!site) {
        res.status(404).json({ ok: false, error: "Site introuvable." });
        return;
      }
      const result = await testSiteConnection(site);
      res.json(result);
    } catch (err) {
      res.json({
        ok: false,
        message: `Échec de connexion : ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });

  // --- Comptes messagerie IMAP/SMTP locaux (secrets masqués sur GET) ---
  const mailAccountsPath = resolve(
    process.env.ALF_MAIL_ACCOUNTS_PATH ||
      join(process.env.APPDATA || join(os.homedir(), "AppData", "Roaming"), "Alf", "data", "mail-accounts.json")
  );

  function readMailAccounts(): Array<Record<string, unknown>> {
    if (!existsSync(mailAccountsPath)) return [];
    const parsed = JSON.parse(readFileSync(mailAccountsPath, "utf-8"));
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.accounts) ? parsed.accounts : [];
  }

  app.get("/settings/mail", (_req, res) => {
    try {
      const accounts = readMailAccounts().map((a) => ({
        id: a.id,
        label: a.label,
        email: a.email,
        imap_host: a.imap_host,
        imap_port: a.imap_port,
        smtp_host: a.smtp_host,
        smtp_port: a.smtp_port,
        tls: a.tls !== false,
        has_password: Boolean(a.password),
      }));
      res.json({ accounts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/settings/mail", async (req, res) => {
    try {
      const body = req.body as {
        id?: string;
        label?: string;
        email?: string;
        imap_host?: string;
        imap_port?: number;
        smtp_host?: string;
        smtp_port?: number;
        password?: string;
        tls?: boolean;
      };
      const email = String(body.email || "").trim();
      if (!email || !email.includes("@")) {
        res.status(400).json({ error: "Adresse email invalide." });
        return;
      }
      const imapHost = String(body.imap_host || "").trim();
      const smtpHost = String(body.smtp_host || "").trim();
      if (!imapHost || !smtpHost) {
        res.status(400).json({ error: "Serveurs IMAP et SMTP requis." });
        return;
      }
      const id = String(body.id || "").trim() || `mail-${Date.now().toString(36)}`;
      const existing = readMailAccounts();
      const prev = existing.find((a) => a.id === id);
      const entry = {
        id,
        label: String(body.label || email).trim(),
        email,
        imap_host: imapHost,
        imap_port: Number(body.imap_port) || 993,
        smtp_host: smtpHost,
        smtp_port: Number(body.smtp_port) || 465,
        tls: body.tls !== false,
        password: body.password ? String(body.password) : String(prev?.password || ""),
        updatedAt: new Date().toISOString(),
      };
      const next = [...existing.filter((a) => a.id !== id), entry];
      mkdirSync(dirname(mailAccountsPath), { recursive: true });
      writeFileSync(mailAccountsPath, JSON.stringify({ accounts: next }, null, 2) + "\n", "utf-8");
      const emailReload = await mcp.reloadEmailServer().catch(() => null);
      res.json({
        ok: true,
        reloaded: Boolean(emailReload?.connected),
        account: {
          id: entry.id,
          label: entry.label,
          email: entry.email,
          imap_host: entry.imap_host,
          imap_port: entry.imap_port,
          smtp_host: entry.smtp_host,
          smtp_port: entry.smtp_port,
          tls: entry.tls,
          has_password: Boolean(entry.password),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/settings/mail/:id", async (req, res) => {
    try {
      const existing = readMailAccounts();
      const next = existing.filter((a) => a.id !== req.params.id);
      mkdirSync(dirname(mailAccountsPath), { recursive: true });
      writeFileSync(mailAccountsPath, JSON.stringify({ accounts: next }, null, 2) + "\n", "utf-8");
      const emailReload = await mcp.reloadEmailServer().catch(() => null);
      res.json({ ok: next.length !== existing.length, reloaded: Boolean(emailReload?.connected) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Serveurs MCP tiers ajoutés par l'utilisateur (garde-fou anti-empiètement Packs Pro) ---
  const userMcpPath = resolve(
    process.env.ALF_USER_MCP_PATH ||
      join(process.env.APPDATA || join(os.homedir(), "AppData", "Roaming"), "Alf", "data", "user-mcp.json")
  );
  const RESERVED_PRO_IDS = new Set([
    "pack-agence",
    "pack-media-rp",
    "pack-prospection-tpe",
    "mcp-eval-pro",
    "pack-association",
    "email",
    "instagram",
    "dev",
    "websearch",
    "wordpress",
    "prospection",
    "analytics",
    "google-workspace",
  ]);

  function readUserMcp(): Array<Record<string, unknown>> {
    if (!existsSync(userMcpPath)) return [];
    const parsed = JSON.parse(readFileSync(userMcpPath, "utf-8"));
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.servers) ? parsed.servers : [];
  }

  app.get("/settings/mcp-extensions", (_req, res) => {
    try {
      res.json({ servers: readUserMcp() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/settings/mcp-extensions", async (req, res) => {
    try {
      const body = req.body as {
        id?: string;
        command?: string;
        args?: string | string[];
        description?: string;
        require_validation?: boolean;
      };
      const rawId = String(body.id || "")
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "")
        .trim();
      const command = String(body.command || "").trim();
      const argsList = Array.isArray(body.args)
        ? body.args.map((x) => String(x).trim()).filter(Boolean)
        : String(body.args || "")
            .split(/\s+/)
            .map((x) => x.trim())
            .filter(Boolean);

      if (!rawId || !command) {
        res.status(400).json({ error: "ID et commande du serveur MCP requis." });
        return;
      }
      if (RESERVED_PRO_IDS.has(rawId) || rawId.startsWith("alf-pro-")) {
        res.status(403).json({
          error: `L'identifiant "${rawId}" est réservé à Alf Core ou aux Packs Pro. Choisissez un autre nom pour votre extension tierce.`,
        });
        return;
      }
      const joinedArgs = argsList.join(" ").toLowerCase();
      if (
        joinedArgs.includes("01_alf_pro\\packages\\pack-") ||
        joinedArgs.includes("01_alf_pro/packages/pack-")
      ) {
        res.status(403).json({
          error: "Les Packs Alf Pro s'installent via leur licence Ed25519 dans %APPDATA%\\Alf\\plugins\\, pas comme MCP tiers.",
        });
        return;
      }

      const ALLOWED_MCP_COMMANDS = new Set([
        "node",
        "node.exe",
        "npx",
        "npx.cmd",
        "python",
        "python.exe",
        "python3",
        "python3.exe",
        "uvx",
        "uvx.exe",
        "bun",
        "bun.exe",
      ]);
      if (!ALLOWED_MCP_COMMANDS.has(basename(command).toLowerCase())) {
        res.status(403).json({
          error: `Commande MCP non autorisée ("${basename(command)}"). Autorisées : node, npx, python, python3, uvx, bun.`,
        });
        return;
      }

      const entry = {
        id: rawId,
        command,
        args: argsList,
        description: String(body.description || `Extension MCP ${rawId}`).trim(),
        require_validation: body.require_validation !== false,
        group: "extension",
        updatedAt: new Date().toISOString(),
      };
      const existing = readUserMcp();
      const next = [...existing.filter((s) => s.id !== rawId), entry];
      mkdirSync(dirname(userMcpPath), { recursive: true });
      const userMcpTmp = `${userMcpPath}.tmp`;
      writeFileSync(userMcpTmp, JSON.stringify({ servers: next }, null, 2) + "\n", "utf-8");
      renameSync(userMcpTmp, userMcpPath);
      const liveStatus = await mcp.addOrReloadServer(
        entry.id,
        {
          command: entry.command,
          args: entry.args,
          domains: ["general"],
          description: entry.description,
        },
        "extension"
      );
      if (entry.require_validation) {
        registerPluginSecurityRules(mcp.getServerToolNames(entry.id), []);
      }
      res.json({ ok: true, server: entry, status: liveStatus });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/settings/mcp-extensions/reload", async (_req, res) => {
    try {
      const list = readUserMcp();
      const results = [];
      for (const s of list) {
        if (!s || typeof s.id !== "string" || typeof s.command !== "string") continue;
        const st = await mcp.addOrReloadServer(
          s.id,
          {
            command: s.command,
            args: Array.isArray(s.args) ? s.args.map(String) : [],
            domains: ["general"],
            description: String(s.description || `Extension MCP ${s.id}`),
          },
          "extension"
        );
        if (s.require_validation !== false) {
          registerPluginSecurityRules(mcp.getServerToolNames(s.id), []);
        }
        results.push(st);
      }
      res.json({ ok: true, reloaded: results.length, servers: results });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/settings/mcp-extensions/:id", async (req, res) => {
    try {
      const existing = readUserMcp();
      const next = existing.filter((s) => s.id !== req.params.id);
      mkdirSync(dirname(userMcpPath), { recursive: true });
      writeFileSync(userMcpPath, JSON.stringify({ servers: next }, null, 2) + "\n", "utf-8");
      await mcp.removeServer(req.params.id);
      res.json({ ok: next.length !== existing.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- POST /memory : mettre à jour la mémoire persistante ---
  app.post("/memory", (req, res) => {
    const { memory } = req.body as { memory?: string };
    if (typeof memory !== "string") {
      res.status(400).json({ error: "Contenu mémoire invalide" });
      return;
    }
    try {
      savePersistentMemory(memory);
      orchestrator?.resetAllConversations();
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Erreur écriture mémoire" });
    }
  });

  // --- POST /memory/append : ajouter rapidement une entrée datée ---
  app.post("/memory/append", (req, res) => {
    const { note, categorie, tags, expires_in_days } = (req.body || {}) as {
      note?: string;
      categorie?: MemoryCategory;
      tags?: string | string[];
      expires_in_days?: number;
    };
    if (!note || typeof note !== "string" || !note.trim()) {
      res.status(400).json({ error: "Note vide" });
      return;
    }
    try {
      const cat: MemoryCategory =
        categorie === "directives" ||
        categorie === "projets" ||
        categorie === "ecosysteme" ||
        categorie === "jalons" ||
        categorie === "faits" ||
        categorie === "journal"
          ? categorie
          : "journal";
      const result = appendMemoryEntry(note, cat, {
        tags,
        expiresInDays: typeof expires_in_days === "number" ? expires_in_days : undefined,
      });
      orchestrator?.resetAllConversations();
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erreur ajout mémoire",
      });
    }
  });

  // --- GET /memory/search : recherche structurée plein texte (SQLite FTS5) ---
  app.get("/memory/search", (req, res) => {
    try {
      const q = String(req.query.q || "");
      const limit = Number(req.query.limit || 10);
      const results = searchStructuredMemories(q, Number.isFinite(limit) ? limit : 10);
      res.json({ ok: true, count: results.length, results });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erreur recherche mémoire",
      });
    }
  });

  // --- DELETE /memory/:id : supprimer un souvenir structuré ---
  app.delete("/memory/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "ID mémoire invalide" });
      return;
    }
    try {
      const deleted = deleteStructuredMemory(id);
      if (deleted) orchestrator?.resetAllConversations();
      res.json({ ok: true, deleted, id });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erreur suppression mémoire",
      });
    }
  });

  // --- POST /toggle-demo : basculer manuellement entre démo et connecté ---
  app.post("/toggle-demo", (req, res) => {
    const { demo } = req.body as { demo?: boolean };
    forceDemoMode = typeof demo === "boolean" ? demo : !forceDemoMode;
    console.log(`[Orchestrateur] Mode forcé démo basculé à : ${forceDemoMode}`);
    res.json({ demoMode: forceDemoMode || !Boolean(apiKey) });
  });

  // --- POST /api-key : mise à jour de la clé API à chaud ---
  app.post("/api-key", (req, res) => {
    const rbac = canActiveProfileAccessModule("settings");
    if (!rbac.allowed) {
      res.status(403).json({ error: rbac.message });
      return;
    }
    const { apiKey: newKey } = req.body as { apiKey?: string };
    if (!newKey || typeof newKey !== "string" || !newKey.trim()) {
      res.status(400).json({ error: "Clé API invalide" });
      return;
    }
    apiKey = newKey.trim();
    process.env.GEMINI_API_KEY = apiKey;
    orchestrator = new Orchestrator(apiKey, mcp);
    forceDemoMode = false;
    console.log("[Orchestrateur] Nouvelle clé API configurée avec succès.");
    res.json({ ok: true });
  });

  // --- GET /tools : liste des outils disponibles ---
  app.get("/tools", (_req, res) => {
    res.json({
      all: mcp.getAllTools(),
      byDomain: mcp.getToolsByDomain(),
    });
  });

  // --- Routes CRM / Pipeline & Dossiers (accès direct MCP sans coût LLM) ---
  app.get("/crm/overview", async (_req, res) => {
    if (forceDemoMode || !orchestrator) {
      const demo = getDemoCrmData();
      res.json({
        briefing: demo.overview,
        prospects: demo.prospects,
        dossiers: demo.dossiers,
      });
      return;
    }
    try {
      const [briefingRaw, prospectsRaw, dossiersRaw] = await Promise.all([
        mcp.callTool("briefing_du_jour", {}),
        mcp.callTool("list_prospects", { limit: 100 }),
        mcp.callTool("list_dossiers", { include_closed: false, limit: 100 }),
      ]);
      res.json({
        briefing: JSON.parse(briefingRaw),
        prospects: JSON.parse(prospectsRaw),
        dossiers: JSON.parse(dossiersRaw),
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- GET /jarvis/briefing : synthèse matinale lecture seule (zéro coût LLM) ---
  app.get("/jarvis/briefing", async (_req, res) => {
    const generatedAt = new Date().toISOString();
    const servers = mcp.getStatus();
    const connectedCount = servers.filter((s) => s.connected).length;
    const offlineServers = servers.filter((s) => !s.connected).map((s) => s.id);

    if (forceDemoMode || !orchestrator) {
      const demo = getDemoCrmData();
      res.json({
        ok: true,
        generatedAt,
        demoMode: true,
        counts: {
          repliedProspects: demo.overview.replied_prospects?.length ?? 0,
          dueFollowups: demo.overview.due_followups?.length ?? 0,
          draftsWaiting: demo.overview.drafts_waiting_in_thunderbird?.length ?? 0,
          priorityDossiers: demo.overview.priority_or_due_dossiers?.length ?? 0,
          unreadEmails: 0,
          memoriesCount: searchStructuredMemories("", 50).length,
          mcpConnected: connectedCount,
          mcpTotal: servers.length,
        },
        offlineServers,
        activeNotes: searchStructuredMemories("", 3).map((m) => ({
          id: m.id,
          category: m.category,
          content: m.content,
        })),
      });
      return;
    }

    const [crmSettled, mailSettled] = await Promise.allSettled([
      mcp.callTool("briefing_du_jour", {}),
      mcp.callTool("lister_emails_non_lus", {}),
    ]);

    let repliedProspects = 0;
    let dueFollowups = 0;
    let draftsWaiting = 0;
    let priorityDossiers = 0;
    if (crmSettled.status === "fulfilled") {
      try {
        const b = JSON.parse(crmSettled.value) as Record<string, unknown[]>;
        repliedProspects = Array.isArray(b.replied_prospects) ? b.replied_prospects.length : 0;
        dueFollowups = Array.isArray(b.due_followups) ? b.due_followups.length : 0;
        draftsWaiting = Array.isArray(b.drafts_waiting_in_thunderbird)
          ? b.drafts_waiting_in_thunderbird.length
          : 0;
        priorityDossiers = Array.isArray(b.priority_or_due_dossiers)
          ? b.priority_or_due_dossiers.length
          : 0;
      } catch {
        // ignore parse failure on individual source
      }
    }

    let unreadEmails = 0;
    if (mailSettled.status === "fulfilled") {
      try {
        const m = JSON.parse(mailSettled.value) as { emails?: unknown[]; total?: number } | unknown[];
        unreadEmails = Array.isArray(m)
          ? m.length
          : typeof m.total === "number"
            ? m.total
            : Array.isArray(m.emails)
              ? m.emails.length
              : 0;
      } catch {
        // ignore parse failure on individual source
      }
    }

    const allNotes = searchStructuredMemories("", 100);
    const activeNotes = allNotes
      .filter((n) => n.category === "projets" || n.category === "faits" || n.category === "journal")
      .slice(0, 3)
      .map((n) => ({ id: n.id, category: n.category, content: n.content }));

    res.json({
      ok: true,
      generatedAt,
      demoMode: false,
      counts: {
        repliedProspects,
        dueFollowups,
        draftsWaiting,
        priorityDossiers,
        unreadEmails,
        memoriesCount: allNotes.length,
        mcpConnected: connectedCount,
        mcpTotal: servers.length,
      },
      offlineServers,
      activeNotes,
    });
  });

  app.post("/crm/sync-imap", async (req, res) => {
    try {
      const { compte = "thefrenchmiller", days_back = 30 } = (req.body || {}) as {
        compte?: string;
        days_back?: number;
      };
      const raw = await mcp.callTool("sync_imap_activity", { compte, days_back });
      try {
        res.json(JSON.parse(raw));
      } catch {
        res.status(500).json({ error: raw });
      }
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/crm/prospect", async (req, res) => {
    const payload = (req.body as Record<string, unknown>) || {};
    if (forceDemoMode || !orchestrator) {
      res.json(upsertDemoProspect(payload));
      return;
    }
    try {
      const raw = await mcp.callTool("upsert_prospect", payload);
      try {
        res.json(JSON.parse(raw));
      } catch {
        res.status(400).json({ error: raw });
      }
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/crm/dossier", async (req, res) => {
    const payload = (req.body as Record<string, unknown>) || {};
    if (forceDemoMode || !orchestrator) {
      res.json(upsertDemoDossier(payload));
      return;
    }
    try {
      const raw = await mcp.callTool("upsert_dossier", payload);
      try {
        res.json(JSON.parse(raw));
      } catch {
        res.status(400).json({ error: raw });
      }
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- Routes Radar Veille Réseaux Sociaux ---
  app.get("/radar/status", async (_req, res) => {
    if (forceDemoMode || !orchestrator) {
      res.json(getDemoCrmData().radarStatus);
      return;
    }
    try {
      const raw = await mcp.callTool("get_radar_status", {});
      res.json(JSON.parse(raw));
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/radar/signals", async (req, res) => {
    if (forceDemoMode || !orchestrator) {
      res.json({ signals: getDemoCrmData().radarSignals });
      return;
    }
    try {
      const status = String(req.query.status || "NEW");
      const platform = String(req.query.platform || "ALL");
      const segment = String(req.query.segment || "ALL");
      const raw = await mcp.callTool("list_social_signals", {
        status,
        platform,
        segment,
        limit: 50,
      });
      res.json({ signals: JSON.parse(raw) });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/radar/run", async (req, res) => {
    try {
      const { segment = "ALL", only_if_not_run_today = false } =
        (req.body || {}) as {
          segment?: string;
          only_if_not_run_today?: boolean;
        };
      const raw = await mcp.callTool("run_social_radar", {
        trigger: "manual",
        only_if_not_run_today,
        segment,
      });
      try {
        res.json(JSON.parse(raw));
      } catch {
        res.status(500).json({ error: raw });
      }
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/radar/signals/:id/dismiss", async (req, res) => {
    try {
      const id = Number(req.params.id);
      const raw = await mcp.callTool("dismiss_social_signal", { id });
      res.json(JSON.parse(raw));
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- Routes Reporting & Dashboards HTML The French Miller ---
  app.get("/reports/list", async (_req, res) => {
    try {
      const raw = await mcp.callTool("analytics_list_reports", {});
      res.json({ reports: JSON.parse(raw) });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/reports/view/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (id === 9901 || forceDemoMode || !orchestrator) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(getDemoDashboardHtml());
      return;
    }
    try {
      const raw = await mcp.callTool("analytics_get_report", { id });
      const report = JSON.parse(raw) as { file_path?: string } | null;
      if (!report?.file_path || !existsSync(report.file_path)) {
        res.status(404).send("Dashboard introuvable.");
        return;
      }
      const html = readFileSync(report.file_path, "utf-8");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(html);
    } catch (error) {
      res
        .status(500)
        .send(error instanceof Error ? error.message : "Erreur lecture rapport");
    }
  });

  // --- Paramétrage Clients, Com/Templates & Facturation Mensuelle The French Miller ---
  app.get("/reporting/clients", async (_req, res) => {
    if (forceDemoMode || !orchestrator) {
      res.json(getDemoClientsHubResponse(PORT));
      return;
    }
    try {
      const savedMap = loadClientsConfigMap();
      const folderNames = new Set<string>(Object.keys(savedMap));

      if (existsSync(TFM_CLIENTS_ROOT)) {
        const entries = readdirSync(TFM_CLIENTS_ROOT, { withFileTypes: true });
        for (const e of entries) {
          if (
            e.isDirectory() &&
            !e.name.startsWith(".") &&
            !e.name.startsWith("01_") &&
            !/^archives?(?:$|[\s_-])/i.test(e.name)
          ) {
            folderNames.add(e.name);
          }
        }
      }

      let allReports: Array<{
        id: number;
        client_name?: string;
        period?: string;
        title?: string;
        file_path?: string;
        created_at?: string;
      }> = [];
      try {
        const rawReports = await mcp.callTool("analytics_list_reports", {});
        allReports = JSON.parse(rawReports);
      } catch {
        allReports = [];
      }

      const clients = Array.from(folderNames)
        .sort((a, b) => a.localeCompare(b, "fr"))
        .map((folderName) => {
          const profile = mergeClientProfile(folderName, savedMap[folderName]);
          const reportingDir = join(TFM_CLIENTS_ROOT, folderName, "03_REPORTING_ANALYTICS");
          const adminDir = getClientInvoiceBaseDir(folderName, profile.display_name);
          let pendingCsvFiles: string[] = [];
          let monthlyFolders: string[] = [];

          if (existsSync(reportingDir)) {
            try {
              const items = readdirSync(reportingDir, { withFileTypes: true });
              pendingCsvFiles = items
                .filter((it) => it.isFile() && /\.(csv|tsv)$/i.test(it.name))
                .map((it) => it.name)
                .sort();
              monthlyFolders = items
                .filter((it) => it.isDirectory() && /^\d{4}-\d{2}/.test(it.name))
                .map((it) => it.name)
                .sort()
                .reverse();
            } catch {
              // ignore read error
            }
          }

          const cKey = compactClientKey(profile.display_name || folderName);
          const clientReports = allReports
            .filter((r) => {
              const rk = compactClientKey(r.client_name || "");
              return rk && (rk === cKey || rk.includes(cKey) || cKey.includes(rk));
            })
            .reduce<typeof allReports>((acc, cur) => {
              if (!acc.some((x) => x.period === cur.period)) {
                acc.push(cur);
              }
              return acc;
            }, [])
            .sort((a, b) => String(b.period || "").localeCompare(String(a.period || "")));

          const invoices = listClientInvoices(folderName, profile.display_name).map((inv) => ({
            ...inv,
            preview_url: `http://localhost:${PORT}/reporting/invoice/view?folder=${encodeURIComponent(
              folderName
            )}&file=${encodeURIComponent(inv.rel_path)}`,
          }));

          return {
            ...profile,
            reporting_dir: reportingDir.replace(/\\/g, "/"),
            admin_dir: adminDir.replace(/\\/g, "/"),
            reporting_dir_exists: existsSync(reportingDir),
            pending_csv_count: pendingCsvFiles.length,
            pending_csv_files: pendingCsvFiles,
            monthly_folders: monthlyFolders,
            billing_due: isClientBillingDue(profile),
            invoices,
            reports: clientReports.map((r) => ({
              id: r.id,
              period: r.period || "",
              title: r.title || "",
              preview_url: `http://localhost:${PORT}/reports/view/${r.id}`,
              created_at: r.created_at || "",
            })),
          };
        });

      res.json({
        clients_root: TFM_CLIENTS_ROOT,
        agency_billing: loadAgencyBillingProfile(),
        clients,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/reporting/clients/:folder/archive", (req, res) => {
    try {
      const folderName = String(req.params.folder || "").trim();
      if (!folderName) {
        res.status(400).json({ error: "Nom de dossier client requis." });
        return;
      }
      const archived = Boolean((req.body as { archived?: boolean })?.archived ?? true);
      const savedMap = loadClientsConfigMap();
      const merged = mergeClientProfile(folderName, {
        ...(savedMap[folderName] || {}),
        archived,
      });
      savedMap[folderName] = merged;
      saveClientsConfigMap(savedMap);
      res.json({ ok: true, client: merged });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/reporting/clients", async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<ClientReportingProfile> & {
        create_folder?: boolean;
      };
      const rawFolder = String(body.folder_name || body.display_name || "")
        .replace(/[<>:"/\\|?*]/g, "")
        .trim();
      if (!rawFolder) {
        res.status(400).json({ error: "Nom de client ou de dossier requis." });
        return;
      }

      const displayName = String(body.display_name || rawFolder).trim();
      const folderName = body.folder_name ? rawFolder : rawFolder.toUpperCase();

      if (body.create_folder && existsSync(TFM_CLIENTS_ROOT)) {
        const clientBase = join(TFM_CLIENTS_ROOT, folderName);
        mkdirSync(join(clientBase, "02_VISUELS_ET_VIDEOS"), { recursive: true });
        mkdirSync(join(clientBase, "03_REPORTING_ANALYTICS"), { recursive: true });
        if (existsSync(TFM_FACTURES_ROOT)) {
          mkdirSync(
            join(getClientInvoiceBaseDir(folderName, displayName), String(new Date().getFullYear())),
            { recursive: true }
          );
        }
      } else if (existsSync(join(TFM_CLIENTS_ROOT, folderName))) {
        mkdirSync(join(TFM_CLIENTS_ROOT, folderName, "03_REPORTING_ANALYTICS"), {
          recursive: true,
        });
      }

      const savedMap = loadClientsConfigMap();
      const prev = mergeClientProfile(folderName, savedMap[folderName]);

      const cleanFollowers: ClientReportingProfile["followers"] = {};
      for (const plat of ["facebook", "instagram", "tiktok", "youtube"] as const) {
        const val = body.followers?.[plat];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          const n = Number(val);
          if (Number.isFinite(n) && n >= 0) cleanFollowers[plat] = Math.round(n);
        } else if (body.followers === undefined && prev.followers?.[plat] !== undefined) {
          cleanFollowers[plat] = prev.followers[plat];
        }
      }

      const updated: ClientReportingProfile = {
        ...prev,
        folder_name: folderName,
        display_name: displayName,
        sector: body.sector !== undefined ? String(body.sector).trim() : prev.sector,
        platforms:
          Array.isArray(body.platforms) && body.platforms.length > 0
            ? body.platforms.map((p) => String(p).toLowerCase())
            : prev.platforms,
        followers: cleanFollowers,
        notes: body.notes !== undefined ? String(body.notes).trim() : prev.notes,
        semantic_field: body.semantic_field
          ? {
              tone: String(body.semantic_field.tone ?? prev.semantic_field.tone).trim(),
              keywords: String(body.semantic_field.keywords ?? prev.semantic_field.keywords).trim(),
              avoid: String(body.semantic_field.avoid ?? prev.semantic_field.avoid).trim(),
            }
          : prev.semantic_field,
        communication: body.communication
          ? {
              contact_name: String(body.communication.contact_name ?? prev.communication.contact_name).trim(),
              contact_email: String(body.communication.contact_email ?? prev.communication.contact_email).trim(),
              contact_phone: String(body.communication.contact_phone ?? prev.communication.contact_phone).trim(),
              preferred_channel: String(body.communication.preferred_channel ?? prev.communication.preferred_channel).trim(),
              cadence: String(body.communication.cadence ?? prev.communication.cadence).trim(),
            }
          : prev.communication,
        templates: Array.isArray(body.templates)
          ? body.templates
              .filter((t) => t && String(t.name || "").trim())
              .map((t, idx) => ({
                id: String(t.id || `tpl-${Date.now()}-${idx}`),
                name: String(t.name).trim(),
                channel: String(t.channel || "other").trim(),
                structure: String(t.structure || "").trim(),
              }))
          : prev.templates,
        billing: body.billing
          ? {
              monthly_amount_ht:
                body.billing.monthly_amount_ht !== undefined &&
                body.billing.monthly_amount_ht !== null &&
                String(body.billing.monthly_amount_ht).trim() !== ""
                  ? Number(body.billing.monthly_amount_ht)
                  : null,
              vat_rate: Number(body.billing.vat_rate ?? prev.billing.vat_rate ?? 0),
              service_label: String(body.billing.service_label ?? prev.billing.service_label).trim(),
              issue_day: Math.min(28, Math.max(1, Number(body.billing.issue_day ?? prev.billing.issue_day ?? 1))),
              payment_terms: String(body.billing.payment_terms ?? prev.billing.payment_terms).trim(),
              billing_email: String(body.billing.billing_email ?? prev.billing.billing_email).trim(),
              client_legal_name: String(body.billing.client_legal_name ?? prev.billing.client_legal_name).trim(),
              client_address: String(body.billing.client_address ?? prev.billing.client_address).trim(),
              client_siret: String(body.billing.client_siret ?? prev.billing.client_siret).trim(),
              client_number: String(body.billing.client_number ?? prev.billing.client_number ?? "").trim(),
              payment_link: String(body.billing.payment_link ?? prev.billing.payment_link ?? "").trim(),
              auto_billing_enabled: Boolean(body.billing.auto_billing_enabled),
              last_invoiced_period: String(body.billing.last_invoiced_period ?? prev.billing.last_invoiced_period).trim(),
            }
          : prev.billing,
      };

      savedMap[folderName] = updated;
      saveClientsConfigMap(savedMap);

      try {
        await mcp.callTool("analytics_upsert_client", {
          name: updated.display_name,
          sector: updated.sector || undefined,
          notes: updated.notes || undefined,
        });
      } catch {
        // non bloquant
      }

      res.json({ ok: true, client: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/reporting/agency-billing", (req, res) => {
    const rbac = canActiveProfileAccessModule("billing");
    if (!rbac.allowed) {
      res.status(403).json({ error: rbac.message });
      return;
    }
    try {
      const updated = saveAgencyBillingProfile(req.body || {});
      res.json({ ok: true, agency_billing: updated });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/reporting/clients/invoice", (req, res) => {
    const rbac = canActiveProfileAccessModule("billing");
    if (!rbac.allowed) {
      res.status(403).json({ error: rbac.message });
      return;
    }
    if (forceDemoMode || !orchestrator) {
      const period = String((req.body as { period?: string })?.period || "2026-12");
      res.json({
        ok: true,
        invoice_number: "111",
        filename: `FACTURE_${period}_111_STUDIO_NOVA_DEMO.html`,
        file_path: "DEMO://STUDIO_NOVA_DEMO/01_ADMIN_&_FINANCE/FACTURE_DEMO.html",
        preview_url: `http://localhost:${PORT}/reporting/invoice/view?demo=1`,
        amount_ht: 450,
        vat_amount: 0,
        amount_ttc: 450,
        period,
      });
      return;
    }
    try {
      const { folder_name, period, custom_amount_ht, custom_service_label } =
        (req.body || {}) as {
          folder_name?: string;
          period?: string;
          custom_amount_ht?: number;
          custom_service_label?: string;
        };
      if (!folder_name || !period || !/^\d{4}-\d{2}$/.test(period)) {
        res.status(400).json({ error: "folder_name et period (YYYY-MM) requis." });
        return;
      }
      const invoice = generateClientInvoiceHtml({
        folder_name,
        period,
        custom_amount_ht,
        custom_service_label,
        port: PORT,
      });
      res.json(invoice);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/reporting/invoice/view", (req, res) => {
    const rbac = canActiveProfileAccessModule("billing");
    if (!rbac.allowed) {
      res.status(403).send(rbac.message || "Accès facturation réservé au Dirigeant.");
      return;
    }
    if (String(req.query.demo || "") === "1" || forceDemoMode || !orchestrator) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(getDemoInvoiceHtml());
      return;
    }
    try {
      const folder = String(req.query.folder || "").replace(/[<>:"/\\|?*]/g, "").trim();
      const file = String(req.query.file || "").trim();
      if (!folder || !file || folder.includes("..") || file.includes("..")) {
        res.status(400).send("Paramètres facture invalides.");
        return;
      }
      const savedMap = loadClientsConfigMap();
      const profile = mergeClientProfile(folder, savedMap[folder]);
      const target = resolveInvoiceFilePath(folder, file, profile.display_name);
      if (!target) {
        res.status(404).send("Facture introuvable.");
        return;
      }
      if (/\.pdf$/i.test(target)) {
        res.setHeader("Content-Type", "application/pdf");
        res.send(readFileSync(target));
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(readFileSync(target, "utf-8"));
    } catch (error) {
      res.status(500).send(error instanceof Error ? error.message : "Erreur lecture facture");
    }
  });

  // --- Routes OAuth 2.0 Google Workspace (Drive, Sheets, Docs) ---
  const GOOGLE_OAUTH_REDIRECT = `http://localhost:${PORT}/google/oauth/callback`;
  const GOOGLE_OAUTH_SCOPES = [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/documents",
  ].join(" ");

  function getGoogleOAuthPaths() {
    return {
      credentialsPath: resolve(
        process.env.GOOGLE_CREDENTIALS_PATH ||
          "D:/Documents/TFM_CLES_API_LOCAL/gdrive-credentials.json"
      ),
      tokenPath: resolve(
        process.env.GOOGLE_TOKEN_PATH ||
          "D:/Documents/TFM_CLES_API_LOCAL/alf-google-token.json"
      ),
    };
  }

  app.get("/google/status", (_req, res) => {
    const { credentialsPath, tokenPath } = getGoogleOAuthPaths();
    const hasCredentials = existsSync(credentialsPath);
    const hasToken = existsSync(tokenPath);
    res.json({
      connected: hasCredentials && hasToken,
      hasCredentials,
      hasToken,
      credentialsPath,
      tokenPath,
    });
  });

  app.get("/google/oauth/url", (_req, res) => {
    try {
      const { credentialsPath } = getGoogleOAuthPaths();
      if (!existsSync(credentialsPath)) {
        res.status(400).json({
          error: `Fichier credentials introuvable : ${credentialsPath}`,
        });
        return;
      }
      const raw = JSON.parse(readFileSync(credentialsPath, "utf-8"));
      const cfg = raw.installed || raw.web;
      if (!cfg?.client_id) {
        res.status(400).json({ error: "client_id manquant dans gdrive-credentials.json" });
        return;
      }

      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", cfg.client_id);
      authUrl.searchParams.set("redirect_uri", GOOGLE_OAUTH_REDIRECT);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", GOOGLE_OAUTH_SCOPES);
      authUrl.searchParams.set("access_type", "offline");
      authUrl.searchParams.set("prompt", "consent");

      res.json({ authUrl: authUrl.toString() });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/google/oauth/callback", async (req, res) => {
    const code = String(req.query.code || "");
    const oauthErr = String(req.query.error || "");

    if (oauthErr || !code) {
      res
        .status(400)
        .send(
          `<html><body style="background:#0a030d;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><h2>Connexion annulée</h2><p>${oauthErr || "Code OAuth manquant."}</p></body></html>`
        );
      return;
    }

    try {
      const { credentialsPath, tokenPath } = getGoogleOAuthPaths();
      const raw = JSON.parse(readFileSync(credentialsPath, "utf-8"));
      const cfg = raw.installed || raw.web;

      const body = new URLSearchParams({
        code,
        client_id: cfg.client_id,
        client_secret: cfg.client_secret,
        redirect_uri: GOOGLE_OAUTH_REDIRECT,
        grant_type: "authorization_code",
      });

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(10000),
      });

      const tokens = (await tokenRes.json()) as Record<string, unknown>;
      if (!tokenRes.ok || tokens.error) {
        throw new Error(
          String(tokens.error_description || tokens.error || `HTTP ${tokenRes.status}`)
        );
      }

      if (typeof tokens.expires_in === "number") {
        tokens.expiry_date = Date.now() + tokens.expires_in * 1000;
      }

      mkdirSync(dirname(tokenPath), { recursive: true });
      writeFileSync(tokenPath, JSON.stringify(tokens, null, 2), "utf-8");

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`<!DOCTYPE html><html lang="fr"><body style="background:#0a030d;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
        <div style="max-width:460px;padding:36px;border-radius:18px;background:#14081a;border:1px solid #712882;text-align:center;">
          <div style="font-size:36px;margin-bottom:12px;">✅</div>
          <h2 style="margin:0 0 10px;color:#c265d6;">Alf est connecté à Google Workspace !</h2>
          <p style="color:#b4a3c4;font-size:14px;line-height:1.6;">Google Drive, Google Sheets et Google Docs sont maintenant actifs dans Alf. Tu peux fermer cet onglet et retourner dans Alf.</p>
        </div>
      </body></html>`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      res
        .status(500)
        .send(
          `<html><body style="background:#0a030d;color:#fca5a5;font-family:sans-serif;padding:40px;text-align:center;"><h2>Erreur OAuth Google</h2><p>${msg}</p></body></html>`
        );
    }
  });

  // --- Démarrage automatique Windows (raccourci utilisateur Startup) ---
  function getAutostartPaths() {
    const appData = process.env.APPDATA || "";
    const localAppData = process.env.LOCALAPPDATA || "";
    const shortcutPath = resolve(
      appData,
      "Microsoft",
      "Windows",
      "Start Menu",
      "Programs",
      "Startup",
      "Alf.lnk"
    );
    const targetPath = resolve(localAppData, "Alf", "alf-201-hq.exe");
    const workingDir = resolve(localAppData, "Alf");
    return { shortcutPath, targetPath, workingDir };
  }

  app.get("/system/autostart", (_req, res) => {
    const { shortcutPath, targetPath } = getAutostartPaths();
    res.json({
      enabled: existsSync(shortcutPath),
      targetExists: existsSync(targetPath),
      targetPath,
      shortcutPath,
    });
  });

  app.post("/system/autostart", (req, res) => {
    const { enabled } = (req.body || {}) as { enabled?: boolean };
    const { shortcutPath, targetPath, workingDir } = getAutostartPaths();

    try {
      if (enabled) {
        if (!existsSync(targetPath)) {
          res.status(400).json({
            error: `Exécutable Alf introuvable à ${targetPath}. Installe ou compile Alf avant d'activer le démarrage auto.`,
          });
          return;
        }
        const psScript = [
          "$sh = New-Object -ComObject WScript.Shell;",
          `$lnk = $sh.CreateShortcut('${shortcutPath.replace(/'/g, "''")}');`,
          `$lnk.TargetPath = '${targetPath.replace(/'/g, "''")}';`,
          `$lnk.WorkingDirectory = '${workingDir.replace(/'/g, "''")}';`,
          "$lnk.Description = 'Alf Assistant Autonome (Veille matinale)';",
          "$lnk.Save();",
        ].join(" ");
        execFileSync("powershell.exe", ["-NoProfile", "-Command", psScript], {
          windowsHide: true,
        });
      } else if (existsSync(shortcutPath)) {
        unlinkSync(shortcutPath);
      }

      res.json({
        ok: true,
        enabled: existsSync(shortcutPath),
        shortcutPath,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- Ouverture fiable d'URL dans le navigateur par défaut (contourne le blocage window.open de Tauri WebView2) ---
  app.post("/system/open-url", (req, res) => {
    const rawUrl = String((req.body as { url?: string })?.url || "").trim();
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "URL invalide." });
      return;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      res.status(400).json({ error: "Seules les URLs http(s) sont autorisées." });
      return;
    }

    try {
      const child = spawn(
        "rundll32.exe",
        ["url.dll,FileProtocolHandler", parsed.toString()],
        {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
        }
      );
      child.unref();
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- Ouverture d'un dossier client dans l'Explorateur Windows (strictement limité aux dossiers autorisés) ---
  app.post("/system/open-folder", (req, res) => {
    const rawPath = String((req.body as { path?: string })?.path || "").trim();
    if (!rawPath) {
      res.status(400).json({ error: "Chemin de dossier manquant." });
      return;
    }

    const resolved = resolve(rawPath);
    const resolvedLower = resolved.toLowerCase();
    const extraRoots = String(process.env.ALF_ALLOWED_OPEN_ROOTS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allowedRoots = [
      TFM_CLIENTS_ROOT,
      TFM_FACTURES_ROOT,
      process.env.ALF_SOCIAL_CLIENTS_ROOT || "",
      ...extraRoots,
    ]
      .filter(Boolean)
      .map((r) => resolve(r).toLowerCase());
    const isAllowed = allowedRoots.some((rootLower) => {
      const prefix = rootLower.endsWith(sep) ? rootLower : rootLower + sep;
      return resolvedLower === rootLower || resolvedLower.startsWith(prefix);
    });
    if (!isAllowed) {
      res.status(403).json({ error: "Accès refusé hors des dossiers autorisés." });
      return;
    }

    try {
      mkdirSync(resolved, { recursive: true });
      const child = spawn("explorer.exe", [resolved], {
        detached: true,
        stdio: "ignore",
      });
      child.unref();
      res.json({ ok: true, path: resolved });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- POST /chat : envoyer un message à Alf ---
  // --- POST /chat/stream : réponse en streaming SSE (mots affichés au fil de l'eau) ---
  app.post("/chat/stream", async (req, res) => {
    const body = (req.body || {}) as ChatRequest;
    if (!body.prompt || typeof body.prompt !== "string") {
      res.status(400).json({ error: "prompt manquant ou invalide" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    if (forceDemoMode || (llmProvider === "gemini" && !orchestrator)) {
      const demoRes = generateDemoResponse(body.prompt, body.conversationId);
      sendEvent({ type: "done", response: demoRes });
      res.end();
      return;
    }

    const mode = isValidMode(body.mode) ? body.mode : "general";

    if (llmProvider === "local") {
      try {
        const memText = loadPersistentMemory();
        const result = await chatWithLocalLlm({
          prompt: body.prompt,
          conversationId: body.conversationId,
          mode,
          baseUrl: localLlmBaseUrl,
          model: localLlmModel,
          mcp,
          persistentMemory: memText,
        });
        sendEvent({ type: "done", response: result });
      } catch (error) {
        sendEvent({
          type: "done",
          response: {
            conversationId: body.conversationId || "",
            mode,
            response: "",
            actions: [],
            pendingActions: [],
            error: `Erreur moteur Local AI (${localLlmModel}) : ${error instanceof Error ? error.message : String(error)}`,
          },
        });
      }
      res.end();
      return;
    }

    try {
      const result = await orchestrator!.chat(
        body.prompt,
        body.conversationId,
        mode,
        (chunk) => sendEvent({ type: "delta", text: chunk })
      );
      if (result.conversationId && !result.error) {
        recordConversationTurn({
          conversationId: result.conversationId,
          userPrompt: body.prompt,
          assistantReply: result.response,
          mode,
        });
      }
      sendEvent({ type: "done", response: result });
    } catch (error) {
      sendEvent({
        type: "done",
        response: {
          conversationId: body.conversationId || "",
          mode,
          response: "",
          actions: [],
          pendingActions: [],
          error: `Erreur de communication avec le modèle : ${error instanceof Error ? error.message : String(error)}`,
        },
      });
    }
    res.end();
  });

  app.post("/chat", async (req, res) => {
    const body = (req.body || {}) as ChatRequest;
    if (!body.prompt || typeof body.prompt !== "string") {
      res.status(400).json({
        error: "prompt manquant ou invalide",
        received: req.body,
      });
      return;
    }

    if (forceDemoMode || (llmProvider === "gemini" && !orchestrator)) {
      const demoRes = generateDemoResponse(body.prompt, body.conversationId);
      res.json(demoRes);
      return;
    }

    const mode = isValidMode(body.mode) ? body.mode : "general";

    if (llmProvider === "local") {
      try {
        const memText = loadPersistentMemory();
        const result = await chatWithLocalLlm({
          prompt: body.prompt,
          conversationId: body.conversationId,
          mode,
          baseUrl: localLlmBaseUrl,
          model: localLlmModel,
          mcp,
          persistentMemory: memText,
        });
        res.json(result);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("[LocalLLM] Erreur :", message);
        res.json({
          conversationId: body.conversationId || "",
          mode,
          response: "",
          actions: [],
          pendingActions: [],
          error: `Erreur moteur Local AI (${localLlmModel}) : ${message}`,
        });
      }
      return;
    }

    try {
      const result: ChatResponse = await orchestrator!.chat(
        body.prompt,
        body.conversationId,
        mode
      );
      if (result.conversationId && !result.error) {
        recordConversationTurn({
          conversationId: result.conversationId,
          userPrompt: body.prompt,
          assistantReply: result.response,
          mode,
        });
      }
      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      console.error("[Chat] Erreur orchestrateur :", message);
      res.json({
        conversationId: body.conversationId || "",
        mode,
        response: "",
        actions: [],
        pendingActions: [],
        error: `Erreur de communication avec le modèle : ${message}`,
      });
    }
  });

  // --- POST /reset : réinitialiser une conversation ---
  app.post("/reset", (req, res) => {
    const { conversationId } = req.body as { conversationId: string };
    if (conversationId) {
      if (orchestrator) orchestrator.resetConversation(conversationId);
      resetLocalSession(conversationId);
    }
    res.json({ ok: true });
  });

  // --- POST /transcribe : transcrire un audio via Gemini ---
  app.post("/transcribe", async (req, res) => {
    const { audio, mimeType } = req.body as {
      audio: string;
      mimeType: string;
    };

    if (!audio || typeof audio !== "string") {
      res.status(400).json({ error: "audio manquant ou invalide" });
      return;
    }

    if (!mimeType || typeof mimeType !== "string") {
      res.status(400).json({ error: "mimeType manquant ou invalide" });
      return;
    }

    if (forceDemoMode || !orchestrator) {
      res.json({ text: "Transcription de démonstration prête." });
      return;
    }

    try {
      const result = await orchestrator.transcribe(audio, mimeType);
      if (result.error) {
        res.status(500).json({ error: result.error });
        return;
      }
      res.json({ text: result.text });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- POST /execute-action : exécuter une action validée manuellement ---
  app.post("/execute-action", async (req, res) => {
    const { toolName, args, pendingId, conversationId } =
      req.body as ExecuteActionRequest;

    if (!toolName || typeof toolName !== "string") {
      res.status(400).json({ error: "toolName manquant ou invalide" });
      return;
    }

    if (forceDemoMode || !orchestrator) {
      res.json({
        result: `Action ${toolName} simulée avec succès dans le mode démonstration.`,
      });
      return;
    }

    try {
      const result = await orchestrator.executePendingAction(
        toolName,
        args || {},
        pendingId,
        conversationId
      );
      if (result.error) {
        recordAuditEvent({
          source: "hitl",
          actionType: "error",
          toolName,
          summary: `Échec exécution '${toolName}' : ${result.error}`,
          status: "error",
          details: { pendingId, conversationId, args: args || {} },
        });
        res.status(500).json({ error: result.error });
        return;
      }
      recordAuditEvent({
        source: "hitl",
        actionType: "executed",
        toolName,
        summary: `Action '${toolName}' validée et exécutée.`,
        status: "ok",
        details: { pendingId, conversationId, alreadyExecuted: Boolean(result.alreadyExecuted) },
      });
      res.json({
        result: result.result,
        alreadyExecuted: Boolean(result.alreadyExecuted),
      });
    } catch (error) {
      recordAuditEvent({
        source: "hitl",
        actionType: "error",
        toolName,
        summary: `Exception '${toolName}' : ${error instanceof Error ? error.message : String(error)}`,
        status: "error",
      });
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- POST /reject-action : annuler une action en attente ---
  app.post("/reject-action", async (req, res) => {
    const { pendingId, conversationId, reason } =
      req.body as RejectActionRequest;

    if (!pendingId || typeof pendingId !== "string") {
      res.status(400).json({ error: "pendingId manquant ou invalide" });
      return;
    }

    if (forceDemoMode || !orchestrator) {
      res.json({ ok: true });
      return;
    }

    try {
      const result = await orchestrator.rejectPendingAction(
        pendingId,
        conversationId,
        reason
      );
      recordAuditEvent({
        source: "hitl",
        actionType: "rejected",
        summary: `Action en attente refusée (${pendingId}).`,
        status: "rejected",
        details: { pendingId, conversationId, reason: reason || null },
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // --- Journal d'audit unifié (4B) ---
  app.get("/audit", (req, res) => {
    try {
      const limit = Number(req.query.limit || 50);
      const rawSource = String(req.query.source || "").toLowerCase();
      const source: AuditSource | undefined =
        rawSource === "hitl" || rawSource === "scheduler" || rawSource === "system"
          ? rawSource
          : undefined;
      const events = listAuditEvents({
        limit: Number.isFinite(limit) ? limit : 50,
        source,
      });
      res.json({ ok: true, count: events.length, events });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erreur lecture journal d'audit",
      });
    }
  });

  app.delete("/audit", (_req, res) => {
    try {
      const deleted = clearAuditEvents();
      res.json({ ok: true, deleted });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erreur purge journal d'audit",
      });
    }
  });

  // --- Planificateur local (routines lecture seule / maintenance) ---
  const scheduler = new LocalScheduler({
    "mcp-health": () => {
      const servers = mcp.getStatus();
      const online = servers.filter((s) => s.connected).length;
      const offline = servers.filter((s) => !s.connected).map((s) => s.id);
      return offline.length > 0
        ? `MCP : ${online}/${servers.length} en ligne (hors ligne : ${offline.join(", ")})`
        : `MCP : ${online}/${servers.length} en ligne`;
    },
    "memory-purge": () => {
      const purged = purgeExpiredMemories();
      return `Mémoire : ${purged} souvenir(s) expiré(s) purgé(s)`;
    },
  });
  scheduler.start();

  app.get("/scheduler/jobs", (_req, res) => {
    res.json({ ok: true, jobs: scheduler.listJobs() });
  });

  app.post("/scheduler/toggle", (req, res) => {
    const { id, enabled } = (req.body || {}) as { id?: string; enabled?: boolean };
    if (!id || typeof enabled !== "boolean") {
      res.status(400).json({ error: "Paramètres id / enabled invalides" });
      return;
    }
    const job = scheduler.toggleJob(id, enabled);
    if (!job) {
      res.status(404).json({ error: `Routine inconnue : ${id}` });
      return;
    }
    res.json({ ok: true, job });
  });

  app.post("/scheduler/run-now", async (req, res) => {
    const { id } = (req.body || {}) as { id?: string };
    if (!id || typeof id !== "string") {
      res.status(400).json({ error: "Paramètre id invalide" });
      return;
    }
    const job = await scheduler.runJobNow(id);
    if (!job) {
      res.status(404).json({ error: `Routine inconnue : ${id}` });
      return;
    }
    res.json({ ok: true, job });
  });

  // --- POST /speak : synthèse vocale via Pocket TTS ---
  app.post("/speak", async (req, res) => {
    const { text, voice } = req.body as { text?: string; voice?: string };

    if (!text || typeof text !== "string") {
      res.status(400).json({ error: "text manquant ou invalide" });
      return;
    }

    // Check ultra-rapide (250ms) pour éviter tout délai si Pocket TTS est arrêté
    if (!pocketTtsAvailable) {
      pocketTtsAvailable = await isPocketTtsAlive(250);
    }

    if (!pocketTtsAvailable) {
      res.status(503).json({
        error: "Pocket TTS non disponible",
        fallback: "browser",
      });
      return;
    }

    try {
      const requestedVoice = typeof voice === "string" ? voice.trim() : "";
      const effectiveVoice =
        requestedVoice && requestedVoice !== "default"
          ? requestedVoice
          : POCKET_TTS_VOICE;

      const spokenText = normalizeFrenchForSpeech(text);
      console.log(
        `[PocketTTS /speak] Synthese en cours avec la voix : ${effectiveVoice} sur ${POCKET_TTS_URL}`
      );
      const form = new FormData();
      form.append("text", spokenText || text);

      const CATALOG_VOICES = new Set([
        "estelle",
        "javert",
        "alba",
        "marius",
        "cosette",
        "fantine",
        "eponine",
        "azelma",
      ]);

      // Voix du catalogue Pocket TTS ou URL distante (si défaut local .safetensors, le serveur utilise --default-voice)
      if (
        CATALOG_VOICES.has(effectiveVoice.toLowerCase()) ||
        effectiveVoice.startsWith("http://") ||
        effectiveVoice.startsWith("https://") ||
        effectiveVoice.startsWith("hf://")
      ) {
        form.append("voice_url", effectiveVoice);
      }

      const ttsRes = await fetch(`${POCKET_TTS_URL}/tts`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(60000),
      });

      if (!ttsRes.ok) {
        res.status(500).json({
          error: `Pocket TTS erreur ${ttsRes.status}`,
          fallback: "browser",
        });
        return;
      }

      const audioBuffer = Buffer.from(await ttsRes.arrayBuffer());
      const contentType = ttsRes.headers.get("content-type") || "audio/wav";

      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Length", audioBuffer.length.toString());
      res.send(audioBuffer);
    } catch (error) {
      console.error("[PocketTTS /speak] Erreur :", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : String(error),
        fallback: "browser",
      });
    }
  });

  // --- Démarrage du serveur (boucle locale 127.0.0.1 uniquement : jamais exposé sur le réseau LAN/Wi-Fi) ---

  // --- Routes Social Planner (greffées dans Client & Communication) ---
  app.get("/social-planner/clients/:folder/plan", (req, res) => {
    try {
      res.json(readSocialPlan(String(req.params.folder || "")));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/social-planner/clients/:folder/generate", (req, res) => {
    try {
      const body = (req.body || {}) as {
        topics?: string[];
        startDate?: string;
        cadenceDays?: number;
        replaceExisting?: boolean;
      };
      res.json(generateSocialPlanBatch(String(req.params.folder || ""), body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/social-planner/clients/:folder/posts", (req, res) => {
    try {
      res.json(upsertSocialPost(String(req.params.folder || ""), req.body || {}));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/social-planner/clients/:folder/posts/:id", (req, res) => {
    try {
      res.json(deleteSocialPost(String(req.params.folder || ""), String(req.params.id || "")));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/social-planner/clients/:folder/import-csv", (req, res) => {
    try {
      const { csv = "", defaultNetwork, defaultStatus } = (req.body || {}) as {
        csv?: string;
        defaultNetwork?: "Instagram" | "Facebook" | "LinkedIn" | "TikTok";
        defaultStatus?: "Idée" | "Brouillon" | "À valider" | "Validé" | "Publié";
      };
      res.json(
        importSocialPostsCsv(String(req.params.folder || ""), csv, {
          defaultNetwork,
          defaultStatus: defaultStatus || "Publié",
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/social-planner/clients/:folder/export", (req, res) => {
    try {
      const { plan } = readSocialPlan(String(req.params.folder || ""));
      const fmt = req.query.format === "md" ? "md" : "csv";
      if (fmt === "md") {
        res.setHeader("Content-Type", "text/markdown; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="planning_${plan.client.slug}.md"`);
        res.send(exportSocialMarkdown(plan));
      } else {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="planning_${plan.client.slug}.csv"`);
        res.send(exportSocialCsv(plan));
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });


  // --- Paramètres de prospection, liens sociaux & analyse IA locale ---
  app.get("/crm/prospection-config", (_req, res) => {
    const store = readProspectionStore();
    res.json({
      config: readProspectionConfig(),
      activeProfileId: store.activeProfileId,
      profiles: store.profiles,
    });
  });

  app.put("/crm/prospection-config", (req, res) => {
    try {
      const result = upsertProspectionProfile(req.body || {});
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/crm/prospection-config/active", (req, res) => {
    try {
      const id = String((req.body as { id?: string })?.id || "").trim();
      const result = setActiveProspectionProfile(id);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/crm/prospection-config/:id", (req, res) => {
    try {
      const result = deleteProspectionProfile(req.params.id);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/crm/prospection-analyze", async (req, res) => {
    const result = await analyzeTargetsWithLocalLlm(req.body || undefined);
    res.json(result);
  });

  app.get("/crm/prospect-links", (_req, res) => {
    res.json({ links: readProspectLinks() });
  });

  app.put("/crm/prospect-links/:id", (req, res) => {
    try {
      const links = upsertProspectLinks(req.params.id, req.body || {});
      res.json({ ok: true, links });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });


  // --- Routes Relations Presse (campagnes, base presse partagée, templates TFM, audit, Tear Sheets) ---
  app.get("/press/store", (_req, res) => {
    res.json(readPressStore());
  });

  app.post("/press/contacts", (req, res) => {
    try {
      res.json(upsertPressContact(req.body || {}));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/press/contacts/import-csv", (req, res) => {
    try {
      const csv = String((req.body as { csv?: string })?.csv || "");
      res.json(importPressContactsCsv(csv));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/press/contacts/export-csv", (_req, res) => {
    const store = readPressStore();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="fichier_presse_alf.csv"');
    res.send(exportPressContactsCsv(store.contacts));
  });

  app.delete("/press/contacts/:id", (req, res) => {
    res.json(deletePressContact(req.params.id));
  });

  app.post("/press/campaigns", (req, res) => {
    try {
      res.json(upsertPressCampaign(req.body || {}));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/press/campaigns/:id", (req, res) => {
    res.json(deletePressCampaign(req.params.id));
  });

  app.post("/press/campaigns/:id/deliverables", (req, res) => {
    try {
      const { kind = "communique", templateType } = (req.body || {}) as {
        kind?: "communique" | "epk" | "bio" | "pitch";
        templateType?: "musique" | "tournee" | "festival" | "corporate";
      };
      res.json(generateCampaignDeliverable(req.params.id, kind, templateType));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/press/audit", (req, res) => {
    const { text = "", kind = "communique" } = (req.body || {}) as {
      text?: string;
      kind?: "communique" | "epk" | "bio" | "pitch";
    };
    res.json(auditPressText(text, kind));
  });

  app.get("/press/campaigns/:id/export", (req, res) => {
    const store = readPressStore();
    const camp = store.campaigns.find((x) => x.id === req.params.id);
    if (!camp) {
      res.status(404).send("Campagne introuvable.");
      return;
    }
    const safeId = camp.id.replace(/[^a-zA-Z0-9._-]/g, "_");
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="bilan_rp_${safeId}.md"`);
    res.send(exportPressReportMarkdown(camp, store.contacts));
  });

  app.get("/press/campaigns/:id/export-html", (req, res) => {
    const store = readPressStore();
    const camp = store.campaigns.find((x) => x.id === req.params.id);
    if (!camp) {
      res.status(404).send("Campagne introuvable.");
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(exportPressReportHtml(camp, store.contacts));
  });

  app.get("/press/campaigns/:id/deliverables/:delId/export-html", (req, res) => {
    const store = readPressStore();
    const camp = store.campaigns.find((x) => x.id === req.params.id);
    if (!camp) {
      res.status(404).send("Campagne introuvable.");
      return;
    }
    const deliv = camp.deliverables.find((d) => d.id === req.params.delId);
    if (!deliv) {
      res.status(404).send("Livrable introuvable.");
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(exportPressDeliverableHtml(camp, deliv));
  });

  app.get("/press/campaigns/:id/retro-html", (req, res) => {
    const store = readPressStore();
    const camp = store.campaigns.find((x) => x.id === req.params.id);
    if (!camp) {
      res.status(404).send("Campagne introuvable.");
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(exportRetroplanningHtml(camp));
  });

  app.get("/press/campaigns/:id/tracking-csv", (req, res) => {
    const store = readPressStore();
    const camp = store.campaigns.find((x) => x.id === req.params.id);
    if (!camp) {
      res.status(404).send("Campagne introuvable.");
      return;
    }
    const safeId = camp.id.replace(/[^a-zA-Z0-9._-]/g, "_");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="suivi_campagne_rp_${safeId}.csv"`);
    res.send(exportTrackingCsv(camp, store.contacts));
  });

  app.get("/press/email/accounts", (_req, res) => {
    res.json({ accounts: getConfiguredPressEmailAccounts() });
  });

  app.post("/press/campaigns/:id/email-batch", async (req, res) => {
    try {
      const {
        contactIds = [],
        account = "thefrenchmiller",
        mode = "draft",
        subjectTemplate = "",
        bodyTemplate = "",
        emailConfig,
        sendStage = "first",
        ccSecondaryEmails = true,
        markAsFollowup = false,
      } = (req.body || {}) as {
        contactIds?: string[];
        account?: PressEmailAccount;
        mode?: PressEmailMode;
        subjectTemplate?: string;
        bodyTemplate?: string;
        emailConfig?: PressEmailConfig;
        sendStage?: "first" | "followup1" | "followup2";
        ccSecondaryEmails?: boolean;
        markAsFollowup?: boolean;
      };

      const validAccounts: PressEmailAccount[] = ["thefrenchmiller", "wearerockmetal", "yahoo"];
      const safeAccount: PressEmailAccount = validAccounts.includes(account) ? account : "thefrenchmiller";
      const safeMode: PressEmailMode = mode === "smtp" ? "smtp" : "draft";

      if (safeMode === "smtp") {
        const rbac = canActiveProfileUseTool("envoyer_email");
        if (!rbac.allowed) {
          res.status(403).json({
            error:
              rbac.message ||
              "L'envoi SMTP direct est réservé au Dirigeant (ou sur dérogation). Utilisez le mode Brouillon IMAP.",
          });
          return;
        }
      }

      if (!subjectTemplate.trim() || !bodyTemplate.trim()) {
        res.status(400).json({ error: "Objet et corps de l'email requis." });
        return;
      }
      if (!Array.isArray(contactIds) || contactIds.length === 0) {
        res.status(400).json({ error: "Sélectionne au moins un contact presse." });
        return;
      }
      if (contactIds.length > 50) {
        res.status(400).json({ error: "Limite de 50 contacts par salve pour préserver ta délivrabilité." });
        return;
      }

      const store = readPressStore();
      const camp = store.campaigns.find((c) => c.id === req.params.id);
      if (!camp) {
        res.status(404).json({ error: "Campagne RP introuvable." });
        return;
      }

      const contactsById = new Map(store.contacts.map((c) => [c.id, c]));
      const logs: PressEmailLog[] = [];
      const statusUpdates: Record<string, PitchStatus> = {};
      const trackingUpdates: Record<string, Partial<PressContactTracking>> = {};
      const todayIso = new Date().toISOString().slice(0, 10);
      let sent = 0;
      let failed = 0;
      let skipped = 0;
      const delayMs = safeMode === "smtp" ? 1500 : 250;

      for (let i = 0; i < contactIds.length; i++) {
        const contact = contactsById.get(contactIds[i]);
        if (!contact) {
          skipped++;
          continue;
        }
        const { primary, secondary } = extractContactEmails(contact.email);
        if (!primary) {
          skipped++;
          logs.push({
            id: `eml-${Date.now().toString(36)}-${i}`,
            contactId: contact.id,
            media: contact.media,
            recipient: contact.email || "(sans email)",
            account: safeAccount,
            mode: safeMode,
            subject: subjectTemplate,
            status: "error",
            detail: "Adresse email absente ou invalide.",
            sentAt: new Date().toISOString(),
          });
          continue;
        }

        const cc = ccSecondaryEmails && secondary.length > 0 ? secondary.join(", ") : undefined;
        let subject = renderPressEmailTemplate(subjectTemplate, camp, contact);
        let body = renderPressEmailTemplate(bodyTemplate, camp, contact);
        let html: string | undefined;

        if (emailConfig && emailConfig.useHtmlMode) {
          const built = buildPressEmailHtml(
            {
              ...emailConfig,
              objetEmail: subjectTemplate || emailConfig.objetEmail,
              pitchCorps: bodyTemplate || emailConfig.pitchCorps,
            },
            (s) => renderPressEmailTemplate(s, camp, contact),
            camp.pressContactName || "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro"
          );
          subject = built.subject;
          body = built.text;
          html = built.html;
        }

        if (i > 0 && delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }

        try {
          let detail = "";
          if (safeMode === "draft") {
            const raw = await mcp.callTool("create_imap_draft", {
              compte: safeAccount,
              destinataire: primary,
              ...(cc ? { cc } : {}),
              sujet: subject,
              corps: body,
              ...(html ? { html } : {}),
            });
            detail = String(raw || "Brouillon créé dans Thunderbird (IMAP).").slice(0, 220);
            const cur = camp.pitchStatuses[contact.id];
            if (!cur || cur === "À cibler") statusUpdates[contact.id] = "Brouillon";
          } else {
            const raw = await mcp.callTool("envoyer_email", {
              compte: safeAccount,
              destinataire: primary,
              ...(cc ? { cc } : {}),
              sujet: subject,
              corps: body,
              ...(html ? { html } : {}),
            });
            detail = String(raw || "Email envoyé via SMTP.").slice(0, 220);
            const cur = camp.pitchStatuses[contact.id];
            const effectiveStage =
              sendStage === "followup2"
                ? "followup2"
                : sendStage === "followup1" || markAsFollowup || cur === "Pitché"
                  ? "followup1"
                  : "first";
            statusUpdates[contact.id] = effectiveStage === "first" ? "Pitché" : "Relancé";
            if (effectiveStage === "followup2") {
              trackingUpdates[contact.id] = { status: "Relance 2 Effectuée", dateFollowup2: todayIso };
            } else if (effectiveStage === "followup1") {
              trackingUpdates[contact.id] = { status: "Relance 1 Effectuée", dateFollowup1: todayIso };
            } else {
              trackingUpdates[contact.id] = { status: "1er Mail Envoyé", dateFirstSent: todayIso };
            }
          }

          if (/erreur|error|échec|manquant|blocage rgpd/i.test(detail) && !/envoyé avec succès|brouillon créé|\"ok\":\s*true/i.test(detail)) {
            failed++;
            logs.push({
              id: `eml-${Date.now().toString(36)}-${i}`,
              contactId: contact.id,
              media: contact.media,
              recipient: primary,
              cc,
              account: safeAccount,
              mode: safeMode,
              subject,
              status: "error",
              detail,
              sentAt: new Date().toISOString(),
            });
          } else {
            sent++;
            logs.push({
              id: `eml-${Date.now().toString(36)}-${i}`,
              contactId: contact.id,
              media: contact.media,
              recipient: primary,
              cc,
              account: safeAccount,
              mode: safeMode,
              subject,
              status: "ok",
              detail,
              sentAt: new Date().toISOString(),
            });
          }
        } catch (err) {
          failed++;
          logs.push({
            id: `eml-${Date.now().toString(36)}-${i}`,
            contactId: contact.id,
            media: contact.media,
            recipient: primary,
            cc,
            account: safeAccount,
            mode: safeMode,
            subject,
            status: "error",
            detail: err instanceof Error ? err.message : String(err),
            sentAt: new Date().toISOString(),
          });
        }
      }

      const nextStore = recordPressEmailBatch(camp.id, logs, statusUpdates, trackingUpdates);
      res.json({ ok: failed === 0, sent, failed, skipped, results: logs, store: nextStore });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Routes v2.3.0 : Comptes, Équipe, PIN & RBAC hors-ligne ---
  app.get("/profiles", (_req, res) => {
    res.json(listProfilesState());
  });

  app.post("/profiles/init-owner", (req, res) => {
    try {
      const result = initializeOwnerProfile(req.body || {});
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/profiles/switch", (req, res) => {
    try {
      const { profileId = "", pin = "" } = (req.body || {}) as { profileId?: string; pin?: string };
      const result = switchProfile(profileId, pin);
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/profiles/sub", (req, res) => {
    try {
      const { actorProfileId = "", actorPin = "", profile = {} } = (req.body || {}) as {
        actorProfileId?: string;
        actorPin?: string;
        profile?: Record<string, unknown>;
      };
      const result = createSubProfile({ actorProfileId, actorPin, profile });
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch("/profiles/:id/permissions", (req, res) => {
    try {
      const { actorProfileId = "", actorPin = "", patch = {} } = (req.body || {}) as {
        actorProfileId?: string;
        actorPin?: string;
        patch?: Record<string, unknown>;
      };
      const result = updateSubProfilePermissions({
        actorProfileId,
        actorPin,
        targetProfileId: req.params.id,
        patch,
      });
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete("/profiles/:id", (req, res) => {
    try {
      const { actorProfileId = "", actorPin = "" } = (req.body || {}) as {
        actorProfileId?: string;
        actorPin?: string;
      };
      const result = deleteSubProfile({
        actorProfileId,
        actorPin,
        targetProfileId: req.params.id,
      });
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch("/profiles/me", (req, res) => {
    try {
      const { profileId = "", pin = "", patch = {} } = (req.body || {}) as {
        profileId?: string;
        pin?: string;
        patch?: Record<string, unknown>;
      };
      const result = updateOwnPersonalization({ profileId, pin, patch });
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch("/profiles/brand", (req, res) => {
    try {
      const { actorProfileId = "", actorPin = "", brand = {} } = (req.body || {}) as {
        actorProfileId?: string;
        actorPin?: string;
        brand?: Record<string, unknown>;
      };
      const result = updateOrganizationBrand({ actorProfileId, actorPin, brand });
      orchestrator?.resetSessions();
      resetLocalSession();
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  const server = app.listen(PORT, "127.0.0.1", () => {
    console.log(`[Orchestrateur] API disponible sur http://localhost:${PORT}`);
    console.log(`[Orchestrateur] ${mcp.getAllTools().length} outil(s) chargé(s)`);
    console.log("[Orchestrateur] Mémoire persistante inter-sessions Alf active.");

    // Veille autonome matinale au démarrage (1 fois par jour max, non bloquante)
    if (
      apiKey &&
      process.env.BRAVE_API_KEY &&
      !forceDemoMode &&
      process.env.ALF_DISABLE_STARTUP_RADAR !== "true"
    ) {
      setTimeout(async () => {
        try {
          console.log(
            "[Radar Veille] Vérification de la veille quotidienne au démarrage..."
          );
          const raw = await mcp.callTool("run_social_radar", {
            trigger: "startup",
            only_if_not_run_today: true,
          });
          const result = JSON.parse(raw);
          if (result.skipped) {
            console.log(`[Radar Veille] ${result.reason}`);
          } else {
            console.log(
              `[Radar Veille] Veille matinale terminée : ${result.new_signals} signal(s), ${result.new_prospects} nouveau(x) prospect(s).`
            );
          }
        } catch (err) {
          console.warn(
            "[Radar Veille] Erreur veille au démarrage :",
            err instanceof Error ? err.message : String(err)
          );
        }
      }, 6000);
    }
  });

  process.on("SIGINT", async () => {
    console.log("\n[Orchestrateur] Arrêt en cours...");
    stopPocketTts();
    await mcp.shutdown();
    server.close(() => process.exit(0));
  });

  process.on("SIGTERM", () => {
    stopPocketTts();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error("[Orchestrateur] Erreur fatale :", error);
  stopPocketTts();
  process.exit(1);
});
