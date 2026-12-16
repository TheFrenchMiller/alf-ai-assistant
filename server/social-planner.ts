import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const SOCIAL_NETWORKS = ["Instagram", "Facebook", "LinkedIn", "TikTok"] as const;
export const SOCIAL_STATUSES = ["Idée", "Brouillon", "À valider", "Validé", "Publié"] as const;
export const SOCIAL_FORMATS = ["Post", "Carrousel", "Reel", "Script vidéo", "Story"] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type SocialStatus = (typeof SOCIAL_STATUSES)[number];

export interface SocialPost {
  id: string;
  date: string;
  time: string;
  network: SocialNetwork;
  format: string;
  pillar: string;
  status: SocialStatus;
  topic: string;
  problematic: string;
  hook: string;
  body: string;
  cta: string;
  hashtags: string;
  visualNotes: string;
  mediaRef: string;
  updatedAt: string;
}

export interface SocialClientProfile {
  secteur: string;
  cible: string;
  ton: string;
  piliers: string[];
  problematiques: string[];
  cta: string;
  interdits: string[];
}

export interface SocialPlan {
  version: number;
  client: { slug: string; name: string; folder: string };
  profile: SocialClientProfile;
  posts: SocialPost[];
  updatedAt: string;
}

const DEFAULT_CLIENTS_ROOT =
  "D:\\Mon Drive\\TFM\\THE FRENCH MILLER - WORKSPACE\\01_TFM\\01_CLIENTS EN COURS";

function resolveClientsRoot(): string {
  return resolve(process.env.ALF_SOCIAL_CLIENTS_ROOT?.trim() || DEFAULT_CLIENTS_ROOT);
}

