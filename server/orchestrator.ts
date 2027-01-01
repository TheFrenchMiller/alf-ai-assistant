import { GoogleGenAI, FunctionCallingConfigMode } from "@google/genai";
import { randomUUID } from "crypto";
import { McpManager } from "./mcp-manager.js";
import { buildSystemInstruction } from "./prompts/index.js";
import {
  MEMORY_TOOL_DEFINITION,
  MEMORY_TOOL_NAME,
  executeMemoryTool,
  loadContextualMemory,
} from "./memory.js";
import {
  TOOLS_REQUIRING_VALIDATION,
  UNTRUSTED_CONTENT_TOOLS,
  wrapExternalContent,
  logExternalTriggerAudit,
} from "./security.js";
import {
  buildActiveProfilePromptContext,
  canActiveProfileUseTool,
} from "./profiles.js";
import type {
  Action,
  AlfMode,
  ChatResponse,
  PendingAction,
  ToolDefinition,
} from "./types.js";

function isRetryableGeminiError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("429") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("high demand") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("timeout") ||
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("socket hang up") ||
    lower.includes("network")
  );
}

function extractRetryDelayMs(message: string): number | null {
  // Format texte : "Please retry in 24.345843638s."
  const textMatch = message.match(/retry in\s+([0-9]+(?:\.[0-9]+)?)s/i);
  if (textMatch) {
    const secs = Math.ceil(Number(textMatch[1])) + 2;
    return Math.min(Math.max(secs, 3), 65) * 1000;
  }
  // Format JSON : "retryDelay":"24s"
  const jsonMatch = message.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (jsonMatch) {
    const secs = Number(jsonMatch[1]) + 2;
    return Math.min(Math.max(secs, 3), 65) * 1000;
  }
  return null;
}

function formatFriendlyGeminiError(rawMessage: string): string {
  if (rawMessage.includes("429") || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    const delayMs = extractRetryDelayMs(rawMessage);
    const delayHint = delayMs
      ? ` Patiente environ ${Math.round(delayMs / 1000)} secondes avant de relancer.`
      : " Patiente 30 à 60 secondes avant de relancer.";
    return `Limite de requêtes Gemini atteinte (Free Tier : 5 requêtes/minute sur gemini-3.8-flash).${delayHint}`;
  }
  return rawMessage;
}

async function withRetry<T>(
  label: string,
  fn: () => Promise<T>,
  delays = [2000, 5000, 12000]
): Promise<T> {
  let lastError: unknown;
  const maxAttempts = delays.length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const retryable = isRetryableGeminiError(message);

      if (attempt === maxAttempts - 1 || !retryable) {
        console.error(
          `[${label}] Échec définitif (${attempt + 1}/${maxAttempts}) :`,
          message
        );
        throw error;
      }

      // Respecte le délai exact demandé par Google sur 429 (ex: "retry in 24s")
      const apiDelay = extractRetryDelayMs(message);
      const waitMs = apiDelay !== null ? apiDelay : delays[attempt];

      console.warn(
        `[${label}] Tentative ${attempt + 1}/${maxAttempts} limitée/échouée — nouvelle tentative dans ${Math.round(
          waitMs / 1000
        )}s...`
      );

      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  throw lastError;
}

interface FunctionResponsePart {
  functionResponse: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
}

interface PendingTurnState {
  /** Réponses déjà collectées dans le même tour (outils non sensibles exécutés + actions résolues) */
  collectedResponses: FunctionResponsePart[];
  /** Actions sensibles encore en attente de décision utilisateur (pendingId -> meta) */
  unresolvedPending: Map<string, { callId?: string; toolName: string }>;
}

interface ConversationSession {
  chat: ReturnType<GoogleGenAI["chats"]["create"]>;
  mode: AlfMode;
  pendingTurn: PendingTurnState | null;
}

