import { existsSync, readdirSync, readFileSync, realpathSync } from "fs";
import os from "os";
import { join, resolve } from "path";
import type { McpServerConfig } from "./types.js";

export type PluginGroup = "core" | "pro" | "community" | "extension";

export interface LoadedPluginManifest {
  id: string;
  name: string;
  version: string;
  build_date?: string;
  mcp_entry: string;
  domains: string[];
  community?: boolean;
  requires_license?: boolean;
  license_module?: string;
  group: PluginGroup;
  dir: string;
  security: {
    requiresValidation: string[];
    untrustedOutput: string[];
  };
  tools: string[];
  capabilities: string[];
}

export interface LoadedPluginsBundle {
  pluginsDir: string;
  manifests: LoadedPluginManifest[];
  mcpServers: Record<string, McpServerConfig & { group: PluginGroup }>;
  requiresValidation: string[];
  untrustedOutput: string[];
}

export function resolveDefaultPluginsDir(): string {
  if (process.env.ALF_PLUGINS_DIR?.trim()) {
    return resolve(process.env.ALF_PLUGINS_DIR.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "plugins"));
}

function classifyPluginGroup(raw: Record<string, unknown>): PluginGroup {
  if (raw.community === true || raw.requires_license === false) {
    return "community";
  }
  if (typeof raw.license_module === "string" && raw.license_module.trim()) {
    return "pro";
  }
  return "extension";
}

/**
 * Découvre automatiquement les plugins externes déposés dans `%APPDATA%\Alf\plugins\*\plugin.json`.
 * Micro-hook Alf Core v2.2 — zéro duplication du cœur, tolérant aux erreurs par plugin.
 */
export function loadInstalledPlugins(customDir?: string): LoadedPluginsBundle {
  const pluginsDir = customDir ? resolve(customDir) : resolveDefaultPluginsDir();
  const manifests: LoadedPluginManifest[] = [];
  const mcpServers: Record<string, McpServerConfig & { group: PluginGroup }> = {};
  const requiresValidation: string[] = [];
  const untrustedOutput: string[] = [];

  if (!existsSync(pluginsDir)) {
    return { pluginsDir, manifests, mcpServers, requiresValidation, untrustedOutput };
  }

  let entries: string[] = [];
  try {
    entries = readdirSync(pluginsDir);
  } catch (err) {
    console.warn(`[Plugins] Impossible de lire ${pluginsDir}:`, err);
    return { pluginsDir, manifests, mcpServers, requiresValidation, untrustedOutput };
  }

  for (const entryName of entries) {
    const pluginDir = join(pluginsDir, entryName);
    const manifestPath = join(pluginDir, "plugin.json");
    if (!existsSync(manifestPath)) continue;

    try {
      const raw = JSON.parse(readFileSync(manifestPath, "utf-8")) as Record<string, unknown>;
      const id = typeof raw.id === "string" ? raw.id.trim() : "";
      const mcpEntry = typeof raw.mcp_entry === "string" ? raw.mcp_entry.trim() : "";
      if (!id || !mcpEntry) continue;

      const rawEntry = resolve(pluginDir, mcpEntry);
      if (!existsSync(rawEntry)) {
        console.warn(`[Plugins] Entrée MCP introuvable pour ${id}: ${rawEntry}`);
        continue;
      }
      const resolvedEntry = realpathSync(rawEntry);

      const sec = (raw.security && typeof raw.security === "object"
        ? raw.security
        : {}) as Record<string, unknown>;
      const reqVal = Array.isArray(sec.requiresValidation)
        ? sec.requiresValidation.filter((x): x is string => typeof x === "string")
        : [];
      const untrusted = Array.isArray(sec.untrustedOutput)
        ? sec.untrustedOutput.filter((x): x is string => typeof x === "string")
        : [];
      const domains = Array.isArray(raw.domains)
        ? raw.domains.filter((x): x is string => typeof x === "string")
        : ["general"];
      const group = classifyPluginGroup(raw);

      manifests.push({
        id,
        name: typeof raw.name === "string" ? raw.name : id,
        version: typeof raw.version === "string" ? raw.version : "0.0.0",
        build_date: typeof raw.build_date === "string" ? raw.build_date : undefined,
        mcp_entry: mcpEntry,
        domains,
        community: raw.community === true,
        requires_license: raw.requires_license !== false,
        license_module:
          typeof raw.license_module === "string" ? raw.license_module : undefined,
        group,
        dir: pluginDir,
        security: {
          requiresValidation: reqVal,
          untrustedOutput: untrusted,
        },
        tools: Array.isArray(raw.tools)
          ? raw.tools.filter((x): x is string => typeof x === "string")
          : [],
        capabilities: Array.isArray(raw.capabilities)
          ? raw.capabilities.filter((x): x is string => typeof x === "string")
          : [],
      });

      mcpServers[id] = {
        command: process.execPath.endsWith("node.exe") || process.execPath.endsWith("node")
          ? process.execPath
          : "node",
        args: [resolvedEntry],
        domains,
        description: typeof raw.name === "string" ? raw.name : `Plugin ${id}`,
        group,
      };

      requiresValidation.push(...reqVal);
      untrustedOutput.push(...untrusted);
    } catch (err) {
      console.warn(`[Plugins] Manifeste invalide ignoré (${manifestPath}):`, err);
    }
  }

  return {
    pluginsDir,
    manifests,
    mcpServers,
    requiresValidation: [...new Set(requiresValidation)],
    untrustedOutput: [...new Set(untrustedOutput)],
  };
}
