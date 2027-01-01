import os from "os";
import { execFileSync } from "child_process";
import { randomUUID } from "crypto";
import type { McpManager } from "./mcp-manager.js";
import type { Action, AlfMode, ChatResponse, PendingAction } from "./types.js";
import { buildSystemInstruction } from "./prompts/index.js";
import {
  MEMORY_TOOL_DEFINITION,
  MEMORY_TOOL_NAME,
  executeMemoryTool,
} from "./memory.js";
import {
  TOOLS_REQUIRING_VALIDATION,
  UNTRUSTED_CONTENT_TOOLS,
  wrapExternalContent,
  logExternalTriggerAudit,
} from "./security.js";

export interface HardwareTelemetry {
  platform: string;
  cpuModel: string;
  cpuCores: number;
  ramTotalGb: number;
  ramFreeGb: number;
  gpuName: string;
  vramGb: number | null;
  tier: "ultra" | "full" | "mid" | "hybrid";
  recommendation: string;
  detectedAt: string;
}

export interface LocalLlmProbeResult {
  reachable: boolean;
  provider: "ollama" | "openai-compatible" | "none";
  baseUrl: string;
  models: string[];
  error?: string;
}

let cachedHardware: { data: HardwareTelemetry; ts: number } | null = null;

/**
 * Détecte localement CPU, RAM, GPU et VRAM disponible (via nvidia-smi ou WMI Windows)
 * pour calibrer l'exécution Local AI sur matériel local (RTX / Radeon / NPU).
 */
export function detectHardwareTelemetry(forceRefresh = false): HardwareTelemetry {
  if (!forceRefresh && cachedHardware && Date.now() - cachedHardware.ts < 30000) {
    return cachedHardware.data;
  }

  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || "Unknown CPU";
  const cpuCores = cpus.length || 1;
  const ramTotalGb = Number((os.totalmem() / 1024 ** 3).toFixed(1));
  const ramFreeGb = Number((os.freemem() / 1024 ** 3).toFixed(1));

  let gpuName = "GPU non détecté";
  let vramGb: number | null = null;

  // 1. Priorité NVIDIA (précision exacte au Mo près via nvidia-smi)
  try {
    const out = execFileSync(
      "nvidia-smi",
      ["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
      { encoding: "utf-8", timeout: 3000, windowsHide: true }
    ).trim();
    const firstLine = out.split(/\r?\n/)[0]?.trim();
    if (firstLine) {
      const parts = firstLine.split(",").map((s) => s.trim());
      if (parts[0]) gpuName = parts[0];
      const memMb = Number(parts[1]);
      if (Number.isFinite(memMb) && memMb > 0) {
        vramGb = Number((memMb / 1024).toFixed(1));
      }
    }
  } catch {
    // fallback WMI / PowerShell ci-dessous
  }

  // 2. Fallback Windows WMI (AMD Radeon AI PRO, Intel Arc, GPU intégrés)
  if (process.platform === "win32" && vramGb === null) {
    try {
      const psOut = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          "Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM | ConvertTo-Json -Compress",
        ],
        { encoding: "utf-8", timeout: 4000, windowsHide: true }
      ).trim();
      if (psOut) {
        const parsed = JSON.parse(psOut);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const sorted = list
          .filter((g) => g && g.Name)
          .sort((a, b) => Number(b.AdapterRAM || 0) - Number(a.AdapterRAM || 0));
        if (sorted[0]) {
          gpuName = String(sorted[0].Name).trim();
          const ramBytes = Number(sorted[0].AdapterRAM || 0);
          if (ramBytes > 0) {
            vramGb = Number((ramBytes / 1024 ** 3).toFixed(1));
          }
        }
      }
    } catch {
      // ignore
    }
  }

  let tier: HardwareTelemetry["tier"] = "hybrid";
  let recommendation =
    "VRAM limitée (< 6 Go) : mode hybride recommandé (Outils, CRM & Voix 100 % locaux + LLM Cloud). Passez à 16 Go+ VRAM (ex. RTX 5080 / Colab L4) pour un raisonnement 100 % hors-ligne.";

  if (vramGb !== null && vramGb >= 24) {
    tier = "ultra";
    recommendation =
      "Station Local AI Haute Capacité (24 Go+ VRAM) : idéal pour Qwen 2.5 32B / Llama 3.3 + Vision multimodale + Voix neuronale 100 % hors-ligne.";
  } else if (vramGb !== null && vramGb >= 12) {
    tier = "full";
    recommendation =
      "Local AI Complet prêt (12–16 Go VRAM) : exécutez Qwen 2.5 14B / Llama 3.1 8B + Vision locale via Ollama/vLLM sans aucune clé cloud.";
  } else if (vramGb !== null && vramGb >= 6) {
    tier = "mid";
    recommendation =
      "Local AI Intermédiaire (6–11 Go VRAM) : compatible avec Qwen 2.5 7B / Llama 3.2 / Mistral 7B (quantifiés Q4) en local via Ollama.";
  }

  const data: HardwareTelemetry = {
    platform: `${os.platform()} ${os.arch()}`,
    cpuModel,
    cpuCores,
    ramTotalGb,
    ramFreeGb,
    gpuName,
    vramGb,
    tier,
    recommendation,
    detectedAt: new Date().toISOString(),
  };

  cachedHardware = { data, ts: Date.now() };
  return data;
}