const FAST_MODEL = process.env.ALF_FAST_MODEL?.trim() || "gemini-3.5-flash-lite";
const PRO_MODEL = process.env.ALF_PRO_MODEL?.trim() || "gemini-3.8-flash";

const MCP_TOOL_NAME = "gerer_mcp";

const MCP_TOOL_DEFINITION: ToolDefinition = {
  name: MCP_TOOL_NAME,
  serverId: "mcp",
  domain: "general",
  description:
    "Inspecte en direct et pilote les serveurs MCP (ON / veille / OFF). IMPORTANT : appelle TOUJOURS gerer_mcp avec action='status' avant d'affirmer qu'un serveur MCP (WordPress, pack-agence, pack-media-rp, etc.) est actif, en veille ou désactivé — ne jamais deviner.",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["status", "enable", "disable"],
        description:
          "'status' pour lire l'état réel de tous les serveurs MCP, 'enable' pour allumer/réveiller un serveur, 'disable' pour éteindre un serveur.",
      },
      id: {
        type: "string",
        description:
          "Identifiant exact du serveur MCP (ex: 'wordpress', 'pack-agence', 'pack-media-rp', 'email', 'dev'). Requis pour enable/disable.",
      },
    },
    required: ["action"],
  },
};

const SERVER_KEYWORD_MAP: Array<{ serverId: string; keywords: RegExp }> = [
  { serverId: "email", keywords: /\b(e-?mails?|mails?|imap|smtp|thunderbird|inbox|non[\s-]?lus?|brouillons?|messages?|bo[iî]te)\b/i },
  { serverId: "instagram", keywords: /\b(instagram|insta|ig|reels?|carrousels?|carousel|stories|story|hashtags?|followers?|abonn[eé]s?)\b/i },
  { serverId: "pack-instagram-agent", keywords: /\b(instagram|insta|ig|reels?|carrousels?|carousel|stories|story|hook|accroche|l[eé]gende|caption|swipe|voice\.md|slop|humanis|pack[- ]?insta)/i },
  { serverId: "pack-tfm-studio", keywords: /\b(studio|french\s*studio|tfm|carrousel|carousel|story|stories|reel|slide|charte|logo|biblioth[eè]que|assets?|brand|brief|davinci|colab|programme|meta|r2|backup|conversation|dashboard|pack[- ]?tfm|pack[- ]?studio)/i },
  { serverId: "pack-social-planner", keywords: /\b(planning|calendrier|publication|posts?|r[eé]seaux?\s*sociaux|social|linkedin|tiktok|facebook|instagram|stats|csv|plan\.json|pack[- ]?social)/i },
  { serverId: "analytics", keywords: /\b(stats?|statistiques?|analytics?|audiences?|vues?|port[eé]e|reach|engagement|kpi|rapport|bilan|reporting)\b/i },
  { serverId: "pack-agence", keywords: /\b(agence|clients?|facture|devis|mission|brief|dossier|onboarding|reporting|suivi|pack[- ]?agences?)/i },
  { serverId: "pack-media-rp", keywords: /\b(rp|presse|m[eé]dias?|journaliste|communiqu[eé]|epk|chronique|interview|live\s*report|festival|concert|album|promo|relance\s*presse|pack[- ]?m[eé]dias?)/i },
  { serverId: "prospection", keywords: /\b(prospect|prospection|crm|leads?|pipeline|entreprises?|contacts?|siret|audit|cold|relance)\b/i },
  { serverId: "pack-prospection-tpe", keywords: /\b(prospect|prospection|tpe|crm|leads?|audit|site\s*web|pitch|relance|obsidian|pack[- ]?prospection)/i },
  { serverId: "pack-association", keywords: /\b(association|asso|adh[eé]rents?|b[eé]n[eé]voles?|cotisation|ag|assembl[eé]e|subvention|pack[- ]?asso)/i },
  { serverId: "wordpress", keywords: /\b(wordpress|wp|article|blog|seo|pages?|site\s*web|wp-json)\b/i },
  { serverId: "google-workspace", keywords: /\b(google|drive|docs?|sheets?|slides?|calendar|agenda|rdv|rendez-?vous|gmail)\b/i },
  { serverId: "colab-offload", keywords: /\b(colab|gpu|notebook|vram|whisper|transcription|rendu\s*lourd|cuda|offload)\b/i },
  { serverId: "mcp-eval-pro", keywords: /\b(eval|benchmark|promptfoo|test\s*mcp|qualit[eé])\b/i },
  { serverId: "dev", keywords: /\b(code|fichier|dossier|lire|modifier|[eé]crire|script|terminal|git|bug|erreur|build|npm|node|python|rust|tauri)\b/i },
  { serverId: "websearch", keywords: /\b(recherche|cherche|web|internet|actualit[eé]|veille|url|lien|http|https|source|trouve)\b/i },
];

