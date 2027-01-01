import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import { loadInstalledPlugins, type LoadedPluginManifest, type PluginGroup } from "./plugins-loader.js";
import { registerPluginSecurityRules } from "./security.js";
import type {
  McpConfig,
  McpServerConfig,
  ToolDefinition,
  ServerStatus,
} from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface ManagedServer {
  id: string;
  config: McpServerConfig;
  group: PluginGroup;
  client: Client | null;
  connected: boolean;
  disabled?: boolean;
  lastUsedAt?: number;
  tools: ToolDefinition[];
  error?: string;
}

const EAGER_SERVERS = new Set(["email", "prospection"]);
const IDLE_SLEEP_MS = 15 * 60_000;

function resolveMcpPrefsPath(): string {
  if (process.env.ALF_MCP_PREFS_PATH?.trim()) {
    return resolve(process.env.ALF_MCP_PREFS_PATH.trim());
  }
  const appData = process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "mcp-prefs.json"));
}

function readDisabledServers(): Set<string> {
  const filePath = resolveMcpPrefsPath();
  if (!existsSync(filePath)) return new Set();
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf-8"));
    const list = Array.isArray(parsed?.disabled) ? parsed.disabled : [];
    return new Set(list.map((s: unknown) => String(s || "").trim()).filter(Boolean));
  } catch {
    return new Set();
  }
}

function writeDisabledServers(disabled: Set<string>): void {
  const filePath = resolveMcpPrefsPath();
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(
    filePath,
    JSON.stringify({ disabled: Array.from(disabled).sort() }, null, 2) + "\n",
    "utf-8"
  );
}

/**
 * Remplace les `${VAR}` dans une chaîne par la valeur de process.env.VAR.
 * Utilisé pour injecter des secrets depuis .env dans mcp.config.json.
 */
function substituteEnvVars(value: string): string {
  return value.replace(/\$\{([A-Z_][A-Z0-9_]*)\}/g, (_, varName) => {
    const envValue = process.env[varName];
    if (envValue === undefined) {
      console.warn(`[MCP] Variable d'environnement manquante: ${varName}`);
      return "";
    }
    return envValue;
  });
}

/**
 * Applique la substitution sur tous les champs d'une config serveur.
 */
function resolveServerConfig(config: McpServerConfig): McpServerConfig {
  const resolved: McpServerConfig = { ...config };

  if (resolved.args) {
    resolved.args = resolved.args.map(substituteEnvVars);
  }

  if (resolved.env) {
    const newEnv: Record<string, string> = {};
    for (const [key, value] of Object.entries(resolved.env)) {
      newEnv[key] = substituteEnvVars(value);
    }
    resolved.env = newEnv;
  }

  return resolved;
}

/**
 * Filtre process.env pour ne garder que les valeurs définies (non-undefined).
 * Nécessaire car NodeJS.ProcessEnv est de type Record<string, string | undefined>.
 */
function getCleanEnv(): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

export class McpManager {
  private servers: Map<string, ManagedServer> = new Map();
  private toolsIndex: Map<string, ToolDefinition> = new Map();
  private pluginManifests: LoadedPluginManifest[] = [];
  private disabledServers: Set<string> = readDisabledServers();
  private idleTimer: NodeJS.Timeout | null = null;
  private connectingPromises: Map<string, Promise<void>> = new Map();

