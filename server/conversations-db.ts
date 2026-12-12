import { mkdirSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { DatabaseSync } from "node:sqlite";

export interface StoredMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface StoredConversationSummary {
  id: string;
  title: string;
  dossier: string | null;
  mode: string;
  messageCount: number;
  updatedAt: number;
}

export function resolveConversationsDbPath(): string {
  if (process.env.ALF_CONVERSATIONS_DB_PATH?.trim()) {
    return resolve(process.env.ALF_CONVERSATIONS_DB_PATH.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "conversations.db"));
}

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dbPath = resolveConversationsDbPath();
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      dossier TEXT,
      mode TEXT NOT NULL DEFAULT 'general',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, timestamp);
  `);
  dbInstance = db;
  return db;
}

export function recordConversationTurn(params: {
  conversationId: string;
  userPrompt: string;
  assistantReply: string;
  mode?: string;
  dossier?: string | null;
}): void {
  try {
    const db = getDb();
    const now = Date.now();
    const title = String(params.userPrompt || "Nouvel échange")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);

    const existing = db
      .prepare("SELECT id FROM conversations WHERE id = ?")
      .get(params.conversationId) as { id: string } | undefined;

    if (!existing) {
      db.prepare(
        "INSERT INTO conversations (id, title, dossier, mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(
        params.conversationId,
        title || "Nouvel échange",
        params.dossier ?? null,
        params.mode || "general",
        now,
        now
      );
    } else {
      db.prepare(
        "UPDATE conversations SET updated_at = ?, mode = COALESCE(?, mode), dossier = COALESCE(?, dossier) WHERE id = ?"
      ).run(now, params.mode ?? null, params.dossier ?? null, params.conversationId);
    }

    const insertMsg = db.prepare(
      "INSERT INTO messages (conversation_id, role, content, timestamp) VALUES (?, ?, ?, ?)"
    );
    insertMsg.run(params.conversationId, "user", String(params.userPrompt || ""), now);
    insertMsg.run(
      params.conversationId,
      "assistant",
      String(params.assistantReply || ""),
      now + 1
    );
  } catch (err) {
    console.warn("[ConversationsDB] Sauvegarde ignorée :", err);
  }
}

export function listStoredConversations(limit = 50): StoredConversationSummary[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.id, c.title, c.dossier, c.mode, c.updated_at,
              COUNT(m.id) AS message_count
       FROM conversations c
       LEFT JOIN messages m ON m.conversation_id = c.id
       GROUP BY c.id
       ORDER BY c.updated_at DESC
       LIMIT ?`
    )
    .all(Math.max(1, Math.min(200, limit))) as Array<{
    id: string;
    title: string;
    dossier: string | null;
    mode: string;
    updated_at: number;
    message_count: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    dossier: r.dossier,
    mode: r.mode,
    messageCount: Number(r.message_count) || 0,
    updatedAt: Number(r.updated_at) || 0,
  }));
}

export function getStoredConversation(id: string): {
  id: string;
  title: string;
  dossier: string | null;
  mode: string;
  messages: StoredMessage[];
} | null {
  const db = getDb();
  const conv = db
    .prepare("SELECT id, title, dossier, mode FROM conversations WHERE id = ?")
    .get(id) as
    | { id: string; title: string; dossier: string | null; mode: string }
    | undefined;
  if (!conv) return null;

  const messages = db
    .prepare(
      "SELECT role, content, timestamp FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC, id ASC"
    )
    .all(id) as Array<{ role: "user" | "assistant"; content: string; timestamp: number }>;

  return {
    ...conv,
    messages,
  };
}

export function deleteStoredConversation(id: string): boolean {
  const db = getDb();
  db.prepare("DELETE FROM messages WHERE conversation_id = ?").run(id);
  const res = db.prepare("DELETE FROM conversations WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}
