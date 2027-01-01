import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { probeLocalLlmServer } from "./local-llm.js";

export interface ProspectionProfile {
  id: string;
  name: string;
  mainSector: string;
  geoZone: string;
  targetAudience: string;
  mainOffer: string;
  approachAngle: string;
  keywords: string;
  updatedAt: string;
}

export type ProspectionConfig = ProspectionProfile;

export interface ProspectionStore {
  activeProfileId: string;
  profiles: ProspectionProfile[];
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

function makeDefaultProfile(overrides: Partial<ProspectionProfile> = {}): ProspectionProfile {
  return {
    id: overrides.id || "default",
    name: overrides.name || "Profil principal",
    mainSector: overrides.mainSector || "",
    geoZone: overrides.geoZone || "",
    targetAudience: overrides.targetAudience || "",
    mainOffer: overrides.mainOffer || "",
    approachAngle:
      overrides.approachAngle || "Direct, concret, orienté valeur sans jargon commercial.",
    keywords: overrides.keywords || "",
    updatedAt: overrides.updatedAt || new Date().toISOString(),
  };
}

function saveStore(store: ProspectionStore): ProspectionStore {
  const p = getConfigPath();
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(store, null, 2) + "\n", "utf-8");
  return store;
}

export function readProspectionStore(): ProspectionStore {
  const p = getConfigPath();
  if (!existsSync(p)) {
    const def = makeDefaultProfile();
    return { activeProfileId: def.id, profiles: [def] };
  }
  try {
    const parsed = JSON.parse(readFileSync(p, "utf-8")) as Record<string, unknown>;
    if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
      const profiles = parsed.profiles.map((item, idx) =>
        makeDefaultProfile({
          ...(item as Partial<ProspectionProfile>),
          id: String((item as Partial<ProspectionProfile>).id || `profile-${idx + 1}`),
          name: String((item as Partial<ProspectionProfile>).name || `Profil ${idx + 1}`),
        })
      );
      const activeId =
        typeof parsed.activeProfileId === "string" &&
        profiles.some((x) => x.id === parsed.activeProfileId)
          ? parsed.activeProfileId
          : profiles[0].id;
      return { activeProfileId: activeId, profiles };
    }
    // Rétrocompatibilité : ancien format mono-profil
    const migrated = makeDefaultProfile(parsed as Partial<ProspectionProfile>);
    return { activeProfileId: migrated.id, profiles: [migrated] };
  } catch {
    const def = makeDefaultProfile();
    return { activeProfileId: def.id, profiles: [def] };
  }
}

export function readProspectionConfig(): ProspectionProfile {
  const store = readProspectionStore();
  return store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0];
}

export function upsertProspectionProfile(
  patch: Partial<ProspectionProfile>
): { config: ProspectionProfile; activeProfileId: string; profiles: ProspectionProfile[] } {
  const store = readProspectionStore();
  const id = String(patch.id || "").trim() || `prof-${randomUUID().slice(0, 8)}`;
  const idx = store.profiles.findIndex((p) => p.id === id);
  const existing = idx >= 0 ? store.profiles[idx] : makeDefaultProfile({ id, name: "Nouveau profil" });

  const nextProfile: ProspectionProfile = {
    ...existing,
    id,
    name: patch.name !== undefined && String(patch.name).trim()
      ? String(patch.name).trim()
      : existing.name,
    mainSector: patch.mainSector !== undefined ? String(patch.mainSector) : existing.mainSector,
    geoZone: patch.geoZone !== undefined ? String(patch.geoZone) : existing.geoZone,
    targetAudience:
      patch.targetAudience !== undefined ? String(patch.targetAudience) : existing.targetAudience,
    mainOffer: patch.mainOffer !== undefined ? String(patch.mainOffer) : existing.mainOffer,
    approachAngle:
      patch.approachAngle !== undefined ? String(patch.approachAngle) : existing.approachAngle,
    keywords: patch.keywords !== undefined ? String(patch.keywords) : existing.keywords,
    updatedAt: new Date().toISOString(),
  };

  const profiles = [...store.profiles];
  if (idx >= 0) {
    profiles[idx] = nextProfile;
  } else {
    profiles.push(nextProfile);
  }
  const saved = saveStore({ activeProfileId: nextProfile.id, profiles });
  return { config: nextProfile, activeProfileId: saved.activeProfileId, profiles: saved.profiles };
}

export function setActiveProspectionProfile(
  id: string
): { config: ProspectionProfile; activeProfileId: string; profiles: ProspectionProfile[] } {
  const store = readProspectionStore();
  const found = store.profiles.find((p) => p.id === id);
  if (!found) throw new Error(`Profil de prospection introuvable : ${id}`);
  const saved = saveStore({ activeProfileId: found.id, profiles: store.profiles });
  return { config: found, activeProfileId: saved.activeProfileId, profiles: saved.profiles };
}

export function deleteProspectionProfile(
  id: string
): { config: ProspectionProfile; activeProfileId: string; profiles: ProspectionProfile[] } {
  const store = readProspectionStore();
  if (store.profiles.length <= 1) {
    throw new Error("Impossible de supprimer le dernier profil de prospection.");
  }
  const profiles = store.profiles.filter((p) => p.id !== id);
  if (profiles.length === store.profiles.length) {
    throw new Error(`Profil introuvable : ${id}`);
  }
  const activeProfileId =
    store.activeProfileId === id ? profiles[0].id : store.activeProfileId;
  const saved = saveStore({ activeProfileId, profiles });
  const config = saved.profiles.find((p) => p.id === saved.activeProfileId) || saved.profiles[0];
  return { config, activeProfileId: saved.activeProfileId, profiles: saved.profiles };
}

export function writeProspectionConfig(patch: Partial<ProspectionProfile>): ProspectionProfile {
  return upsertProspectionProfile(patch).config;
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
  configInput?: Partial<ProspectionProfile>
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
    `Profil de prospection : ${cfg.name || "Profil principal"}`,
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
    "2. **Signaux d'opportunité à surveiller** (site, Instagram avec URL exacte, Facebook avec URL exacte, actualité)",
    "3. **Angles d'accroche recommandés** (3 idées concrètes adaptées aux canaux réels et à la disponibilité du téléphone)",
    "4. **Canaux, CTA & cadence conseillés** (arbitrer entre une visio de 30 minutes gratuite quand le profil est digital/éloigné ou sans téléphone, et un simple coup de téléphone informel dans la semaine quand le numéro est disponible et le contact direct adapté)",
    "5. **Erreurs à éviter dans ce secteur** (ex: mentionner un réseau sans vérifier l'URL ou proposer un appel si le téléphone est indisponible)",
  ].join("\n");

  try {
    if (found.provider === "ollama") {
      const r = await fetch(`${found.baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt, stream: false }),
        signal: AbortSignal.timeout(10000),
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
      signal: AbortSignal.timeout(10000),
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
