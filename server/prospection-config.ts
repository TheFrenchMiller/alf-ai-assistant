import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { probeLocalLlmServer } from "./local-llm.js";

export interface ProspectionConfig {
  mainSector: string;
  geoZone: string;
  targetAudience: string;
  mainOffer: string;
  approachAngle: string;
  keywords: string;
  updatedAt: string;
}

export interface ProspectSocialLinks {
  instagramUrl?: string;
  facebookUrl?: string;
}

function getDataDir(): string {
  const appData = process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data"));
}

function getConfigPath(): string {
  return join(getDataDir(), "prospection-config.json");
}

function getLinksPath(): string {
  return join(getDataDir(), "prospect-links.json");
}

function defaultConfig(): ProspectionConfig {
  return {
    mainSector: "",
    geoZone: "",
    targetAudience: "",
    mainOffer: "",
    approachAngle: "Direct, concret, orienté valeur sans jargon commercial.",
    keywords: "",
    updatedAt: new Date().toISOString(),
  };
}

export function readProspectionConfig(): ProspectionConfig {
  const p = getConfigPath();
  if (!existsSync(p)) return defaultConfig();
  try {
    const parsed = JSON.parse(readFileSync(p, "utf-8")) as Partial<ProspectionConfig>;
    return { ...defaultConfig(), ...parsed };
  } catch {
    return defaultConfig();
  }
}

export function writeProspectionConfig(patch: Partial<ProspectionConfig>): ProspectionConfig {
  const next: ProspectionConfig = {
    ...readProspectionConfig(),
    ...(patch.mainSector !== undefined ? { mainSector: String(patch.mainSector) } : {}),
    ...(patch.geoZone !== undefined ? { geoZone: String(patch.geoZone) } : {}),
    ...(patch.targetAudience !== undefined ? { targetAudience: String(patch.targetAudience) } : {}),
    ...(patch.mainOffer !== undefined ? { mainOffer: String(patch.mainOffer) } : {}),
    ...(patch.approachAngle !== undefined ? { approachAngle: String(patch.approachAngle) } : {}),
    ...(patch.keywords !== undefined ? { keywords: String(patch.keywords) } : {}),
    updatedAt: new Date().toISOString(),
  };
  const p = getConfigPath();
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(next, null, 2) + "\n", "utf-8");
  return next;
}

export function normalizeSocialUrl(raw: string | undefined, platform: "instagram" | "facebook"): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  const clean = s.replace(/^@+/, "").trim();
  if (!clean) return "";
  return platform === "instagram"
    ? `https://www.instagram.com/${clean}`
    : `https://www.facebook.com/${clean}`;
}

export function readProspectLinks(): Record<string, ProspectSocialLinks> {
  const p = getLinksPath();
  if (!existsSync(p)) return {};
  try {
    const parsed = JSON.parse(readFileSync(p, "utf-8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function upsertProspectLinks(
  id: string | number,
  links: ProspectSocialLinks
): Record<string, ProspectSocialLinks> {
  const map = readProspectLinks();
  const key = String(id);
  map[key] = {
    instagramUrl: normalizeSocialUrl(links.instagramUrl, "instagram"),
    facebookUrl: normalizeSocialUrl(links.facebookUrl, "facebook"),
  };
  const p = getLinksPath();
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(map, null, 2) + "\n", "utf-8");
  return map;
}

export async function analyzeTargetsWithLocalLlm(
  configInput?: Partial<ProspectionConfig>
): Promise<{
  ok: boolean;
  provider?: string;
  model?: string;
  baseUrl?: string;
  analysis?: string;
  error?: string;
}> {
  const cfg = configInput ? { ...readProspectionConfig(), ...configInput } : readProspectionConfig();
  const sector = cfg.mainSector.trim() || "Non précisé";

  const candidates = [
    process.env.LOCAL_LLM_URL?.trim() || "",
    "http://127.0.0.1:11434",
    "http://127.0.0.1:11435",
    "http://127.0.0.1:1234",
  ].filter(Boolean);

  let found: Awaited<ReturnType<typeof probeLocalLlmServer>> | null = null;
  for (const base of candidates) {
    const res = await probeLocalLlmServer(base);
    if (res.reachable && res.models.length > 0) {
      found = res;
      break;
    }
  }

  if (!found) {
    return {
      ok: false,
      error:
        "Aucun LLM local détecté (Ollama :11434, tunnel Colab :11435 ou LM Studio :1234). Démarre un modèle local ou utilise l'analyse via le chat Alf.",
    };
  }

  const model = found.models[0];
  const prompt = [
    "Tu es un consultant senior en prospection B2B et stratégie d'acquisition.",
    "Analyse les paramètres suivants et donne des recommandations concrètes, structurées et directement actionnables en français (concises, bullet points) :",
    `- Secteur d'activité principal : ${sector}`,
    `- Zone géographique : ${cfg.geoZone || "France"}`,
    `- Cible idéale actuelle : ${cfg.targetAudience || "à définir"}`,
    `- Offre / proposition de valeur : ${cfg.mainOffer || "à préciser"}`,
    `- Angle / ton : ${cfg.approachAngle || "Direct et utile"}`,
    `- Mots-clés / signaux : ${cfg.keywords || "aucun"}`,
    "",
    "Structure attendue :",
    "1. **Top 3 segments de cibles prioritaires** (et pourquoi ils achètent)",
    "2. **Signaux d'opportunité à surveiller** (site, Instagram, Facebook, actualité)",
    "3. **Angles d'accroche recommandés** (3 idées concrètes)",
    "4. **Canaux & cadence conseillés**",
    "5. **Erreurs à éviter dans ce secteur**",
  ].join("\n");

  try {
    if (found.provider === "ollama") {
      const r = await fetch(`${found.baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt, stream: false }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as { response?: string };
      return { ok: true, provider: "ollama", model, baseUrl: found.baseUrl, analysis: (data.response || "").trim() };
    }

    const r = await fetch(`${found.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.4,
      }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content?.trim() || "";
    return { ok: true, provider: found.provider, model, baseUrl: found.baseUrl, analysis: text };
  } catch (err) {
    return {
      ok: false,
      error: `Échec de l'appel au LLM local (${found.baseUrl}, ${model}) : ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
