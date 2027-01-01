import { mkdirSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { DatabaseSync } from "node:sqlite";

export type StructuredMemoryCategory =
  | "directives"
  | "projets"
  | "ecosysteme"
  | "jalons"
  | "faits"
  | "journal";

export interface StoredMemoryEntry {
  id: number;
  profileKey: string;
  category: StructuredMemoryCategory;
  content: string;
  tags: string;
  expiresAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export function resolveMemoryDbPath(): string {
  if (process.env.ALF_MEMORY_DB_PATH?.trim()) {
    return resolve(process.env.ALF_MEMORY_DB_PATH.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "memory.db"));
}

let dbInstance: DatabaseSync | null = null;
let lastDbPath: string | null = null;

function getDb(): DatabaseSync {
  const dbPath = resolveMemoryDbPath();
  if (dbInstance && lastDbPath === dbPath) return dbInstance;

  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_key TEXT NOT NULL DEFAULT 'MEMOIRE_ALF.md',
      category TEXT NOT NULL DEFAULT 'journal',
      content TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      expires_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_memories_profile_cat
      ON memories(profile_key, category, updated_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
      content,
      tags,
      category,
      content='memories',
      content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS memories_ai AFTER INSERT ON memories BEGIN
      INSERT INTO memories_fts(rowid, content, tags, category)
      VALUES (new.id, new.content, new.tags, new.category);
    END;

    CREATE TRIGGER IF NOT EXISTS memories_ad AFTER DELETE ON memories BEGIN
      INSERT INTO memories_fts(memories_fts, rowid, content, tags, category)
      VALUES ('delete', old.id, old.content, old.tags, old.category);
    END;

    CREATE TRIGGER IF NOT EXISTS memories_au AFTER UPDATE ON memories BEGIN
      INSERT INTO memories_fts(memories_fts, rowid, content, tags, category)
      VALUES ('delete', old.id, old.content, old.tags, old.category);
      INSERT INTO memories_fts(rowid, content, tags, category)
      VALUES (new.id, new.content, new.tags, new.category);
    END;
  `);

  dbInstance = db;
  lastDbPath = dbPath;
  return db;
}

function mapRow(row: Record<string, unknown>): StoredMemoryEntry {
  return {
    id: Number(row.id),
    profileKey: String(row.profile_key || "MEMOIRE_ALF.md"),
    category: String(row.category || "journal") as StructuredMemoryCategory,
    content: String(row.content || ""),
    tags: String(row.tags || ""),
    expiresAt: row.expires_at == null ? null : Number(row.expires_at),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function sanitizeFtsQuery(raw: string): string {
  const tokens = String(raw || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 2)
    .slice(0, 12);
  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" OR ");
}

function normalizeTags(tags?: string | string[]): string {
  if (!tags) return "";
  const list = Array.isArray(tags) ? tags : String(tags).split(/[,;]+/);
  return Array.from(
    new Set(
      list
        .map((t) => String(t || "").trim().toLowerCase())
        .filter(Boolean)
    )
  ).join(", ");
}

export function purgeExpiredMemories(): number {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM memories WHERE expires_at IS NOT NULL AND expires_at <= ?")
    .run(Date.now());
  return Number(res.changes || 0);
}

export function addStructuredMemory(params: {
  profileKey: string;
  category: StructuredMemoryCategory;
  content: string;
  tags?: string | string[];
  expiresInDays?: number | null;
}): { ok: boolean; duplicate: boolean; entry: StoredMemoryEntry } {
  purgeExpiredMemories();
  const db = getDb();
  const cleaned = String(params.content || "").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    throw new Error("Le contenu de la mémoire est vide.");
  }

  const existing = db
    .prepare(
      "SELECT * FROM memories WHERE profile_key = ? AND lower(content) = lower(?) LIMIT 1"
    )
    .get(params.profileKey, cleaned) as Record<string, unknown> | undefined;

  if (existing) {
    return { ok: true, duplicate: true, entry: mapRow(existing) };
  }

  const now = Date.now();
  const tags = normalizeTags(params.tags);
  const expiresAt =
    typeof params.expiresInDays === "number" &&
    Number.isFinite(params.expiresInDays) &&
    params.expiresInDays > 0
      ? now + Math.round(params.expiresInDays * 86_400_000)
      : null;

  const info = db
    .prepare(
      `INSERT INTO memories (profile_key, category, content, tags, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(params.profileKey, params.category, cleaned, tags, expiresAt, now, now);

  const inserted = db
    .prepare("SELECT * FROM memories WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;

  return { ok: true, duplicate: false, entry: mapRow(inserted) };
}

export function listMemories(params: {
  profileKey: string;
  category?: StructuredMemoryCategory;
  limit?: number;
}): StoredMemoryEntry[] {
  purgeExpiredMemories();
  const db = getDb();
  const limit = Math.max(1, Math.min(200, Math.floor(params.limit || 50)));
  if (params.category) {
    const rows = db
      .prepare(
        `SELECT * FROM memories
         WHERE profile_key = ? AND category = ?
         ORDER BY updated_at DESC, id DESC
         LIMIT ?`
      )
      .all(params.profileKey, params.category, limit) as Record<string, unknown>[];
    return rows.map(mapRow);
  }
  const rows = db
    .prepare(
      `SELECT * FROM memories
       WHERE profile_key = ?
       ORDER BY updated_at DESC, id DESC
       LIMIT ?`
    )
    .all(params.profileKey, limit) as Record<string, unknown>[];
  return rows.map(mapRow);
}

export function searchMemories(params: {
  profileKey: string;
  query: string;
  limit?: number;
}): StoredMemoryEntry[] {
  purgeExpiredMemories();
  const db = getDb();
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit || 8)));
  const ftsQuery = sanitizeFtsQuery(params.query);
  if (!ftsQuery) {
    return listMemories({ profileKey: params.profileKey, limit });
  }

  const rows = db
    .prepare(
      `SELECT m.*, bm25(memories_fts) AS rank
       FROM memories_fts
       JOIN memories m ON m.id = memories_fts.rowid
       WHERE memories_fts MATCH ? AND m.profile_key = ?
       ORDER BY rank ASC, m.updated_at DESC
       LIMIT ?`
    )
    .all(ftsQuery, params.profileKey, limit) as Record<string, unknown>[];

  return rows.map(mapRow);
}

export function deleteMemory(profileKey: string, id: number): boolean {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM memories WHERE id = ? AND profile_key = ?")
    .run(id, profileKey);
  return Number(res.changes || 0) > 0;
}

export function countMemories(profileKey: string): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM memories WHERE profile_key = ?")
    .get(profileKey) as { cnt?: number } | undefined;
  return Number(row?.cnt || 0);
}

/**
 * Migration douce depuis MEMOIRE_ALF.md vers SQLite FTS5 au premier accès.
 * Ne supprime ni ne modifie jamais le fichier Markdown d'origine.
 */
export function migrateMarkdownMemoryIfEmpty(
  profileKey: string,
  markdownContent: string
): number {
  if (countMemories(profileKey) > 0) return 0;
  const lines = String(markdownContent || "").replace(/\r\n/g, "\n").split("\n");
  let currentCat: StructuredMemoryCategory = "journal";
  let imported = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("## ")) {
      const lower = line.toLowerCase();
      if (lower.includes("directive") || lower.includes("habitude")) {
        currentCat = "directives";
      } else if (lower.includes("écosystème") || lower.includes("ecosysteme")) {
        currentCat = "ecosysteme";
      } else if (lower.includes("jalon")) {
        currentCat = "jalons";
      } else if (lower.includes("projet")) {
        currentCat = "projets";
      } else if (lower.includes("fait")) {
        currentCat = "faits";
      } else {
        currentCat = "journal";
      }
      continue;
    }
    if (!line.startsWith("- ")) continue;
    const text = line.slice(2).trim();
    if (!text) continue;
    const added = addStructuredMemory({
      profileKey,
      category: currentCat,
      content: text,
      tags: "import-md",
    });
    if (!added.duplicate) imported++;
  }
  return imported;
}