const MODE_DEFAULT_SERVERS: Record<string, string[]> = {
  prospection: ["prospection", "pack-prospection-tpe", "websearch", "email"],
  editorial: ["pack-media-rp", "email", "wordpress", "websearch"],
  reporting: ["analytics", "pack-agence", "pack-social-planner", "pack-tfm-studio"],
  dossiers: ["pack-agence", "google-workspace", "email", "dev"],
  dev: ["dev", "websearch", "mcp-eval-pro"],
};

function getMatchedServerIds(mode: string, prompt: string): Set<string> {
  const matchedServers = new Set<string>(MODE_DEFAULT_SERVERS[mode] || []);

  for (const rule of SERVER_KEYWORD_MAP) {
    if (rule.keywords.test(prompt)) {
      matchedServers.add(rule.serverId);
    }
  }
  return matchedServers;
}

function selectRelevantTools(
  allTools: ToolDefinition[],
  mode: string,
  prompt: string,
  matchedServersOverride?: Set<string>
): ToolDefinition[] {
  const matchedServers = matchedServersOverride ?? getMatchedServerIds(mode, prompt);

  const lowPrompt = prompt.toLowerCase();
  for (const t of allTools) {
    if (t.name && lowPrompt.includes(t.name.toLowerCase())) {
      matchedServers.add(t.serverId);
    }
  }

  if (matchedServers.size === 0) {
    return [MEMORY_TOOL_DEFINITION, MCP_TOOL_DEFINITION];
  }

  const filtered = allTools.filter((t) => matchedServers.has(t.serverId));
  filtered.push(MEMORY_TOOL_DEFINITION, MCP_TOOL_DEFINITION);
  return filtered;
}

const HEAVY_PROMPT_RE = /\b(architecture|audit|analyse\s+compl[eè]te|strat[eé]gie|bilan|r[eé]dige|rapport|refactor|s[eé]curit[eé]|chronique|communiqu[eé])\b/i;

function selectModelForTurn(prompt: string, toolCount: number): string {
  if (prompt.length < 450 && toolCount <= 12 && !HEAVY_PROMPT_RE.test(prompt)) {
    return FAST_MODEL;
  }
  if (toolCount <= 2 && prompt.length < 600) {
    return FAST_MODEL;
  }
  return PRO_MODEL;
}

export class Orchestrator {
  private ai: GoogleGenAI;
  private mcp: McpManager;
  private sessions: Map<string, ConversationSession> = new Map();
  /** Verrou serveur anti-double-exécution sur les pendingActions */
  private resolvedPendingIds: Map<string, { status: "executed" | "rejected"; result: string }> =
    new Map();

  constructor(apiKey: string, mcp: McpManager) {
    this.ai = new GoogleGenAI({ apiKey });
    this.mcp = mcp;
  }

