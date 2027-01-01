import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, resolve } from "path";
import type { ToolDefinition } from "./types.js";
import { getActiveMemoryFileName } from "./profiles.js";
import {
  addStructuredMemory,
  buildContextualMemory,
  deleteMemory,
  listMemories,
  migrateMarkdownMemoryIfEmpty,
  searchMemories,
  type StoredMemoryEntry,
  type StructuredMemoryCategory,
} from "./memory-db.js";

export type MemoryCategory = StructuredMemoryCategory;

const SECTION_HEADINGS: Record<MemoryCategory, string> = {
  journal: "## 5. Journal des Sessions",
  directives: "## 3. Directives Éditoriales et Habitudes de Travail",
  ecosysteme: "## 2. Écosystème Connecté",
  jalons: "## 4. Jalons Techniques & Évolutions",
  projets: "## 6. Projets Actifs",
  faits: "## 7. Faits & Contexte Temporaire",
};

const DEFAULT_MEMORY_TEMPLATE = `# Carnet de Mémoire Persistante d'Alf

Ce document constitue la mémoire à long terme d'Alf. Il est rechargé automatiquement entre les sessions et enrichi au fil de vos échanges grâce à l'outil intégré \`memoriser_note\`.

## 1. Profil et Identité
- Assistant personnel autonome local-first (Alf 2.2.1 — Tauri v2, MCP, Hybrid Cloud / Local AI).

## 2. Écosystème Connecté
- Architecture modulaire Model Context Protocol (MCP) avec validation humaine (Human-in-the-Loop) et bac à sable anti-injection.

## 3. Directives Éditoriales et Habitudes de Travail
- Validation humaine systématique avant tout envoi d'email ou action d'écriture externe.
- Réponses claires, factuelles, structurées et bilingues (FR / EN).

## 4. Jalons Techniques & Évolutions
- Version 2.2.1 : moteur Hybride Cloud ↔ IA Locale (Ollama / LM Studio / vLLM), diagnostic GPU/VRAM, synthèse vocale neuronale accélérée (8 voix Pocket TTS), Hub Clients & Facturation, CRM SQLite & Radar Veille, suite QA Playwright & Benchmark.

## 5. Journal des Sessions
- ${formatFrenchDate(new Date())} : initialisation du carnet de mémoire persistante locale d'Alf 2.2.1.
`;

export function formatFrenchDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Résout un chemin fiable et persistant pour MEMOIRE_ALF.md :
 * 1. Variable d'environnement ALF_MEMORY_PATH (si définie)
 * 2. Dossier courant (mode dev / repo local)
 * 3. À côté de l'exécutable compilé
 * 4. Repli propre dans %APPDATA%/Alf/MEMOIRE_ALF.md (installations autonomes)
 */