/**
 * Construit un bloc de mémoire compact et pertinent pour un prompt donné :
 * - Directives durables (toujours incluses, max 10)
 * - Souvenirs les plus pertinents via FTS5 (max 8)
 * - Dernières entrées récentes si absentes des résultats (max 5)
 */
export function buildContextualMemory(params: {
  profileKey: string;
  query: string;
  maxDirectives?: number;
  maxMatches?: number;
  maxRecent?: number;
}): string {
  purgeExpiredMemories();
  const maxDirectives = params.maxDirectives ?? 10;
  const maxMatches = params.maxMatches ?? 8;
  const maxRecent = params.maxRecent ?? 5;

  const directives = listMemories({
    profileKey: params.profileKey,
    category: "directives",
    limit: maxDirectives,
  });
  const matches = params.query.trim()
    ? searchMemories({
        profileKey: params.profileKey,
        query: params.query,
        limit: maxMatches,
      })
    : [];
  const recent = listMemories({
    profileKey: params.profileKey,
    limit: maxRecent,
  });

  const seenIds = new Set<number>();
  const lines: string[] = [];

  if (directives.length > 0) {
    lines.push("### Directives & préférences durables");
    for (const d of directives) {
      seenIds.add(d.id);
      lines.push(`- ${d.content}`);
    }
  }

  const relevant = matches.filter((m) => !seenIds.has(m.id));
  if (relevant.length > 0) {
    lines.push("", "### Souvenirs pertinents (recherche FTS5)");
    for (const m of relevant) {
      seenIds.add(m.id);
      const tagSuffix = m.tags ? ` [${m.tags}]` : "";
      lines.push(`- (${m.category}) ${m.content}${tagSuffix}`);
    }
  }

  const tail = recent.filter((r) => !seenIds.has(r.id));
  if (tail.length > 0) {
    lines.push("", "### Notes récentes");
    for (const r of tail) {
      seenIds.add(r.id);
      lines.push(`- (${r.category}) ${r.content}`);
    }
  }

  return lines.join("\n").trim();
}