  constructor(configPath?: string) {
    // Résolution du chemin de config :
    // - Priorité 1 : paramètre explicite (mode programmatique)
    // - Priorité 2 : variable d'environnement ALF_MCP_CONFIG_PATH (mode exe compilé)
    // - Priorité 3 : __dirname (mode dev, npm run server)
    const path =
      configPath ||
      process.env.ALF_MCP_CONFIG_PATH ||
      resolve(__dirname, "mcp.config.json");

    console.log(`[MCP] Chargement de la config depuis : ${path}`);
    if (existsSync(path)) {
      const raw = readFileSync(path, "utf-8");
      const config: McpConfig = JSON.parse(raw);

      for (const [id, serverConfig] of Object.entries(config.servers)) {
        const lower = id.toLowerCase();
        const group: PluginGroup = lower.startsWith("pack-association")
          ? "community"
          : lower.startsWith("pack-") || lower.startsWith("mcp-eval-pro")
            ? "pro"
            : "core";
        this.servers.set(id, {
          id,
          config: resolveServerConfig(serverConfig),
          group,
          client: null,
          connected: false,
          tools: [],
        });
      }
    } else {
      console.warn(
        `[MCP] Fichier de config introuvable (${path}) — mode autonome / démo sans serveurs MCP locaux.`
      );
    }

    // Micro-hook Alf Core v2.2 : découverte automatique des plugins externes (%APPDATA%\Alf\plugins)
    const pluginsBundle = loadInstalledPlugins();
    this.pluginManifests = pluginsBundle.manifests;
    if (pluginsBundle.manifests.length > 0) {
      registerPluginSecurityRules(
        pluginsBundle.requiresValidation,
        pluginsBundle.untrustedOutput
      );
      for (const [id, serverConfig] of Object.entries(pluginsBundle.mcpServers)) {
        if (this.servers.has(id)) continue;
        this.servers.set(id, {
          id,
          config: resolveServerConfig(serverConfig),
          group: serverConfig.group,
          client: null,
          connected: false,
          tools: [],
        });
      }
      console.log(
        `[Plugins] ${pluginsBundle.manifests.length} plugin(s) auto-chargé(s) depuis ${pluginsBundle.pluginsDir}`
      );
    }

    // Chargement des serveurs MCP tiers utilisateur (%APPDATA%\Alf\data\user-mcp.json)
    this.loadUserMcpServersFromDisk();
  }

  private resolveUserMcpPath(): string {
    if (process.env.ALF_USER_MCP_PATH?.trim()) {
      return resolve(process.env.ALF_USER_MCP_PATH.trim());
    }
    const appData =
      process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
    return resolve(join(appData, "Alf", "data", "user-mcp.json"));
  }

