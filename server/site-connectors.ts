import { existsSync, readdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import { isIP } from "node:net";

export type CmsType = "wordpress" | "wix" | "sanity" | "static-markdown";

export interface CmsFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
  required: boolean;
}

export interface CmsCatalogItem {
  type: CmsType;
  label: string;
  phase: string;
  fields: CmsFieldDef[];
  setup_guide_fr: string;
}

export const SUPPORTED_CMS_CATALOG: readonly CmsCatalogItem[] = [
  {
    type: "wordpress",
    label: "WordPress (REST API)",
    phase: "A",
    fields: [
      { key: "site_url", label: "URL du site", placeholder: "https://mon-site.fr", required: true },
      { key: "username", label: "Identifiant WordPress", placeholder: "admin", required: true },
      { key: "app_password", label: "Mot de passe d'application", secret: true, required: true },
    ],
    setup_guide_fr:
      "Dans WordPress : Utilisateurs → Profil → Mots de passe d'application → créez un mot de passe nommé 'Alf' et collez-le ici.",
  },
  {
    type: "wix",
    label: "Wix (Blog & CMS API)",
    phase: "C",
    fields: [
      { key: "site_id", label: "Wix Site ID", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", required: true },
      { key: "api_key", label: "Clé API Wix", secret: true, required: true },
      { key: "member_id", label: "Member ID auteur (optionnel)", placeholder: "Optionnel", required: false },
    ],
    setup_guide_fr:
      "Dans Wix Studio / Dashboard : Clés API → Générer une clé API avec droits Blog/CMS, et copiez l'ID du site depuis l'URL du tableau de bord.",
  },
  {
    type: "sanity",
    label: "Sanity Headless CMS (Next.js / Astro)",
    phase: "B",
    fields: [
      { key: "project_id", label: "Project ID Sanity", placeholder: "abc123xy", required: true },
      { key: "dataset", label: "Dataset", placeholder: "production", required: true },
      { key: "api_token", label: "Token API Sanity (Editor)", secret: true, required: true },
      { key: "doc_type", label: "Type de document (défaut : post)", placeholder: "post", required: false },
    ],
    setup_guide_fr:
      "Dans manage.sanity.io : Projet → API → Tokens → créez un token avec rôle Editor et renseignez votre Project ID et Dataset.",
  },
  {
    type: "static-markdown",
    label: "Site indépendant (Markdown / MDX / Git)",
    phase: "B",
    fields: [
      { key: "content_dir", label: "Dossier local des articles (.md / .mdx)", placeholder: "D:\\MonSite\\src\\content\\blog", required: true },
      { key: "extension", label: "Extension (.md ou .mdx)", placeholder: ".md", required: false },
    ],
    setup_guide_fr:
      "Sélectionnez le dossier de contenu local de votre site Next.js, Astro, Hugo ou Eleventy : Alf lit et crée des brouillons avec frontmatter YAML propre.",
  },
];

const SECRET_KEYS = new Set(["app_password", "api_key", "api_token", "password", "token", "secret"]);

export function assertSafePublicHttpUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl).trim());
  } catch {
    throw new Error(`URL de site invalide : "${rawUrl}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Protocole refusé (${parsed.protocol}) : seul http/https est autorisé.`);
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error(`Hôte local refusé : "${host}"`);
  }
  if (isIP(host) === 4) {
    const [a, b] = host.split(".").map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      throw new Error(`Adresse IP privée refusée : "${host}"`);
    }
  }
  return parsed.toString().replace(/\/$/, "");
}

