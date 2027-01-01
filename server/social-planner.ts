import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const SOCIAL_NETWORKS = ["Instagram", "Facebook", "LinkedIn", "TikTok"] as const;
export const SOCIAL_STATUSES = ["Idée", "Brouillon", "À valider", "Validé", "Publié"] as const;
export const SOCIAL_FORMATS = ["Post", "Carrousel", "Reel", "Script vidéo", "Story"] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type SocialStatus = (typeof SOCIAL_STATUSES)[number];

export interface SocialPostStats {
  views?: number;
  reach?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  followers?: number;
  clicks?: number;
}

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
  stats?: SocialPostStats;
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

function resolveClientsRoot(): string {
  const configured = process.env.ALF_SOCIAL_CLIENTS_ROOT?.trim();
  if (!configured) {
    throw new Error(
      "ALF_SOCIAL_CLIENTS_ROOT non défini : configure le dossier racine des clients sociaux dans .env."
    );
  }
  return resolve(configured);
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
    ...(input.stats ? { stats: input.stats } : {}),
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
  const header = [
    "id",
    "date",
    "time",
    "network",
    "format",
    "pillar",
    "status",
    "topic",
    "problematic",
    "hook",
    "body",
    "cta",
    "hashtags",
    "visualNotes",
    "mediaRef",
    "views",
    "reach",
    "likes",
    "comments",
    "shares",
    "saves",
    "followers",
  ];
  const sorted = [...plan.posts].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  return [
    header.join(";"),
    ...sorted.map((p) =>
      [
        p.id,
        p.date,
        p.time,
        p.network,
        p.format,
        p.pillar,
        p.status,
        p.topic,
        p.problematic,
        p.hook,
        p.body,
        p.cta,
        p.hashtags,
        p.visualNotes,
        p.mediaRef,
        p.stats?.views ?? "",
        p.stats?.reach ?? "",
        p.stats?.likes ?? "",
        p.stats?.comments ?? "",
        p.stats?.shares ?? "",
        p.stats?.saves ?? "",
        p.stats?.followers ?? "",
      ]
        .map(csvCell)
        .join(";")
    ),
  ].join("\r\n");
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

// --- Import CSV de publications passées (Meta Business Suite IG/FB, TikTok, LinkedIn ou export Alf) ---
function parseCsvRows(raw: string): string[][] {
  let clean = String(raw || "").replace(/^\uFEFF/, "");
  // Gère le préfixe Excel "sep=," ou "sep=;"
  let forcedDelimiter = "";
  const sepMatch = clean.match(/^sep=([,;\t])\r?\n/i);
  if (sepMatch) {
    forcedDelimiter = sepMatch[1];
    clean = clean.slice(sepMatch[0].length);
  }
  const sample = clean.split(/\r?\n/).slice(0, 6).join("\n");
  const delimiter =
    forcedDelimiter ||
    [
      { d: "\t", n: (sample.match(/\t/g) || []).length },
      { d: ";", n: (sample.match(/;/g) || []).length },
      { d: ",", n: (sample.match(/,/g) || []).length },
    ].sort((a, b) => b.n - a.n)[0].d ||
    ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i++;
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function normCol(s: string): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseDateAndTime(raw: string): { date: string; time: string } {
  const s = String(raw || "").trim();
  if (!s) return { date: new Date().toISOString().slice(0, 10), time: "10:00" };
  // ISO : 2025-11-28 ou 2025-11-28T10:04:00 ou 2025-11-28 10:04
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{2}))?/);
  if (iso) {
    return {
      date: `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`,
      time: iso[4] ? `${iso[4].padStart(2, "0")}:${iso[5]}` : "10:00",
    };
  }
  // Meta US : MM/DD/YYYY HH:MM ou FR : DD/MM/YYYY HH:MM
  const slash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const year = slash[3];
    // Si a > 12 => forcément DD/MM/YYYY ; sinon si b > 12 => forcément MM/DD/YYYY (format Meta) ; défaut Meta MM/DD/YYYY
    const isDayFirst = a > 12;
    const month = String(isDayFirst ? b : a).padStart(2, "0");
    const day = String(isDayFirst ? a : b).padStart(2, "0");
    return {
      date: `${year}-${month}-${day}`,
      time: slash[4] ? `${slash[4].padStart(2, "0")}:${slash[5]}` : "10:00",
    };
  }
  return { date: new Date().toISOString().slice(0, 10), time: "10:00" };
}