  private loadUserMcpServersFromDisk(): void {
    const userMcpPath = this.resolveUserMcpPath();
    if (!existsSync(userMcpPath)) return;
    try {
      const parsed = JSON.parse(readFileSync(userMcpPath, "utf-8"));
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.servers)
          ? parsed.servers
          : [];
      for (const s of list) {
        if (!s || typeof s.id !== "string" || typeof s.command !== "string") continue;
        if (this.servers.has(s.id)) continue;
        this.servers.set(s.id, {
          id: s.id,
          config: resolveServerConfig({
            command: s.command,
            args: Array.isArray(s.args) ? s.args : [],
            domains: ["general"],
            description: String(s.description || `Extension MCP ${s.id}`),
          }),
          group: "extension",
          client: null,
          connected: false,
          tools: [],
        });
      }
    } catch (err) {
      console.warn("[MCP] Erreur lecture user-mcp.json :", err);
    }
  }

  getLoadedPlugins(): LoadedPluginManifest[] {
    return this.pluginManifests;
  }

  getServerToolNames(id: string): string[] {
    return this.servers.get(id)?.tools.map((t) => t.name) || [];
  }

  /**
   * Connecte ou recharge à chaud un serveur MCP sans redémarrer Alf.
   */
  async addOrReloadServer(
    id: string,
    config: McpServerConfig,
    group: PluginGroup = "extension"
  ): Promise<ServerStatus> {
    const existing = this.servers.get(id);
    if (existing) {
      for (const tool of existing.tools) {
        this.toolsIndex.delete(tool.name);
      }
      if (existing.client) {
        try {
          await existing.client.close();
        } catch {
          // ignore
        }
      }
    }

    const server: ManagedServer = {
      id,
      config: resolveServerConfig(config),
      group,
      client: null,
      connected: false,
      tools: [],
    };
    this.servers.set(id, server);
    await this.connectServer(server);

    return {
      id: server.id,
      connected: server.connected,
      toolCount: server.tools.length,
      group: server.group,
      error: server.error,
    };
  }

  /**
   * Déconnecte et supprime à chaud un serveur MCP tiers.
   */
  async removeServer(id: string): Promise<boolean> {
    const existing = this.servers.get(id);
    if (!existing) return false;
    for (const tool of existing.tools) {
      this.toolsIndex.delete(tool.name);
    }
    if (existing.client) {
      try {
        await existing.client.close();
      } catch {
        // ignore
      }
    }
    this.servers.delete(id);
    return true;
  }

  /**
   * Recharge à chaud le serveur MCP email (après ajout/suppression de boîte mail).
   */
  async reloadEmailServer(): Promise<ServerStatus | null> {
    const emailServer = this.servers.get("email");
    if (!emailServer) return null;
    return this.addOrReloadServer("email", emailServer.config, emailServer.group);
  }

  async connectAll(): Promise<void> {
    const lazyEnabled = process.env.ALF_DISABLE_LAZY_MCP !== "true";
    const promises = Array.from(this.servers.values()).map((server) => {
      if (this.disabledServers.has(server.id)) {
        server.disabled = true;
        server.connected = false;
        server.tools = [];
        console.log(`[MCP] Ignoré (désactivé) : ${server.id}`);
        return Promise.resolve();
      }
      server.disabled = false;
      if (lazyEnabled && !EAGER_SERVERS.has(server.id)) {
        server.connected = false;
        server.tools = [];
        console.log(`[MCP] En veille (lazy) : ${server.id}`);
        return Promise.resolve();
      }
      return this.connectServer(server);
    });
    await Promise.allSettled(promises);

    if (lazyEnabled && !this.idleTimer) {
      this.idleTimer = setInterval(() => {
        void this.sleepIdleServers();
      }, 60_000);
      if (typeof this.idleTimer.unref === "function") {
        this.idleTimer.unref();
      }
    }
  }

  /**
   * Réveille uniquement les serveurs MCP demandés (s'ils ne sont pas désactivés manuellement).
   */
  async ensureServersConnected(ids: Iterable<string>): Promise<void> {
    const tasks: Promise<void>[] = [];
    for (const id of ids) {
      const server = this.servers.get(id);
      if (!server || server.disabled || this.disabledServers.has(id)) continue;
      server.lastUsedAt = Date.now();
      if (server.connected && server.client) continue;
      const inFlight = this.connectingPromises.get(id);
      if (inFlight) {
        tasks.push(inFlight);
        continue;
      }
      const p = this.connectServer(server).finally(() => {
        this.connectingPromises.delete(id);
      });
      this.connectingPromises.set(id, p);
      tasks.push(p);
    }
    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }
  }

  private async sleepIdleServers(): Promise<void> {
    const now = Date.now();
    for (const server of this.servers.values()) {
      if (EAGER_SERVERS.has(server.id)) continue;
      if (!server.connected || !server.client) continue;
      if (server.lastUsedAt && now - server.lastUsedAt < IDLE_SLEEP_MS) continue;
      for (const tool of server.tools) {
        this.toolsIndex.delete(tool.name);
      }
      server.tools = [];
      server.connected = false;
      try {
        await server.client.close();
      } catch {
        // ignore
      }
      server.client = null;
      console.log(`[MCP] Mis en veille après inactivité : ${server.id}`);
    }
  }

  async setServerEnabled(id: string, enabled: boolean): Promise<ServerStatus | null> {
    const server = this.servers.get(id);
    if (!server) return null;

    if (!enabled) {
      this.disabledServers.add(id);
      writeDisabledServers(this.disabledServers);
      for (const tool of server.tools) {
        this.toolsIndex.delete(tool.name);
      }
      server.tools = [];
      server.connected = false;
      server.disabled = true;
      server.error = undefined;
      if (server.client) {
        try {
          await server.client.close();
        } catch {
          // ignore
        }
        server.client = null;
      }
      console.log(`[MCP] Désactivé à chaud : ${id}`);
    } else {
      this.disabledServers.delete(id);
      writeDisabledServers(this.disabledServers);
      server.disabled = false;
      server.error = undefined;
      await this.connectServer(server);
      console.log(`[MCP] Activé à chaud : ${id} (${server.tools.length} outils)`);
    }

    return {
      id: server.id,
      connected: server.connected,
      toolCount: server.tools.length,
      group: server.group,
      error: server.error,
      ...(server.disabled ? { disabled: true } : {}),
    } as ServerStatus;
  }

  private async connectServer(server: ManagedServer): Promise<void> {
    try {
      console.log(`[MCP] Connexion à ${server.id}...`);

      // Résolution des chemins vers les scripts MCP :
      // - Mode exe compilé : MCP_SERVERS_DIR contient le dossier mcp-servers/
      //   → on extrait le basename (mcp-email.js) et on résout depuis ce dossier
      // - Mode dev : __dirname est le dossier server/, on résout le chemin relatif
      const mcpServersDir = process.env.MCP_SERVERS_DIR;
      const resolvedArgs = server.config.args.map((arg) => {
        if (arg.startsWith("./") || arg.startsWith("../")) {
          if (mcpServersDir) {
            const basename = arg.split("/").pop() || arg;
            return resolve(mcpServersDir, basename);
          }
          return resolve(__dirname, arg);
        }
        return arg;
      });

      const transport = new StdioClientTransport({
        command: server.config.command,
        args: resolvedArgs,
        env: {
          ...getCleanEnv(),
          ...(server.config.env || {}),
        },
      });

const client = new Client(
  { name: `alf-orchestrator-${server.id}`, version: "1.0.0" },
  { 
    capabilities: {},
  }
);
      await client.connect(transport);

      const list = await client.listTools();

      server.client = client;
      server.connected = true;
      server.tools = list.tools.map((tool) => ({
        name: tool.name,
        description: tool.description || "",
        inputSchema: (tool.inputSchema as ToolDefinition["inputSchema"]) || {
          type: "object",
          properties: {},
        },
        serverId: server.id,
        domain: server.config.domains[0] || "general",
      }));

      for (const tool of server.tools) {
        this.toolsIndex.set(tool.name, tool);
      }

      console.log(
        `[MCP] ${server.id} connecté — ${server.tools.length} outil(s)`
      );
    } catch (error) {
      server.connected = false;
      server.error = error instanceof Error ? error.message : String(error);
      console.error(`[MCP] Échec ${server.id}:`, server.error);
    }
  }

  getAllTools(): ToolDefinition[] {
    return Array.from(this.toolsIndex.values());
  }

  getToolsByDomain(): Record<string, ToolDefinition[]> {
    const result: Record<string, ToolDefinition[]> = {};
    for (const tool of this.toolsIndex.values()) {
      if (!result[tool.domain]) result[tool.domain] = [];
      result[tool.domain].push(tool);
    }
    return result;
  }

  getTool(name: string): ToolDefinition | undefined {
    return this.toolsIndex.get(name);
  }

  async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<string> {
    const tool = this.toolsIndex.get(name);
    if (!tool) throw new Error(`Outil inconnu : ${name}`);

    const server = this.servers.get(tool.serverId);
    if (!server) {
      throw new Error(`Serveur MCP "${tool.serverId}" introuvable`);
    }
    if (server.disabled || this.disabledServers.has(server.id)) {
      throw new Error(`Serveur MCP "${tool.serverId}" désactivé`);
    }
    server.lastUsedAt = Date.now();
    if (!server.client) {
      await this.ensureServersConnected([server.id]);
    }
    if (!server.client) {
      throw new Error(`Serveur MCP "${tool.serverId}" non connecté`);
    }

const result = await server.client.callTool(
  {
    name,
    arguments: args,
  },
  undefined,
  {
    timeout: 600000,  // 10 minutes
  }
);
    const content = result.content as Array<{ type: string; text?: string }>;
    if (Array.isArray(content)) {
      return content
        .map((c) => (c.type === "text" ? c.text || "" : ""))
        .join("\n");
    }
    return JSON.stringify(result);
  }

  getStatus(): ServerStatus[] {
    return Array.from(this.servers.values()).map((s) => ({
      id: s.id,
      connected: s.connected,
      toolCount: s.tools.length,
      group: s.group,
      error: s.error,
      ...(s.disabled ? { disabled: true } : {}),
    } as ServerStatus));
  }

  async shutdown(): Promise<void> {
    if (this.idleTimer) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
    }
    for (const server of this.servers.values()) {
      if (server.client) {
        try {
          await server.client.close();
        } catch {
          // ignore
        }
      }
    }
  }
}