function isSystemProtectedPath(targetPath: string): boolean {
  const norm = resolve(targetPath).replace(/\//g, "\\").toLowerCase();
  const winDir = (process.env.SystemRoot || "C:\\Windows").replace(/\//g, "\\").toLowerCase();
  return (
    norm === winDir ||
    norm.startsWith(`${winDir}\\`) ||
    norm.includes("\\program files\\") ||
    norm.includes("\\program files (x86)\\")
  );
}

export interface StoredSiteEntry {
  id: string;
  name: string;
  type: CmsType;
  url?: string;
  username?: string;
  app_password?: string;
  token?: string;
  config?: Record<string, string>;
  updatedAt?: string;
}

export function normalizeSiteConfig(entry: Partial<StoredSiteEntry>): Record<string, string> {
  const cfg: Record<string, string> = {};
  if (entry.config && typeof entry.config === "object") {
    for (const [k, v] of Object.entries(entry.config)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        cfg[k] = String(v).trim();
      }
    }
  }
  if (!cfg.site_url && entry.url) cfg.site_url = String(entry.url).trim();
  if (!cfg.username && entry.username) cfg.username = String(entry.username).trim();
  if (!cfg.app_password && (entry.app_password || entry.token)) {
    cfg.app_password = String(entry.app_password || entry.token).trim();
  }
  return cfg;
}

export function validateSiteEntry(type: string, cfg: Record<string, string>): CmsType {
  const normType = String(type || "wordpress").toLowerCase() as CmsType;
  switch (normType) {
    case "wordpress": {
      const url = cfg.site_url || "";
      if (!url) throw new Error("WordPress : l'URL du site est obligatoire.");
      cfg.site_url = assertSafePublicHttpUrl(url);
      return "wordpress";
    }
    case "wix": {
      if (!cfg.site_id || !cfg.api_key) {
        throw new Error("Wix : 'site_id' et 'api_key' sont obligatoires.");
      }
      return "wix";
    }
    case "sanity": {
      const projectId = cfg.project_id || "";
      const dataset = cfg.dataset || "production";
      if (!/^[a-z0-9-]+$/i.test(projectId) || !/^[a-z0-9_-]+$/i.test(dataset)) {
        throw new Error("Sanity : 'project_id' et 'dataset' valides sont obligatoires.");
      }
      if (!cfg.api_token) {
        throw new Error("Sanity : 'api_token' est obligatoire.");
      }
      cfg.dataset = dataset;
      return "sanity";
    }
    case "static-markdown": {
      const dir = cfg.content_dir || "";
      if (!dir) throw new Error("Site indépendant : le dossier local des articles est obligatoire.");
      const resolved = resolve(dir);
      if (isSystemProtectedPath(resolved)) {
        throw new Error(`Chemin système protégé refusé : "${resolved}".`);
      }
      cfg.content_dir = resolved;
      return "static-markdown";
    }
    default:
      throw new Error(`Type de site non supporté : "${type}".`);
  }
}

export function sanitizeSiteForUi(entry: StoredSiteEntry) {
  const cfg = normalizeSiteConfig(entry);
  const safeConfig: Record<string, string> = {};
  let hasSecret = false;
  for (const [k, v] of Object.entries(cfg)) {
    if (SECRET_KEYS.has(k) && v) {
      safeConfig[k] = "••••••••";
      hasSecret = true;
    } else {
      safeConfig[k] = v;
    }
  }
  const displayUrl =
    cfg.site_url ||
    (entry.type === "wix" && cfg.site_id ? `wix:${cfg.site_id}` : "") ||
    (entry.type === "sanity" && cfg.project_id ? `sanity:${cfg.project_id}/${cfg.dataset || "production"}` : "") ||
    cfg.content_dir ||
    entry.url ||
    "";

  return {
    id: entry.id,
    name: entry.name,
    type: (entry.type || "wordpress") as CmsType,
    url: displayUrl,
    username: cfg.username || "",
    config: safeConfig,
    has_token: hasSecret,
  };
}

export async function testSiteConnection(entry: StoredSiteEntry) {
  const type = (entry.type || "wordpress") as CmsType;
  const cfg = normalizeSiteConfig(entry);

  if (type === "wordpress") {
    const base = assertSafePublicHttpUrl(cfg.site_url || "");
    const hasAuth = Boolean(cfg.username && cfg.app_password);
    const endpoint = hasAuth ? `${base}/wp-json/wp/v2/users/me` : `${base}/wp-json`;
    const headers: Record<string, string> = {};
    if (hasAuth) {
      headers.Authorization = `Basic ${Buffer.from(`${cfg.username}:${cfg.app_password}`).toString("base64")}`;
    }
    const response = await fetch(endpoint, { headers, signal: AbortSignal.timeout(5000) });
    return {
      ok: response.ok,
      status: response.status,
      authenticated: hasAuth && response.ok,
      message: response.ok
        ? hasAuth
          ? "Connexion WordPress authentifiée réussie."
          : "API REST WordPress accessible (ajoutez un mot de passe d'application pour créer des brouillons)."
        : `Réponse HTTP ${response.status} sur ${endpoint}`,
    };
  }

  if (type === "wix") {
    if (!cfg.site_id || !cfg.api_key) {
      return { ok: false, message: "Wix : Site ID et Clé API requis." };
    }
    const response = await fetch("https://www.wixapis.com/blog/v3/posts?paging.limit=1", {
      headers: {
        Authorization: cfg.api_key,
        "wix-site-id": cfg.site_id,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    const data = (await response.json().catch(() => ({}))) as { posts?: unknown[]; message?: string };
    return {
      ok: response.ok,
      status: response.status,
      authenticated: response.ok,
      message: response.ok
        ? `Connexion Wix réussie (${Array.isArray(data.posts) ? data.posts.length : 0} article(s) détecté(s)).`
        : data.message || `Erreur Wix API HTTP ${response.status}`,
    };
  }

  if (type === "sanity") {
    const projectId = (cfg.project_id || "").trim();
    const dataset = (cfg.dataset || "production").trim();
    const docType = (cfg.doc_type || "post").trim();
    if (!projectId || !cfg.api_token) {
      return { ok: false, message: "Sanity : Project ID et Token API requis." };
    }
    if (!/^[a-z0-9-]+$/i.test(projectId)) {
      return { ok: false, message: "Sanity : Project ID invalide (caractères autorisés : a-z, 0-9, -)." };
    }
    if (!/^[a-z0-9_-]+$/i.test(dataset)) {
      return { ok: false, message: "Sanity : Dataset invalide (caractères autorisés : a-z, 0-9, _, -)." };
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(docType)) {
      return { ok: false, message: "Sanity : Type de document invalide (caractères autorisés : a-z, A-Z, 0-9, _, -)." };
    }
    const groq = encodeURIComponent(`count(*[_type == "${docType}"])`);
    const endpoint = `https://${projectId}.api.sanity.io/v2024-06-01/data/query/${dataset}?query=${groq}`;
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${cfg.api_token}` },
      signal: AbortSignal.timeout(8000),
    });
    const data = (await response.json().catch(() => ({}))) as { result?: number; error?: { description?: string } };
    return {
      ok: response.ok,
      status: response.status,
      authenticated: response.ok,
      message: response.ok
        ? `Connexion Sanity réussie (${Number(data.result || 0)} document(s) '${docType}' dans '${dataset}').`
        : data.error?.description || `Erreur Sanity HTTP ${response.status}`,
    };
  }

  if (type === "static-markdown") {
    const dir = resolve(cfg.content_dir || "");
    if (isSystemProtectedPath(dir)) {
      return { ok: false, message: `Chemin système protégé refusé : "${dir}".` };
    }
    if (!existsSync(dir)) {
      return { ok: false, message: `Dossier introuvable : "${dir}".` };
    }
    const files = readdirSync(dir).filter((f) => [".md", ".mdx"].includes(extname(f).toLowerCase()));
    return {
      ok: true,
      authenticated: true,
      message: `Dossier local accessible (${files.length} fichier(s) .md/.mdx détecté(s)).`,
    };
  }

  return { ok: false, message: `Type de site non supporté : "${type}".` };
}
