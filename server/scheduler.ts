import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { recordAuditEvent } from "./audit-log.js";

export interface ScheduledJobState {
  id: string;
  label: string;
  description: string;
  intervalMinutes: number;
  enabled: boolean;
  lastRunAt: number | null;
  lastStatus: "ok" | "error" | null;
  lastSummary: string | null;
}

interface SchedulerHandlers {
  [jobId: string]: () => Promise<string> | string;
}

interface PersistedJobPrefs {
  enabled?: boolean;
  lastRunAt?: number | null;
  lastStatus?: "ok" | "error" | null;
  lastSummary?: string | null;
}

const DEFAULT_JOBS: Array<
  Pick<ScheduledJobState, "id" | "label" | "description" | "intervalMinutes" | "enabled">
> = [
  {
    id: "mcp-health",
    label: "Santé des serveurs MCP",
    description: "Vérifie en lecture seule les serveurs MCP connectés et hors ligne.",
    intervalMinutes: 30,
    enabled: true,
  },
  {
    id: "memory-purge",
    label: "Purge mémoire expirée",
    description: "Supprime uniquement les faits temporaires dont le TTL est dépassé.",
    intervalMinutes: 360,
    enabled: true,
  },
];

export function resolveSchedulesPath(): string {
  if (process.env.ALF_SCHEDULES_PATH?.trim()) {
    return resolve(process.env.ALF_SCHEDULES_PATH.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "schedules.json"));
}

function readPrefs(): Record<string, PersistedJobPrefs> {
  const filePath = resolveSchedulesPath();
  if (!existsSync(filePath)) return {};
  try {
    return JSON.parse(readFileSync(filePath, "utf-8")) as Record<string, PersistedJobPrefs>;
  } catch {
    return {};
  }
}

function writePrefs(prefs: Record<string, PersistedJobPrefs>): void {
  const filePath = resolveSchedulesPath();
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(prefs, null, 2) + "\n", "utf-8");
  renameSync(tmpPath, filePath);
}

export class LocalScheduler {
  private jobs: Map<string, ScheduledJobState> = new Map();
  private handlers: SchedulerHandlers;
  private timer: NodeJS.Timeout | null = null;
  private running = new Set<string>();

  constructor(handlers: SchedulerHandlers) {
    this.handlers = handlers;
    const saved = readPrefs();
    for (const def of DEFAULT_JOBS) {
      const p = saved[def.id] || {};
      this.jobs.set(def.id, {
        ...def,
        enabled: typeof p.enabled === "boolean" ? p.enabled : def.enabled,
        lastRunAt: typeof p.lastRunAt === "number" ? p.lastRunAt : null,
        lastStatus: p.lastStatus === "ok" || p.lastStatus === "error" ? p.lastStatus : null,
        lastSummary: typeof p.lastSummary === "string" ? p.lastSummary : null,
      });
    }
  }

  private persist(): void {
    const out: Record<string, PersistedJobPrefs> = {};
    for (const [id, j] of this.jobs.entries()) {
      out[id] = {
        enabled: j.enabled,
        lastRunAt: j.lastRunAt,
        lastStatus: j.lastStatus,
        lastSummary: j.lastSummary,
      };
    }
    try {
      writePrefs(out);
    } catch (err) {
      console.warn("[Scheduler] Impossible de sauvegarder schedules.json :", err);
    }
  }

  listJobs(): ScheduledJobState[] {
    return Array.from(this.jobs.values());
  }

  toggleJob(id: string, enabled: boolean): ScheduledJobState | null {
    const job = this.jobs.get(id);
    if (!job) return null;
    job.enabled = enabled;
    this.persist();
    recordAuditEvent({
      source: "scheduler",
      actionType: "routine",
      toolName: id,
      summary: `Routine '${id}' ${enabled ? "activée" : "désactivée"}.`,
      status: "ok",
    });
    return { ...job };
  }

  async runJobNow(id: string): Promise<ScheduledJobState | null> {
    const job = this.jobs.get(id);
    const handler = this.handlers[id];
    if (!job || !handler) return null;
    if (this.running.has(id)) return { ...job };

    this.running.add(id);
    const now = Date.now();
    try {
      const summary = await handler();
      job.lastRunAt = now;
      job.lastStatus = "ok";
      job.lastSummary = String(summary || "OK").slice(0, 300);
      this.persist();
      recordAuditEvent({
        source: "scheduler",
        actionType: "routine",
        toolName: id,
        summary: job.lastSummary,
        status: "ok",
      });
    } catch (err) {
      job.lastRunAt = now;
      job.lastStatus = "error";
      job.lastSummary = err instanceof Error ? err.message : String(err);
      this.persist();
      recordAuditEvent({
        source: "scheduler",
        actionType: "error",
        toolName: id,
        summary: `Erreur routine '${id}' : ${job.lastSummary}`,
        status: "error",
      });
    } finally {
      this.running.delete(id);
    }
    return { ...job };
  }

  start(): void {
    if (this.timer) return;
    if (process.env.ALF_DISABLE_SCHEDULER === "true") return;

    this.timer = setInterval(() => {
      const now = Date.now();
      for (const job of this.jobs.values()) {
        if (!job.enabled || this.running.has(job.id)) continue;
        const intervalMs = Math.max(1, job.intervalMinutes) * 60_000;
        if (job.lastRunAt === null || now - job.lastRunAt >= intervalMs) {
          void this.runJobNow(job.id);
        }
      }
    }, 60_000);
    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