function normalizeLocalBaseUrl(raw: string): string {
  const clean = String(raw || "http://localhost:11434").trim().replace(/\/+$/, "");
  return clean || "http://localhost:11434";
}

/**
 * Sonde un serveur LLM local (Ollama, LM Studio, vLLM, llama.cpp) sans bloquer.
 */
export async function probeLocalLlmServer(rawBaseUrl: string): Promise<LocalLlmProbeResult> {
  const baseUrl = normalizeLocalBaseUrl(rawBaseUrl);

  // 1. Test API native Ollama (/api/tags)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`${baseUrl}/api/tags`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
      const models = (json.models || [])
        .map((m) => String(m.name || m.model || "").trim())
        .filter(Boolean);
      return {
        reachable: true,
        provider: "ollama",
        baseUrl,
        models,
      };
    }
  } catch {
    // essaie OpenAI-compatible ci-dessous
  }

  // 2. Test API OpenAI-compatible (/v1/models — LM Studio, vLLM, llama-server)
  try {
    const modelsEndpoint = baseUrl.endsWith("/v1")
      ? `${baseUrl}/models`
      : `${baseUrl}/v1/models`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(modelsEndpoint, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (json.data || []).map((m) => String(m.id || "").trim()).filter(Boolean);
      return {
        reachable: true,
        provider: "openai-compatible",
        baseUrl,
        models,
      };
    }
  } catch (err) {
    return {
      reachable: false,
      provider: "none",
      baseUrl,
      models: [],
      error: err instanceof Error ? err.message : "Serveur local injoignable",
    };
  }

  return {
    reachable: false,
    provider: "none",
    baseUrl,
    models: [],
    error: "Aucun serveur Ollama / LM Studio / vLLM détecté sur cette adresse.",
  };
}

interface OpenAiMsg {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
}

const localSessions = new Map<string, { mode: AlfMode; messages: OpenAiMsg[] }>();

export function resetLocalSession(conversationId: string): void {
  localSessions.delete(conversationId);
}

/**
 * Exécute un tour conversationnel 100 % local (Ollama / LM Studio / vLLM / llama.cpp)
 * via l'endpoint standard /v1/chat/completions avec support complet des outils MCP
 * et de la couche de sécurité Alf (isolation anti-injection + validation humaine).
 */