  private buildGeminiTools(tools?: ToolDefinition[]): {
    functionDeclarations: Array<{
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    }>;
  } {
    const list: ToolDefinition[] = tools ?? [
      ...this.mcp.getAllTools(),
      MEMORY_TOOL_DEFINITION,
      MCP_TOOL_DEFINITION,
    ];
    return {
      functionDeclarations: list.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: {
          type: "OBJECT",
          properties: tool.inputSchema.properties || {},
          required: tool.inputSchema.required || [],
        },
      })),
    };
  }

  private getOrCreateSession(
    conversationId: string,
    mode: AlfMode = "general",
    modelName: string = PRO_MODEL,
    query = ""
  ): ConversationSession {
    const existing = this.sessions.get(conversationId);
    if (existing && existing.mode === mode) {
      return existing;
    }

    const memory = loadContextualMemory(query);
    const profileCtx = buildActiveProfilePromptContext();
    const baseInstruction = buildSystemInstruction(mode, memory);
    const instruction = profileCtx
      ? `${baseInstruction}\n\n${profileCtx}`
      : baseInstruction;

    const chat = this.ai.chats.create({
      model: modelName,
      config: {
        systemInstruction: instruction,
      },
    });

    const session: ConversationSession = {
      chat,
      mode,
      pendingTurn: null,
    };
    this.sessions.set(conversationId, session);
    return session;
  }

  resetSessions(): void {
    this.sessions.clear();
  }

  /**
   * Synchronise la session Gemini avec les functionResponse accumulées
   * en bloquant tout nouvel appel d'outil (Mode NONE) pour éviter les doublons.
   */
  private async flushPendingTurnToChat(
    session: ConversationSession
  ): Promise<void> {
    if (!session.pendingTurn) return;

    const { collectedResponses, unresolvedPending } = session.pendingTurn;
    for (const [, meta] of unresolvedPending.entries()) {
      collectedResponses.push({
        functionResponse: {
          ...(meta.callId ? { id: meta.callId } : {}),
          name: meta.toolName,
          response: {
            status: "NON_VALIDEE",
            message:
              "Action non validée par l'utilisateur avant la suite de la conversation.",
          },
        },
      });
    }

    session.pendingTurn = null;

    if (collectedResponses.length === 0) return;

    try {
      await withRetry("GeminiSync", () =>
        session.chat.sendMessage({
          message: collectedResponses,
          config: {
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.NONE,
              },
            },
          },
        })
      );
    } catch (err) {
      console.warn(
        "[Orchestrator] Échec de synchronisation post-validation avec Gemini :",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  async chat(
    prompt: string,
    conversationId?: string,
    mode: AlfMode = "general",
    onTextChunk?: (chunk: string) => void
  ): Promise<ChatResponse> {
    const cid = conversationId || randomUUID();
    const matchedServers = getMatchedServerIds(mode, prompt);
    if (matchedServers.size > 0) {
      await this.mcp.ensureServersConnected(matchedServers);
    }
    const allTools = this.mcp.getAllTools();
    const selectedTools = selectRelevantTools(allTools, mode, prompt, matchedServers);
    const targetModel = selectModelForTurn(prompt, selectedTools.length);
    const session = this.getOrCreateSession(cid, mode, targetModel, prompt);
    const actions: Action[] = [];
    const pendingActions: PendingAction[] = [];
    const externalSourcesSeen: string[] = [];

    console.log(
      `[Orchestrator] Route -> model=${targetModel} | tools=${selectedTools.length}/${allTools.length + 1} | mode=${mode} | stream=${Boolean(onTextChunk)}`
    );

    const runGeminiTurn = async (
      payload: Parameters<typeof session.chat.sendMessage>[0]
    ): Promise<{ text: string; functionCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> }> => {
      if (!onTextChunk) {
        const res = await withRetry("Chat", () => session.chat.sendMessage(payload));
        return {
          text: res.text || "",
          functionCalls: (res.functionCalls || []) as Array<{ id?: string; name?: string; args?: Record<string, unknown> }>,
        };
      }
      const stream = await withRetry("ChatStream", () =>
        session.chat.sendMessageStream(payload)
      );
      let fullText = "";
      const collectedCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> = [];
      for await (const chunk of stream) {
        const delta = chunk.text || "";
        if (delta) {
          fullText += delta;
          onTextChunk(delta);
        }
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          collectedCalls.push(
            ...(chunk.functionCalls as Array<{ id?: string; name?: string; args?: Record<string, unknown> }>)
          );
        }
      }
      return { text: fullText, functionCalls: collectedCalls };
    };

    try {
      // Si un tour précédent avait laissé des actions en attente non résolues,
      // on les clôture proprement avant d'envoyer le nouveau message utilisateur.
      if (session.pendingTurn) {
        await this.flushPendingTurnToChat(session);
      }

      let response = await runGeminiTurn({
        message: prompt,
        config: {
          tools: [this.buildGeminiTools(selectedTools)],
        },
      });

      const MAX_TOOL_TURNS = 20;
      let safetyCounter = 0;
      while (
        response.functionCalls &&
        response.functionCalls.length > 0 &&
        safetyCounter < MAX_TOOL_TURNS
      ) {
        safetyCounter++;
        const calls = response.functionCalls;
        const turnResponses: FunctionResponsePart[] = [];
        const turnPendingMap = new Map<
          string,
          { callId?: string; toolName: string }
        >();

        for (const call of calls) {
          const callName = call.name || "";
          const callArgs = (call.args as Record<string, unknown>) || {};

          // Garde-fou RBAC (hiérarchie Dirigeant / Responsable / Collaborateur)
          const rbacCheck = canActiveProfileUseTool(callName);
          if (!rbacCheck.allowed) {
            turnResponses.push({
              functionResponse: {
                ...(call.id ? { id: call.id } : {}),
                name: callName,
                response: {
                  error: rbacCheck.message || `Accès refusé pour l'outil ${callName}.`,
                },
              },
            });
            continue;
          }

          if (TOOLS_REQUIRING_VALIDATION.has(callName)) {
            logExternalTriggerAudit(callName, externalSourcesSeen);

            const pending: PendingAction = {
              id: randomUUID(),
              toolName: callName,
              serverId: this.mcp.getTool(callName)?.serverId || "unknown",
              args: callArgs,
              createdAt: Date.now(),
              callId: call.id,
            };
            pendingActions.push(pending);
            turnPendingMap.set(pending.id, {
              callId: call.id,
              toolName: callName,
            });
            continue;
          }

          try {
            let rawResult: string;
            if (callName === MEMORY_TOOL_NAME) {
              rawResult = executeMemoryTool(callArgs);
            } else if (callName === MCP_TOOL_NAME) {
              const action = String(callArgs.action || "status").toLowerCase();
              const targetId = String(callArgs.id || "").trim();
              if (action === "enable" || action === "disable") {
                if (!targetId) {
                  rawResult = JSON.stringify({
                    ok: false,
                    error: "Paramètre 'id' requis pour enable/disable.",
                  });
                } else {
                  const updated = await this.mcp.setServerEnabled(
                    targetId,
                    action === "enable"
                  );
                  rawResult = updated
                    ? JSON.stringify({ ok: true, action, server: updated })
                    : JSON.stringify({
                        ok: false,
                        error: `Serveur MCP introuvable : ${targetId}`,
                      });
                }
              } else {
                const status = this.mcp.getStatus().map((s) => ({
                  id: s.id,
                  state: s.disabled
                    ? "OFF"
                    : s.connected
                      ? "ON"
                      : s.error
                        ? "ERROR"
                        : "STANDBY",
                  toolCount: s.toolCount,
                  error: s.error || null,
                }));
                rawResult = JSON.stringify({ ok: true, servers: status });
              }
            } else {
              rawResult = await this.mcp.callTool(callName, callArgs);
            }

            if (UNTRUSTED_CONTENT_TOOLS.has(callName)) {
              externalSourcesSeen.push(callName);
            }

            // On conserve le résultat brut pour le rendu UI
            actions.push({
              toolName: callName,
              serverId:
                callName === MEMORY_TOOL_NAME
                  ? "memoire"
                  : callName === MCP_TOOL_NAME
                    ? "mcp"
                    : this.mcp.getTool(callName)?.serverId || "unknown",
              args: callArgs,
              result: rawResult,
              timestamp: Date.now(),
            });

            // On isole les contenus externes avant injection dans le LLM
            const llmSafeResult = wrapExternalContent(callName, rawResult);

            turnResponses.push({
              functionResponse: {
                ...(call.id ? { id: call.id } : {}),
                name: callName,
                response: { result: llmSafeResult },
              },
            });
          } catch (toolError) {
            const errorMsg =
              toolError instanceof Error
                ? toolError.message
                : String(toolError);

            actions.push({
              toolName: callName,
              serverId: this.mcp.getTool(callName)?.serverId || "unknown",
              args: callArgs,
              result: `ERREUR : ${errorMsg}`,
              timestamp: Date.now(),
            });

            // On renvoie l'erreur au modèle pour qu'il l'explique proprement ou s'adapte
            turnResponses.push({
              functionResponse: {
                ...(call.id ? { id: call.id } : {}),
                name: callName,
                response: {
                  error: errorMsg,
                  instruction:
                    "L'outil a échoué. Informe clairement l'utilisateur de la cause et propose une alternative sans inventer de résultat.",
                },
              },
            });
          }
        }

        // Si au moins un outil demande validation humaine, on met le tour en pause
        // et on mémorise les réponses déjà collectées pour synchronisation ultérieure.
        if (turnPendingMap.size > 0) {
          session.pendingTurn = {
            collectedResponses: turnResponses,
            unresolvedPending: turnPendingMap,
          };
          break;
        }

        // Sinon, tous les appels du tour ont une réponse : on continue la boucle.
        response = await runGeminiTurn({
          message: turnResponses,
        });
      }

      // Si la limite d'appels d'outils a été atteinte alors que le modèle voulait encore appeler un outil,
      // on force un tour de synthèse finale (Mode NONE) pour ne JAMAIS rendre une réponse vide.
      if (
        pendingActions.length === 0 &&
        response.functionCalls &&
        response.functionCalls.length > 0
      ) {
        const finalClosureResponses: FunctionResponsePart[] =
          response.functionCalls.map((call) => ({
            functionResponse: {
              ...(call.id ? { id: call.id } : {}),
              name: call.name || "unknown",
              response: {
                status: "LIMITE_OUTILS_ATTEINTE",
                instruction:
                  "Limite d'appels d'outils atteinte pour ce tour. Ne demande plus d'outil : rédige immédiatement une réponse finale complète, claire, structurée et strictement basée sur tous les éléments factuels déjà collectés.",
              },
            },
          }));

        response = await runGeminiTurn({
          message: finalClosureResponses,
          config: {
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.NONE,
              },
            },
          },
        });
      }

      const fallbackPendingText =
        pendingActions.length > 0
          ? `Action prête et mise en attente de votre validation dans le panneau de droite (${pendingActions
              .map((p) => p.toolName)
              .join(", ")}).`
          : "(pas de réponse textuelle)";

      return {
        conversationId: cid,
        mode: session.mode,
        response: response.text?.trim() || fallbackPendingText,
        actions,
        pendingActions,
      };
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : String(error);
      return {
        conversationId: cid,
        mode: session.mode,
        response: "",
        actions,
        pendingActions,
        error: formatFriendlyGeminiError(rawMsg),
      };
    }
  }

  async transcribe(
    audioBase64: string,
    mimeType: string
  ): Promise<{ text: string; error?: string }> {
    const cleanBase64 = audioBase64.replace(/^data:audio\/[^;]+;base64,/, "");

    try {
      const response = await withRetry("Transcribe", () =>
        this.ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text: "Transcris exactement ce qui est dit dans cet audio, en français. Réponds uniquement avec la transcription, sans commentaire, sans ponctuation superflue, sans guillemets. Si l'audio est silencieux ou incompréhensible, réponds avec une chaîne vide.",
                },
              ],
            },
          ],
        })
      );

      const candidate = response.candidates?.[0];
      const parts = candidate?.content?.parts || [];

      let transcript = "";

      for (const part of parts) {
        if (part.text) {
          transcript += part.text;
          continue;
        }
        const audioTrans = (part as any).audioTranscription;
        if (audioTrans?.text) {
          transcript += audioTrans.text;
        }
      }

      return { text: transcript.trim() };
    } catch (error) {
      return {
        text: "",
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async executePendingAction(
    toolName: string,
    args: Record<string, unknown>,
    pendingId?: string,
    conversationId?: string
  ): Promise<{ result: string; error?: string; alreadyExecuted?: boolean }> {
    // Verrou anti-double-exécution côté serveur
    if (pendingId && this.resolvedPendingIds.has(pendingId)) {
      const prev = this.resolvedPendingIds.get(pendingId)!;
      return {
        result: prev.result,
        alreadyExecuted: true,
        ...(prev.status === "rejected"
          ? { error: "Cette action a déjà été annulée." }
          : {}),
      };
    }

    try {
      const result = await this.mcp.callTool(toolName, args);

      if (pendingId) {
        this.resolvedPendingIds.set(pendingId, { status: "executed", result });
      }

      await this.recordPendingResolution(
        conversationId,
        pendingId,
        toolName,
        {
          status: "EXECUTE_ET_VALIDE_PAR_UTILISATEUR",
          result,
        }
      );

      return { result };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);

      await this.recordPendingResolution(
        conversationId,
        pendingId,
        toolName,
        {
          status: "ERREUR_EXECUTION",
          error: errMsg,
        }
      );

      return {
        result: "",
        error: errMsg,
      };
    }
  }

  async rejectPendingAction(
    pendingId: string,
    conversationId?: string,
    reason?: string
  ): Promise<{ ok: boolean }> {
    if (this.resolvedPendingIds.has(pendingId)) {
      return { ok: true };
    }

    const msg = reason || "Action annulée par l'utilisateur.";
    this.resolvedPendingIds.set(pendingId, { status: "rejected", result: msg });

    const session = conversationId
      ? this.sessions.get(conversationId)
      : undefined;
    const meta = session?.pendingTurn?.unresolvedPending.get(pendingId);

    if (session && meta) {
      await this.recordPendingResolution(
        conversationId,
        pendingId,
        meta.toolName,
        {
          status: "ANNULEE_PAR_UTILISATEUR",
          message: msg,
        }
      );
    }

    return { ok: true };
  }

  private async recordPendingResolution(
    conversationId: string | undefined,
    pendingId: string | undefined,
    toolName: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    if (!conversationId || !pendingId) return;
    const session = this.sessions.get(conversationId);
    if (!session?.pendingTurn) return;

    const meta = session.pendingTurn.unresolvedPending.get(pendingId);
    if (!meta) return;

    session.pendingTurn.unresolvedPending.delete(pendingId);
    session.pendingTurn.collectedResponses.push({
      functionResponse: {
        ...(meta.callId ? { id: meta.callId } : {}),
        name: meta.toolName || toolName,
        response: payload,
      },
    });

    // Dès que toutes les actions en attente du tour sont résolues, on synchronise Gemini
    if (session.pendingTurn.unresolvedPending.size === 0) {
      await this.flushPendingTurnToChat(session);
    }
  }

  resetConversation(conversationId: string): void {
    this.sessions.delete(conversationId);
  }

  resetAllConversations(): void {
    this.sessions.clear();
  }
}