function inferNetwork(rawNet: string, rawType: string, permalink: string, fallback?: SocialNetwork): SocialNetwork {
  const combined = `${rawNet} ${rawType} ${permalink}`.toLowerCase();
  if (/instagram|insta|\big\b/.test(combined)) return "Instagram";
  if (/facebook|\bfb\b/.test(combined)) return "Facebook";
  if (/tiktok/.test(combined)) return "TikTok";
  if (/linkedin/.test(combined)) return "LinkedIn";
  return fallback || "Instagram";
}

function inferFormat(rawType: string): string {
  const s = normCol(rawType);
  if (/carrousel|carousel/.test(s)) return "Carrousel";
  if (/reel/.test(s)) return "Reel";
  if (/story|stories/.test(s)) return "Story";
  if (/video|script/.test(s)) return "Reel";
  return "Post";
}

export function importSocialPostsCsv(
  folderName: string,
  rawCsv: string,
  opts: { defaultNetwork?: SocialNetwork; defaultStatus?: SocialStatus } = {}
) {
  const rows = parseCsvRows(rawCsv);
  if (rows.length < 2) {
    throw new Error("Fichier CSV vide ou sans lignes de publications.");
  }

  // Détecte la ligne d'en-tête (les exports Meta peuvent avoir une ligne titre avant l'en-tête)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const norms = rows[i].map(normCol);
    if (
      norms.some((h) =>
        ["description", "hook", "body", "corps", "permalien", "permalink", "heure de publication", "date", "sujet", "topic", "titre", "title"].some(
          (k) => h === k || h.includes(k)
        )
      ) &&
      rows[i].length >= 3
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) {
    throw new Error(
      "En-tête CSV de publications non reconnu. Utilise un export Meta Business Suite (Instagram/Facebook), TikTok, LinkedIn ou un CSV Alf Planning Social."
    );
  }

  const headers = rows[headerIdx].map(normCol);
  const col = (...pats: string[]) => headers.findIndex((h) => pats.some((p) => h === p || h.includes(p)));

  const cId = col("identifiant de la publication", "post id", "id");
  const cDate = col("heure de publication", "publish time", "date de publication", "date");
  const cTime = col("heure", "time");
  const cNet = col("reseau", "network", "plateforme", "platform");
  const cType = col("type de publication", "post type", "format");
  const cPillar = col("pilier", "pillar", "categorie");
  const cStatus = col("statut", "status");
  const cTopic = col("sujet", "topic", "titre", "title");
  const cHook = col("hook", "accroche");
  const cBody = col("description", "body", "corps", "caption", "texte", "message", "contenu");
  const cCta = col("cta");
  const cTags = col("hashtags", "tags");
  const cNotes = col("visualnotes", "notes visuelles", "notes");
  const cLink = col("permalien", "permalink", "mediaref", "lien", "url");
  const cViews = col("vues", "views", "impressions");
  const cReach = col("couverture", "reach", "portee");
  const cLikes = col("mentions j aime", "j aime", "likes", "reactions");
  const cComments = col("commentaires", "comments");
  const cShares = col("partages", "shares");
  const cSaves = col("enregistrements", "saves");
  const cFollowers = col("followers en plus", "followers", "abonnes");
  const cClicks = col("clics", "clicks");

  function parseNum(idx: number, row: string[]): number | undefined {
    if (idx < 0) return undefined;
    const rawVal = String(row[idx] || "")
      .replace(/[\s\u00A0\u202F]/g, "")
      .replace(",", ".");
    if (!rawVal || !/^-?\d+(?:\.\d+)?$/.test(rawVal)) return undefined;
    const n = Number(rawVal);
    return Number.isFinite(n) ? n : undefined;
  }

  const { plan } = readSocialPlan(folderName);
  const posts = [...plan.posts];
  const indexByUrl = new Map<string, number>();
  const indexBySig = new Map<string, number>();
  posts.forEach((p, idx) => {
    if (p.mediaRef) indexByUrl.set(p.mediaRef.trim().toLowerCase(), idx);
    indexBySig.set(`${p.date}|${p.network}|${p.hook.slice(0, 60).toLowerCase()}`, idx);
  });

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const body = cBody >= 0 ? (r[cBody] || "").trim() : "";
    const rawHook = cHook >= 0 ? (r[cHook] || "").trim() : "";
    const topic = cTopic >= 0 ? (r[cTopic] || "").trim() : "";
    const link = cLink >= 0 ? (r[cLink] || "").trim() : "";
    const rawType = cType >= 0 ? (r[cType] || "").trim() : "";

    if (!body && !rawHook && !topic && !link) {
      skipped++;
      continue;
    }

    const rawDateStr = cDate >= 0 ? (r[cDate] || "").trim() : "";
    const dt = parseDateAndTime(rawDateStr);
    const timeVal =
      cTime >= 0 && cTime !== cDate && (r[cTime] || "").trim()
        ? (r[cTime] || "").trim()
        : dt.time;

    const network = inferNetwork(cNet >= 0 ? r[cNet] || "" : "", rawType, link, opts.defaultNetwork);
    const format = rawType ? inferFormat(rawType) : "Post";

    const firstLine = (rawHook || body.split(/\r?\n/).find((l) => l.trim().length > 0) || topic || `${format} ${network}`)
      .trim()
      .slice(0, 140);

    // Extraction des statistiques numériques structurées
    const statsObj: SocialPostStats = {};
    const vViews = parseNum(cViews, r);
    const vReach = parseNum(cReach, r);
    const vLikes = parseNum(cLikes, r);
    const vComments = parseNum(cComments, r);
    const vShares = parseNum(cShares, r);
    const vSaves = parseNum(cSaves, r);
    const vFollowers = parseNum(cFollowers, r);
    const vClicks = parseNum(cClicks, r);
    if (vViews !== undefined) statsObj.views = vViews;
    if (vReach !== undefined) statsObj.reach = vReach;
    if (vLikes !== undefined) statsObj.likes = vLikes;
    if (vComments !== undefined) statsObj.comments = vComments;
    if (vShares !== undefined) statsObj.shares = vShares;
    if (vSaves !== undefined) statsObj.saves = vSaves;
    if (vFollowers !== undefined) statsObj.followers = vFollowers;
    if (vClicks !== undefined) statsObj.clicks = vClicks;
    const hasStats = Object.keys(statsObj).length > 0;

    const urlKey = link ? link.toLowerCase() : "";
    const sigKey = `${dt.date}|${network}|${firstLine.slice(0, 60).toLowerCase()}`;
    const existingIdx =
      (urlKey && indexByUrl.has(urlKey) ? indexByUrl.get(urlKey) : undefined) ??
      (indexBySig.has(sigKey) ? indexBySig.get(sigKey) : undefined);

    if (existingIdx !== undefined) {
      // Si la publication existe déjà et qu'on a des stats fraîches dans le CSV, on les met à jour !
      if (hasStats) {
        posts[existingIdx] = {
          ...posts[existingIdx],
          stats: { ...(posts[existingIdx].stats || {}), ...statsObj },
          mediaRef: posts[existingIdx].mediaRef || link,
          updatedAt: now,
        };
        updated++;
      } else {
        skipped++;
      }
      continue;
    }

    // Extraction auto des hashtags si absent d'une colonne dédiée
    const rawTags = cTags >= 0 ? (r[cTags] || "").trim() : "";
    const extractedTags = rawTags || Array.from(new Set(body.match(/#[\p{L}\p{N}_]+/gu) || [])).join(" ");

    const rawNotes = cNotes >= 0 ? (r[cNotes] || "").trim() : "";
    const rawStatus = cStatus >= 0 ? (r[cStatus] || "").trim() : "";
    const status: SocialStatus = SOCIAL_STATUSES.includes(rawStatus as SocialStatus)
      ? (rawStatus as SocialStatus)
      : opts.defaultStatus || "Publié";

    const created: SocialPost = {
      id: (cId >= 0 && r[cId] ? String(r[cId]).trim().slice(-10) : "") || randomUUID().slice(0, 8),
      date: dt.date,
      time: timeVal,
      network,
      format,
      pillar: (cPillar >= 0 && r[cPillar]?.trim()) || "Archive / Publié",
      status,
      topic: topic || firstLine.slice(0, 70),
      problematic: "",
      hook: firstLine,
      body: body || rawHook || topic,
      cta: cCta >= 0 ? (r[cCta] || "").trim() : "",
      hashtags: extractedTags,
      visualNotes: rawNotes,
      mediaRef: link,
      ...(hasStats ? { stats: statsObj } : {}),
      updatedAt: now,
    };

    const newIdx = posts.length;
    posts.push(created);
    if (urlKey) indexByUrl.set(urlKey, newIdx);
    indexBySig.set(sigKey, newIdx);
    imported++;
  }

  return {
    ...writeSocialPlan(folderName, { ...plan, posts }),
    imported,
    updated,
    skipped,
    total: posts.length,
  };
}