export async function chatWithLocalLlm(params: {
  prompt: string;
  conversationId?: string;
  mode: AlfMode;
  baseUrl: string;
  model: string;
  mcp: McpManager;
  persistentMemory?: string;
}): Promise<ChatResponse> {
  const cid = params.conversationId || randomUUID();
  const baseUrl = normalizeLocalBaseUrl(params.baseUrl);
  const endpoint = baseUrl.endsWith("/v1")
    ? `${baseUrl}/chat/completions`
    : `${baseUrl}/v1/chat/completions`;

  let session = localSessions.get(cid);
  if (!session || session.mode !== params.mode) {
    const sysInstruction = buildSystemInstruction(params.mode, params.persistentMemory);
    session = {
      mode: params.mode,
      messages: [{ role: "system", content: sysInstruction }],
    };
    localSessions.set(cid, session);
  }

  session.messages.push({ role: "user", content: params.prompt });

  const allTools = [...params.mcp.getAllTools(), MEMORY_TOOL_DEFINITION];
  const openAiTools = allTools.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: {
        type: "object",
        properties: t.inputSchema.properties || {},
        required: t.inputSchema.required || [],
      },
    },
  }));

  const actions: Action[] = [];
  const pendingActions: PendingAction[] = [];
  const externalSourcesSeen: string[] = [];

  async function callLocalCompletion(withTools: boolean) {
    const body: Record<string, unknown> = {
      model: params.model,
      messages: session!.messages,
      temperature: 0.4,
      stream: false,
    };
    if (withTools && openAiTools.length > 0) {
      body.tools = openAiTools;
      body.tool_choice = "auto";
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      // Certains petits modèles locaux ne supportent pas les tools : repli propre sans tools
      if (withTools && res.status === 400 && /tool|function/i.test(errText)) {
        return callLocalCompletion(false);
      }
      throw new Error(`Serveur Local LLM (${res.status}) : ${errText.slice(0, 260)}`);
    }

    return (await res.json()) as {
      choices?: Array<{
        message?: OpenAiMsg;
      }>;
    };
  }

  const MAX_LOCAL_TURNS = 10;
  let finalText = "";

  for (let turn = 0; turn < MAX_LOCAL_TURNS; turn++) {
    const data = await callLocalCompletion(true);
    const msg = data.choices?.[0]?.message;
    if (!msg) break;

    session.messages.push(msg);

    const toolCalls = msg.tool_calls || [];
    if (toolCalls.length === 0) {
      finalText = msg.content || "";
      break;
    }

    for (const tc of toolCalls) {
      const callName = tc.function?.name || "";
      let callArgs: Record<string, unknown> = {};
      try {
        callArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        callArgs = {};
      }

      if (TOOLS_REQUIRING_VALIDATION.has(callName)) {
        logExternalTriggerAudit(callName, externalSourcesSeen);
        pendingActions.push({
          id: randomUUID(),
          toolName: callName,
          serverId: params.mcp.getTool(callName)?.serverId || "unknown",
          args: callArgs,
          createdAt: Date.now(),
          callId: tc.id,
        });
        session.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: "Action en attente de validation manuelle dans l'interface Alf.",
        });
        continue;
      }

      try {
        const rawResult =
          callName === MEMORY_TOOL_NAME
            ? executeMemoryTool(callArgs)
            : await params.mcp.callTool(callName, callArgs);
        if (UNTRUSTED_CONTENT_TOOLS.has(callName)) {
          externalSourcesSeen.push(callName);
        }
        actions.push({
          toolName: callName,
          serverId:
            callName === MEMORY_TOOL_NAME
              ? "memoire"
              : params.mcp.getTool(callName)?.serverId || "unknown",
          args: callArgs,
          result: rawResult,
          timestamp: Date.now(),
        });
        session.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: wrapExternalContent(callName, rawResult),
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        session.messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: `Erreur outil ${callName} : ${errMsg}`,
        });
      }
    }

    if (pendingActions.length > 0) {
      finalText =
        msg.content ||
        `J'ai préparé ${pendingActions.length} action(s) sensible(s) qui attendent ta validation dans le panneau de droite.`;
      break;
    }
  }

  return {
    conversationId: cid,
    mode: params.mode,
    response: finalText || "Réponse générée localement.",
    actions,
    pendingActions: pendingActions.length > 0 ? pendingActions : undefined,
  };
}