function slugify(input: string): string {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function assertInsideRoot(targetPath: string, rootDir: string): string {
  const root = resolve(rootDir);
  const target = resolve(targetPath);
  const sep = process.platform === "win32" ? "\\" : "/";
  const rootLower = root.toLowerCase();
  const targetLower = target.toLowerCase();
  const prefix = rootLower.endsWith(sep) ? rootLower : `${rootLower}${sep}`;
  if (targetLower !== rootLower && !targetLower.startsWith(prefix)) {
    throw new Error(`Accès refusé (path traversal) : "${target}"`);
  }
  return target;
}

function resolveClientPaths(folderName: string) {
  const cleanName = String(folderName || "").trim();
  if (!cleanName || cleanName.includes("..") || /[\\/]/.test(cleanName)) {
    throw new Error("Nom de dossier client invalide.");
  }
  const root = resolveClientsRoot();
  const folder = assertInsideRoot(join(root, cleanName), root);
  const plannerDir = assertInsideRoot(join(folder, "SOCIAL_PLANNER"), root);
  const planPath = assertInsideRoot(join(plannerDir, "plan.json"), root);
  return { root, folder, plannerDir, planPath, slug: slugify(cleanName), name: cleanName };
}

function defaultPlan(info: { slug: string; name: string; folder: string }): SocialPlan {
  return {
    version: 1,
    client: { slug: info.slug, name: info.name, folder: info.folder },
    profile: {
      secteur: "",
      cible: "",
      ton: "Professionnel, direct et humain",
      piliers: ["Éducation", "Preuve sociale", "Coulisses", "Offre / Conversion"],
      problematiques: [],
      cta: "Contacte-nous en message privé pour en discuter.",
      interdits: [],
    },
    posts: [],
    updatedAt: new Date().toISOString(),
  };
}

export function readSocialPlan(folderName: string): { plan: SocialPlan; planPath: string } {
  const info = resolveClientPaths(folderName);
  const base = defaultPlan(info);
  if (!existsSync(info.planPath)) {
    return { plan: base, planPath: info.planPath };
  }
  const parsed = JSON.parse(readFileSync(info.planPath, "utf-8")) as Partial<SocialPlan>;
  return {
    plan: {
      ...base,
      ...parsed,
      client: base.client,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
    },
    planPath: info.planPath,
  };
}

export function writeSocialPlan(folderName: string, plan: SocialPlan) {
  const info = resolveClientPaths(folderName);
  mkdirSync(info.plannerDir, { recursive: true });
  const next: SocialPlan = {
    ...plan,
    client: { slug: info.slug, name: info.name, folder: info.folder },
    updatedAt: new Date().toISOString(),
  };
  writeFileSync(info.planPath, JSON.stringify(next, null, 2), "utf-8");
  return { plan: next, planPath: info.planPath };
}

export function upsertSocialPost(folderName: string, input: Partial<SocialPost>) {
  const { plan } = readSocialPlan(folderName);
  const now = new Date().toISOString();
  const posts = [...plan.posts];
  const id = input.id ? String(input.id).trim() : "";
  const idx = id ? posts.findIndex((p) => p.id === id) : -1;

  if (idx >= 0) {
    const updated: SocialPost = { ...posts[idx], ...input, id: posts[idx].id, updatedAt: now };
    posts[idx] = updated;
    return { post: updated, ...writeSocialPlan(folderName, { ...plan, posts }) };
  }

  const created: SocialPost = {
    id: id || randomUUID().slice(0, 8),
    date: input.date || new Date().toISOString().slice(0, 10),
    time: input.time || "10:00",
    network: SOCIAL_NETWORKS.includes(input.network as SocialNetwork)
      ? (input.network as SocialNetwork)
      : "Instagram",
    format: input.format || "Post",
    pillar: input.pillar || "Éducation",
    status: SOCIAL_STATUSES.includes(input.status as SocialStatus)
      ? (input.status as SocialStatus)
      : "Brouillon",
    topic: input.topic || "",
    problematic: input.problematic || "",
    hook: input.hook || "",
    body: input.body || "",
    cta: input.cta || plan.profile.cta || "",
    hashtags: input.hashtags || "",
    visualNotes: input.visualNotes || "",
    mediaRef: input.mediaRef || "",
    updatedAt: now,
  };
  posts.push(created);
  return { post: created, ...writeSocialPlan(folderName, { ...plan, posts }) };
}

export function deleteSocialPost(folderName: string, postId: string) {
  const { plan } = readSocialPlan(folderName);
  const posts = plan.posts.filter((p) => p.id !== postId);
  return writeSocialPlan(folderName, { ...plan, posts });
}

function addDaysIso(baseDateStr: string, offsetDays: number): string {
  const d = baseDateStr ? new Date(`${baseDateStr}T09:00:00Z`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + offsetDays);
    return now.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function generateSocialPlanBatch(
  folderName: string,
  opts: { topics?: string[]; startDate?: string; cadenceDays?: number; replaceExisting?: boolean }
) {
  const { plan } = readSocialPlan(folderName);
  const topics =
    Array.isArray(opts.topics) && opts.topics.length > 0
      ? opts.topics.map((t) => String(t).trim()).filter(Boolean)
      : plan.profile.problematiques.length > 0
        ? plan.profile.problematiques
        : ["Présentation de l'expertise", "Erreurs fréquentes clients", "Étude de cas concrète"];

  const start = opts.startDate || new Date().toISOString().slice(0, 10);
  const cadence = Math.max(1, Number(opts.cadenceDays) || 2);
  const target = plan.profile.cible || "ton audience";
  const tone = plan.profile.ton || "direct et humain";
  const cta = plan.profile.cta || "Contacte-nous en message privé.";
  const tagBase = slugify(plan.client.name).replace(/-/g, "");
  const created: SocialPost[] = [];
  let slot = 0;

  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    const problematic =
      plan.profile.problematiques[i % Math.max(plan.profile.problematiques.length, 1)] || topic;
    const pillar = plan.profile.piliers[i % Math.max(plan.profile.piliers.length, 1)] || "Éducation";
    const topicTag = slugify(topic).replace(/-/g, "").slice(0, 20) || "strategie";

    const defs: Record<SocialNetwork, { format: string; time: string; hook: string; body: string; visualNotes: string; hashtags: string }> = {
      Instagram: {
        format: "Carrousel",
        time: "18:00",
        hook: `${topic} : l'erreur fréquente autour de ${problematic}`,
        body: `Slide 1 : ${topic}\nSlide 2 : ${problematic}\nSlide 3 : Ce qui bloque ${target}\nSlide 4 : Notre approche en 3 étapes\nSlide 5 : ${cta}`,
        visualNotes: "Carrousel 5 slides 1080×1350, lisible sur mobile.",
        hashtags: `#${tagBase} #${topicTag} #instagrammarketing`,
      },
      Facebook: {
        format: "Post",
        time: "12:00",
        hook: `Vous aussi vous rencontrez ce frein : ${problematic} ?`,
        body: `Pour ${target}, ${topic} est un vrai levier.\n\n1. Identifier la cause\n2. Prioriser une action simple\n3. Mesurer le retour\n\n${cta}`,
        visualNotes: "Visuel carré 1080×1080 ou photo réelle.",
        hashtags: `#${tagBase} #${topicTag}`,
      },
      LinkedIn: {
        format: "Post",
        time: "08:30",
        hook: `Pourquoi ${problematic} coûte cher (et comment aborder ${topic}).`,
        body: `Chez ${plan.client.name}, on accompagne ${target} sur ce sujet (${tone}).\n\n• Clarifier la priorité\n• Structurer un plan simple\n• Ajuster selon les retours terrain\n\n${cta}`,
        visualNotes: "Post structuré + document PDF ou portrait pro.",
        hashtags: `#${topicTag} #strategie #${tagBase}`,
      },
      TikTok: {
        format: "Script vidéo",
        time: "19:00",
        hook: `[0-3s] Si tu gères ${problematic}, regarde ça.`,
        body: `[0-3s] "${topic} : ce qu'on oublie souvent."\n[3-15s] Le blocage de ${target}.\n[15-30s] La solution simple.\n[30-35s] "${cta}"`,
        visualNotes: "Vertical 9:16, 30-40s, sous-titres courts (.srt via colab-offload).",
        hashtags: `#${tagBase} #${topicTag} #tiktokfr`,
      },
    };

    for (const network of SOCIAL_NETWORKS) {
      const tpl = defs[network];
      created.push({
        id: randomUUID().slice(0, 8),
        date: addDaysIso(start, slot * cadence),
        time: tpl.time,
        network,
        format: tpl.format,
        pillar,
        status: "Brouillon",
        topic,
        problematic,
        hook: tpl.hook,
        body: tpl.body,
        cta,
        hashtags: tpl.hashtags,
        visualNotes: tpl.visualNotes,
        mediaRef: "",
        updatedAt: new Date().toISOString(),
      });
      slot += 1;
    }
  }

  const posts = opts.replaceExisting ? created : [...plan.posts, ...created];
  return { ...writeSocialPlan(folderName, { ...plan, posts }), createdCount: created.length };
}

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportSocialCsv(plan: SocialPlan): string {
  const header = ["id", "date", "time", "network", "format", "pillar", "status", "topic", "problematic", "hook", "body", "cta", "hashtags", "visualNotes", "mediaRef"];
  const sorted = [...plan.posts].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  return [header.join(";"), ...sorted.map((p) => header.map((k) => csvCell(p[k as keyof SocialPost])).join(";"))].join("\r\n");
}

export function exportSocialMarkdown(plan: SocialPlan): string {
  const sorted = [...plan.posts].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const lines = [`# Planning Social Media — ${plan.client.name}`, "", `- **Publications** : ${sorted.length}`, ""];
  for (const p of sorted) {
    lines.push(
      `## ${p.date} ${p.time} — ${p.network} (${p.format}) · [${p.status}]`,
      `- **Hook** : ${p.hook || "—"}`,
      "",
      p.body || "",
      "",
      `- **CTA** : ${p.cta || "—"} | **Hashtags** : ${p.hashtags || "—"}`,
      ""
    );
  }
  return lines.join("\n");
}
