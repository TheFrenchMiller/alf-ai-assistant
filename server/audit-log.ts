import { mkdirSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { DatabaseSync } from "node:sqlite";

export type AuditSource = "hitl" | "scheduler" | "system";
export type AuditActionType =
  | "proposed"
  | "executed"
  | "rejected"
  | "error"
  | "routine";
export type AuditStatus = "ok" | "error" | "pending" | "rejected";

export interface AuditEvent {
  id: number;
  timestamp: number;
  source: AuditSource;
  actionType: AuditActionType;
  toolName: string;
  serverId: string;
  summary: string;
  status: AuditStatus;
  details: Record<string, unknown> | null;
}

const SENSITIVE_KEY_RE = /(api[_-]?key|token|secret|password|authorization|cookie)/i;

export function resolveAuditDbPath(): string {
  if (process.env.ALF_AUDIT_DB_PATH?.trim()) {
    return resolve(process.env.ALF_AUDIT_DB_PATH.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "audit.db"));
}

let dbInstance: DatabaseSync | null = null;
let lastDbPath: string | null = null;

function getDb(): DatabaseSync {
  const dbPath = resolveAuditDbPath();
  if (dbInstance && lastDbPath === dbPath) return dbInstance;

  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp INTEGER NOT NULL,
      source TEXT NOT NULL,
      action_type TEXT NOT NULL,
      tool_name TEXT NOT NULL DEFAULT '',
      server_id TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      status TEXT NOT NULL,
      details_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_audit_timestamp
      ON audit_events(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_source
      ON audit_events(source, timestamp DESC);
  `);

  dbInstance = db;
  lastDbPath = dbPath;
  return db;
}

function redactDetails(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > 400 ? `${value.slice(0, 400)}…` : value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactDetails(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? "[REDACTED]" : redactDetails(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function recordAuditEvent(params: {
  source: AuditSource;
  actionType: AuditActionType;
  toolName?: string;
  serverId?: string;
  summary: string;
  status: AuditStatus;
  details?: Record<string, unknown> | null;
}): AuditEvent | null {
  try {
    const db = getDb();
    const ts = Date.now();
    const detailsJson = params.details
      ? JSON.stringify(redactDetails(params.details))
      : null;

    const info = db
      .prepare(
        `INSERT INTO audit_events
         (timestamp, source, action_type, tool_name, server_id, summary, status, details_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ts,
        params.source,
        params.actionType,
        String(params.toolName || ""),
        String(params.serverId || ""),
        String(params.summary || "").slice(0, 500),
        params.status,
        detailsJson
      );

    return {
      id: Number(info.lastInsertRowid),
      timestamp: ts,
      source: params.source,
      actionType: params.actionType,
      toolName: String(params.toolName || ""),
      serverId: String(params.serverId || ""),
      summary: String(params.summary || "").slice(0, 500),
      status: params.status,
      details: detailsJson ? (JSON.parse(detailsJson) as Record<string, unknown>) : null,
    };
  } catch (err) {
    console.warn("[AuditLog] Impossible d'enregistrer l'événement :", err);
    return null;
  }
}

export function listAuditEvents(params?: {
  limit?: number;
  source?: AuditSource;
}): AuditEvent[] {
  const db = getDb();
  const limit = Math.max(1, Math.min(200, Math.floor(params?.limit || 50)));
  const rows = (
    params?.source
      ? db
          .prepare(
            `SELECT * FROM audit_events WHERE source = ? ORDER BY timestamp DESC, id DESC LIMIT ?`
          )
          .all(params.source, limit)
      : db
          .prepare(`SELECT * FROM audit_events ORDER BY timestamp DESC, id DESC LIMIT ?`)
          .all(limit)
  ) as Record<string, unknown>[];

  return rows.map((r) => {
    let details: Record<string, unknown> | null = null;
    if (typeof r.details_json === "string" && r.details_json) {
      try {
        details = JSON.parse(r.details_json) as Record<string, unknown>;
      } catch {
        details = null;
      }
    }
    return {
      id: Number(r.id),
      timestamp: Number(r.timestamp),
      source: String(r.source) as AuditSource,
      actionType: String(r.action_type) as AuditActionType,
      toolName: String(r.tool_name || ""),
      serverId: String(r.server_id || ""),
      summary: String(r.summary || ""),
      status: String(r.status) as AuditStatus,
      details,
    };
  });
}

export function clearAuditEvents(): number {
  const db = getDb();
  const res = db.prepare("DELETE FROM audit_events").run();
  return Number(res.changes || 0);
}
