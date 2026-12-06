/**
 * Alf 2.1.1 — Moniteur de Ressources, Latence API & Benchmark Vocal
 * Exécution : npm run bench:resources
 *
 * Lance un backend isolé sur le port 3097 (sans perturber votre Alf actif),
 * mesure RAM (RSS / Working Set), latences p50/p95, télémétrie GPU/VRAM
 * et comparaison Pocket TTS 1 phrase courte vs paragraphe complet.
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PORT = 3097;
const BASE_URL = `http://localhost:${PORT}`;
const ROOT = process.cwd();
const SIDECAR = path.join(ROOT, "src-tauri", "binaries", "alf-backend-x86_64-pc-windows-msvc.exe");
const useSidecar = fs.existsSync(SIDECAR);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(1));
}

function getProcessRamMb(pid) {
  try {
    if (process.platform === "win32") {
      const out = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          `(Get-Process -Id ${pid} -ErrorAction SilentlyContinue).WorkingSet64`,
        ],
        { encoding: "utf-8", windowsHide: true }
      ).trim();
      const bytes = Number(out);
      return Number.isFinite(bytes) && bytes > 0 ? Number((bytes / 1024 ** 2).toFixed(1)) : null;
    }
  } catch {
    // ignore
  }
  return null;
}

async function benchEndpoint(label, fn, iterations = 15) {
  const times = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    const ok = await fn();
    const dt = performance.now() - t0;
    if (!ok) throw new Error(`Échec sur ${label} (itération ${i + 1})`);
    times.push(dt);
  }
  times.sort((a, b) => a - b);
  return {
    label,
    iterations,
    min_ms: Number(times[0].toFixed(1)),
    p50_ms: percentile(times, 50),
    p95_ms: percentile(times, 95),
    max_ms: Number(times[times.length - 1].toFixed(1)),
  };
}

console.log(`\n⚡ Alf 2.1.1 — Benchmark Ressources & Latence (${useSidecar ? "Sidecar Compilé .exe" : "tsx server"})`);

const child = useSidecar
  ? spawn(SIDECAR, [], {
      cwd: ROOT,
      env: {
        ...process.env,
        ALF_PORT: String(PORT),
        ALF_ENV_PATH: "Z:\\nonexistent\\.env",
        ALF_MCP_CONFIG_PATH: "Z:\\nonexistent\\mcp.config.json",
        ALF_DISABLE_STARTUP_RADAR: "true",
        GEMINI_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    })
  : spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server/index.ts"], {
      cwd: ROOT,
      env: {
        ...process.env,
        ALF_PORT: String(PORT),
        ALF_ENV_PATH: "Z:\\nonexistent\\.env",
        ALF_MCP_CONFIG_PATH: "Z:\\nonexistent\\mcp.config.json",
        ALF_DISABLE_STARTUP_RADAR: "true",
        GEMINI_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

const tBoot0 = performance.now();
let bootMs = 0;

try {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE_URL}/status`);
      if (r.ok) {
        bootMs = Number((performance.now() - tBoot0).toFixed(0));
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!bootMs) throw new Error("Le backend de test n'a pas démarré dans les temps.");

  const ramIdleMb = getProcessRamMb(child.pid);
  const hardware = await (await fetch(`${BASE_URL}/system/hardware`)).json();

  const metrics = [];
  metrics.push(
    await benchEndpoint("GET /status", async () => (await fetch(`${BASE_URL}/status`)).ok)
  );
  metrics.push(
    await benchEndpoint("GET /system/hardware (cached)", async () => (await fetch(`${BASE_URL}/system/hardware`)).ok)
  );
  metrics.push(
    await benchEndpoint("GET /reporting/clients (Demo Hub)", async () => (await fetch(`${BASE_URL}/reporting/clients`)).ok)
  );
  metrics.push(
    await benchEndpoint("GET /crm/overview (Demo CRM)", async () => (await fetch(`${BASE_URL}/crm/overview`)).ok)
  );
  metrics.push(
    await benchEndpoint("POST /chat (Demo Reporting)", async () => {
      const r = await fetch(`${BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Reporting Studio Nova", mode: "reporting" }),
      });
      return r.ok;
    })
  );

  const ramAfterLoadMb = getProcessRamMb(child.pid);

  // Benchmark Pocket TTS optionnel si actif sur :8000
  let ttsBench = null;
  try {
    const ping = await fetch("http://127.0.0.1:8000", { signal: AbortSignal.timeout(400) });
    if (ping.status < 500) {
      const tShort0 = performance.now();
      const f1 = new FormData();
      f1.append("text", "Bonjour Erwan, le bilan mensuel est prêt.");
      const r1 = await fetch("http://127.0.0.1:8000/tts", { method: "POST", body: f1 });
      const b1 = await r1.arrayBuffer();
      const shortMs = Number((performance.now() - tShort0).toFixed(0));

      const tLong0 = performance.now();
      const f2 = new FormData();
      f2.append(
        "text",
        "Bonjour Erwan, le bilan mensuel est prêt. J'ai analysé les 12 fichiers CSV, généré le dashboard graphique HTML, mis à jour le Google Sheet cumulatif et créé le Google Doc de synthèse avec deux graphiques intégrés."
      );
      const r2 = await fetch("http://127.0.0.1:8000/tts", { method: "POST", body: f2 });
      const b2 = await r2.arrayBuffer();
      const longMs = Number((performance.now() - tLong0).toFixed(0));

      ttsBench = {
        pipelined_first_chunk_ms: shortMs,
        full_paragraph_blocking_ms: longMs,
        speedup_factor: Number((longMs / Math.max(shortMs, 1)).toFixed(2)),
        short_wav_kb: Math.round(b1.byteLength / 1024),
        long_wav_kb: Math.round(b2.byteLength / 1024),
      };
    }
  } catch {
    ttsBench = { status: "Pocket TTS hors-ligne sur :8000 (non mesuré)" };
  }

  const report = {
    generated_at: new Date().toISOString(),
    runtime: useSidecar ? "compiled-sidecar-exe" : "tsx-node",
    cold_boot_ms: bootMs,
    ram_idle_mb: ramIdleMb,
    ram_after_load_mb: ramAfterLoadMb,
    hardware,
    api_latencies: metrics,
    voice_tts: ttsBench,
  };

  console.log("\n=== RÉSULTATS BENCHMARK ===");
  console.log(`Cold boot backend : ${bootMs} ms`);
  console.log(`RAM Backend       : ${ramIdleMb ?? "?"} Mo (idle) -> ${ramAfterLoadMb ?? "?"} Mo (après 75 requêtes)`);
  console.log(`Hardware détecté  : ${hardware.gpuName} (${hardware.vramGb ?? "?"} Go VRAM) · ${hardware.ramTotalGb} Go RAM · Tier=${hardware.tier}`);
  console.table(metrics);
  if (ttsBench) console.log("Voice TTS Bench   :", ttsBench);

  const md = [
    `# ⚡ Alf 2.1.1 — Benchmark Ressources, Latence & Qualité`,
    ``,
    `> Généré automatiquement le \`${report.generated_at}\` via \`npm run bench:resources\`.`,
    ``,
    `## 🖥️ Environnement Matériel Mesuré`,
    `- **CPU** : ${hardware.cpuModel} (${hardware.cpuCores} threads)`,
    `- **GPU** : ${hardware.gpuName} (${hardware.vramGb ?? "n/d"} Go VRAM)`,
    `- **RAM Système** : ${hardware.ramTotalGb} Go (libre : ${hardware.ramFreeGb} Go)`,
    `- **Tier Local AI** : \`${hardware.tier}\` — ${hardware.recommendation}`,
    ``,
    `## 📊 Empreinte Mémoire & Démarrage Backend (${report.runtime})`,
    `- **Temps de démarrage à froid (Cold Boot)** : **${bootMs} ms**`,
    `- **RAM Backend au repos** : **${ramIdleMb ?? "n/d"} Mo**`,
    `- **RAM Backend après charge (75 requêtes)** : **${ramAfterLoadMb ?? "n/d"} Mo**`,
    ``,
    `## ⚡ Latences API (15 itérations / route)`,
    `| Route | Min (ms) | p50 (ms) | p95 (ms) | Max (ms) |`,
    `| :--- | :---: | :---: | :---: | :---: |`,
    ...metrics.map(
      (m) => `| \`${m.label}\` | ${m.min_ms} | **${m.p50_ms}** | ${m.p95_ms} | ${m.max_ms} |`
    ),
    ``,
    ...(ttsBench?.pipelined_first_chunk_ms
      ? [
          `## 🎙️ Latence Synthèse Vocale Locale (Pocket TTS sur CPU)`,
          `- **Ancien mode (paragraphe bloquant complet)** : **${ttsBench.full_paragraph_blocking_ms} ms** (${ttsBench.long_wav_kb} Ko WAV)`,
          `- **Nouveau pipeline par phrases (v2.1.1)** : **${ttsBench.pipelined_first_chunk_ms} ms** avant le premier mot (${ttsBench.short_wav_kb} Ko WAV)`,
          `- **Gain de réactivité (Time-To-First-Word)** : **${ttsBench.speedup_factor}× plus rapide**`,
        ]
      : []),
  ].join("\n");

  const outMd = path.join(ROOT, "BENCHMARK_REPORT.md");
  fs.writeFileSync(outMd, md, "utf-8");
  console.log(`\n✅ Rapport sauvegardé : ${outMd}`);
} finally {
  child.kill();
}