export function resolveMemoryPath(): string {
  const activeFile = getActiveMemoryFileName();
  // Pour un collaborateur (fichier dédié MEMOIRE_prof_*.md), on isole sa mémoire dans %APPDATA%/Alf/memories/
  if (activeFile !== "MEMOIRE_ALF.md") {
    const appData =
      process.env.APPDATA || resolve(os.homedir(), "AppData", "Roaming");
    const memDir = resolve(appData, "Alf", "memories");
    try {
      mkdirSync(memDir, { recursive: true });
    } catch {
      // ignore
    }
    return resolve(memDir, activeFile);
  }

  const candidates = [
    process.env.ALF_MEMORY_PATH ? resolve(process.env.ALF_MEMORY_PATH) : "",
    resolve(process.cwd(), "MEMOIRE_ALF.md"),
    resolve(dirname(process.execPath), "MEMOIRE_ALF.md"),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  // Si on est dans un dossier projet (package.json présent), on écrit dedans
  if (existsSync(resolve(process.cwd(), "package.json"))) {
    return resolve(process.cwd(), "MEMOIRE_ALF.md");
  }

  const appData =
    process.env.APPDATA || resolve(os.homedir(), "AppData", "Roaming");
  const fallbackDir = resolve(appData, "Alf");
  try {
    mkdirSync(fallbackDir, { recursive: true });
  } catch {
    // ignore
  }
  return resolve(fallbackDir, "MEMOIRE_ALF.md");
}

export function loadPersistentMemory(): string {
  try {
    const memoryPath = resolveMemoryPath();
    if (existsSync(memoryPath)) {
      return readFileSync(memoryPath, "utf-8");
    }
    writeFileSync(memoryPath, DEFAULT_MEMORY_TEMPLATE, "utf-8");
    return DEFAULT_MEMORY_TEMPLATE;
  } catch {
    return DEFAULT_MEMORY_TEMPLATE;
  }
}

export function savePersistentMemory(content: string): {
  ok: boolean;
  path: string;
} {
  const memoryPath = resolveMemoryPath();
  mkdirSync(dirname(memoryPath), { recursive: true });
  writeFileSync(memoryPath, content, "utf-8");
  return { ok: true, path: memoryPath };
}

export function appendMemoryEntry(
  note: string,
  category: MemoryCategory = "journal",
  options?: { tags?: string | string[]; expiresInDays?: number | null }
): {
  ok: boolean;
  duplicate: boolean;
  entry: string;
  path: string;
  memory: string;
  id?: number;
} {
  const cleaned = String(note || "")
    .replace(/\r?\n+/g, " ")
    .trim();
  if (!cleaned) {
    throw new Error("La note à mémoriser est vide.");
  }

  const profileKey = getActiveMemoryFileName();
  const current = loadPersistentMemory();
  let dbId: number | undefined;
  let dbDuplicate = false;

  try {
    migrateMarkdownMemoryIfEmpty(profileKey, current);
    const dbResult = addStructuredMemory({
      profileKey,
      category,
      content: cleaned,
      tags: options?.tags,
      expiresInDays: options?.expiresInDays,
    });
    dbId = dbResult.entry.id;
    dbDuplicate = dbResult.duplicate;
  } catch (err) {
    console.warn("[MemoryDB] Fallback Markdown uniquement :", err);
  }

  const dateLabel = formatFrenchDate(new Date());
  const bullet =
    category === "journal"
      ? `- ${dateLabel} : ${cleaned}`
      : `- ${cleaned} (ajouté le ${dateLabel})`;

  // Évite les doublons exacts
  if (dbDuplicate && current.toLowerCase().includes(cleaned.toLowerCase())) {
    return {
      ok: true,
      duplicate: true,
      entry: bullet,
      path: resolveMemoryPath(),
      memory: current,
      id: dbId,
    };
  }
  if (current.toLowerCase().includes(cleaned.toLowerCase())) {
    return {
      ok: true,
      duplicate: true,
      entry: bullet,
      path: resolveMemoryPath(),
      memory: current,
      id: dbId,
    };
  }

  const heading = SECTION_HEADINGS[category] || SECTION_HEADINGS.journal;
  const lines = current.replace(/\r\n/g, "\n").split("\n");
  const headingIdx = lines.findIndex(
    (l) => l.trim().toLowerCase() === heading.toLowerCase()
  );

  let updatedContent: string;
  if (headingIdx === -1) {
    const trimmed = current.trimEnd();
    updatedContent = `${trimmed}\n\n${heading}\n${bullet}\n`;
  } else {
    // Insère à la fin de la section (juste avant le prochain titre ##)
    let insertIdx = lines.length;
    for (let i = headingIdx + 1; i < lines.length; i++) {
      if (lines[i].startsWith("## ")) {
        insertIdx = i;
        break;
      }
    }
    while (insertIdx > headingIdx + 1 && lines[insertIdx - 1].trim() === "") {
      insertIdx--;
    }
    lines.splice(insertIdx, 0, bullet);
    updatedContent = lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  }

  const saved = savePersistentMemory(updatedContent);
  return {
    ok: true,
    duplicate: false,
    entry: bullet,
    path: saved.path,
    memory: updatedContent,
    id: dbId,
  };
}

export function loadContextualMemory(query = ""): string {
  try {
    const profileKey = getActiveMemoryFileName();
    const md = loadPersistentMemory();
    migrateMarkdownMemoryIfEmpty(profileKey, md);
    const contextual = buildContextualMemory({ profileKey, query });
    return contextual || md;
  } catch (err) {
    console.warn("[MemoryDB] Repli vers MEMOIRE_ALF.md :", err);
    return loadPersistentMemory();
  }
}

export function searchStructuredMemories(
  query: string,
  limit = 10
): StoredMemoryEntry[] {
  const profileKey = getActiveMemoryFileName();
  migrateMarkdownMemoryIfEmpty(profileKey, loadPersistentMemory());
  return query.trim()
    ? searchMemories({ profileKey, query, limit })
    : listMemories({ profileKey, limit });
}

export function deleteStructuredMemory(id: number): boolean {
  const profileKey = getActiveMemoryFileName();
  return deleteMemory(profileKey, id);
}

export const MEMORY_TOOL_NAME = "memoriser_note";

export const MEMORY_TOOL_DEFINITION: ToolDefinition = {
  name: MEMORY_TOOL_NAME,
  serverId: "memoire",
  domain: "general",
  description:
    "Enregistre définitivement une information importante, une préférence de l'utilisateur, un projet actif, un fait temporaire ou un jalon de session dans la mémoire structurée locale (SQLite FTS5 + miroir MEMOIRE_ALF.md). À utiliser dès que l'utilisateur dit « retiens que… », « note dans ta mémoire… », « souviens-toi de… », ou lorsqu'une décision/habitude durable mérite d'être retenue entre sessions.",
  inputSchema: {
    type: "object",
    properties: {
      note: {
        type: "string",
        description:
          "Phrase claire, concise et factuelle à retenir durablement (sans données sensibles ni mots de passe).",
      },
      categorie: {
        type: "string",
        enum: ["journal", "directives", "projets", "ecosysteme", "jalons", "faits"],
        description:
          "Rubrique cible : 'journal' (défaut, entrée datée), 'directives' (préférence / règle de travail durable), 'projets' (projet actif), 'ecosysteme' (outil / compte), 'jalons' (évolution technique), 'faits' (info ponctuelle / temporaire).",
      },
      tags: {
        type: "string",
        description: "Mots-clés séparés par des virgules pour faciliter la recherche FTS5 (optionnel).",
      },
      expires_in_days: {
        type: "number",
        description: "Durée de conservation en jours pour un fait temporaire (optionnel).",
      },
    },
    required: ["note"],
  },
};

export function executeMemoryTool(args: Record<string, unknown>): string {
  const note = String(args.note || "").trim();
  const rawCat = String(args.categorie || "journal").toLowerCase();
  const category: MemoryCategory =
    rawCat === "directives" ||
    rawCat === "projets" ||
    rawCat === "ecosysteme" ||
    rawCat === "jalons" ||
    rawCat === "faits" ||
    rawCat === "journal"
      ? rawCat
      : "journal";
  const tags = typeof args.tags === "string" ? args.tags : undefined;
  const expiresInDays =
    typeof args.expires_in_days === "number" ? args.expires_in_days : undefined;

  const result = appendMemoryEntry(note, category, { tags, expiresInDays });
  return JSON.stringify({
    ok: result.ok,
    duplicate: result.duplicate,
    id: result.id ?? null,
    categorie: category,
    entree_ajoutee: result.entry,
    fichier: "memory.db + MEMOIRE_ALF.md",
  });
}
