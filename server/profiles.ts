import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";

export type UserRole = "admin" | "manager" | "member";

export type AlfModuleId = "reporting" | "crm" | "press" | "colab" | "billing" | "settings";

export const ALF_MODULES: Array<{ id: AlfModuleId; label: string; description: string; adminOnly?: boolean }> = [
  { id: "reporting", label: "Client & Communication", description: "Hub clients, reporting analytics & Planning Social" },
  { id: "crm", label: "Pilotage Prospection", description: "Pipeline prospection, dossiers & veille radar" },
  { id: "press", label: "Relations Presse", description: "Campagnes RP, fichier presse, EPK, Bilan RP & Emailing" },
  { id: "colab", label: "Offload GPU Colab", description: "Pilotage notebook & GPU distant Google Colab" },
  { id: "billing", label: "Facturation & Finances", description: "Édition de factures, profil légal & tarifs", adminOnly: true },
  { id: "settings", label: "Paramètres & Clés API", description: "Configuration IA, clés API & intégrations", adminOnly: true },
];

export const ROLE_LABELS_FR: Record<UserRole, string> = {
  admin: "Dirigeant / Administrateur",
  manager: "Responsable / Manager",
  member: "Collaborateur / Employé",
};

export const ADMIN_SENSITIVE_TOOLS = new Set<string>([
  "agence_lister_factures",
  "agence_resoudre_chemin_facture",
  "agence_export_facture_pdf",
  "agence_sync_facture_sheet",
  "agence_consolider_portefeuille",
  "envoyer_email",
  "ecrire_fichier",
]);

export interface RoleCapabilities {
  manage_profiles: boolean;
  manage_license: boolean;
  manage_api_keys: boolean;
  manage_mcp_servers: boolean;
  access_billing_finance: boolean;
  bypass_draft_only: boolean;
}

export const ROLE_CAPABILITIES: Record<UserRole, RoleCapabilities> = {
  admin: {
    manage_profiles: true,
    manage_license: true,
    manage_api_keys: true,
    manage_mcp_servers: true,
    access_billing_finance: true,
    bypass_draft_only: true,
  },
  manager: {
    manage_profiles: false,
    manage_license: false,
    manage_api_keys: false,
    manage_mcp_servers: false,
    access_billing_finance: false,
    bypass_draft_only: false,
  },
  member: {
    manage_profiles: false,
    manage_license: false,
    manage_api_keys: false,
    manage_mcp_servers: false,
    access_billing_finance: false,
    bypass_draft_only: false,
  },
};

export interface ProfileAiPersona {
  writing_style: string;
  formality: "tutoiement" | "vouvoiement" | "adaptatif";
  detail_level: "concis" | "equilibre" | "detaille";
  custom_instructions: string;
  signature: string;
}

export interface ProfilePermissions {
  allowed_modules: string[];
  denied_tools: string[];
  granted_sensitive_tools: string[];
  force_human_validation: boolean;
}

export interface StoredProfile {
  id: string;
  display_name: string;
  initials: string;
  organization: string;
  job_title: string;
  language: "fr" | "en";
  tone: string;
  avatar_path: string | null;
  ai_persona: ProfileAiPersona;
  role: UserRole;
  active: boolean;
  pin_hash: string | null;
  memory_file: string;
  permissions: ProfilePermissions;
  created_at: string;
  updated_at: string;
}

export interface PublicProfile extends Omit<StoredProfile, "pin_hash"> {
  role_label: string;
  has_pin: boolean;
  capabilities: RoleCapabilities;
}

export interface OrganizationBrand {
  name: string;
  tagline: string;
  mission: string;
  values: string[];
  editorial_guidelines: string;
  forbidden_words: string[];
  updated_at: string;
}

interface ProfilesStoreFile {
  version: 1;
  active_profile_id: string | null;
  organization_brand: OrganizationBrand;
  profiles: StoredProfile[];
}

const KEY_LEN = 64;

export function hashSecret(plainSecret: string): string {
  const secret = String(plainSecret ?? "");
  if (secret.length < 4) {
    throw new Error("Le code PIN ou mot de passe doit contenir au moins 4 caractères.");
  }
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(secret, salt, KEY_LEN).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifySecret(plainSecret: string, storedHash: string | null): boolean {
  if (typeof storedHash !== "string" || !storedHash.startsWith("scrypt:")) {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = scryptSync(String(plainSecret ?? ""), salt, KEY_LEN);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function resolveProfilesStorePath(): string {
  if (process.env.ALF_PROFILES_PATH) return resolve(process.env.ALF_PROFILES_PATH);
  const appData =
    process.env.APPDATA ||
    (process.platform === "win32"
      ? join(os.homedir(), "AppData", "Roaming")
      : join(os.homedir(), ".config"));
  return resolve(appData, "Alf", "profiles.json");
}

function defaultBrand(): OrganizationBrand {
  return {
    name: "",
    tagline: "",
    mission: "",
    values: [],
    editorial_guidelines: "",
    forbidden_words: [],
    updated_at: new Date().toISOString(),
  };
}

function defaultAiPersona(tone = "direct et professionnel"): ProfileAiPersona {
  return {
    writing_style: tone,
    formality: "adaptatif",
    detail_level: "equilibre",
    custom_instructions: "",
    signature: "",
  };
}

function loadStore(): ProfilesStoreFile {
  const storePath = resolveProfilesStorePath();
  if (!existsSync(storePath)) {
    return { version: 1, active_profile_id: null, organization_brand: defaultBrand(), profiles: [] };
  }
  try {
    const parsed = JSON.parse(readFileSync(storePath, "utf-8")) as Partial<ProfilesStoreFile>;
    return {
      version: 1,
      active_profile_id: parsed.active_profile_id || null,
      organization_brand: { ...defaultBrand(), ...(parsed.organization_brand || {}) },
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
    };
  } catch {
    return { version: 1, active_profile_id: null, organization_brand: defaultBrand(), profiles: [] };
  }
}

function saveStore(store: ProfilesStoreFile): void {
  const storePath = resolveProfilesStorePath();
  mkdirSync(dirname(storePath), { recursive: true });
  writeFileSync(storePath, JSON.stringify(store, null, 2) + "\n", "utf-8");
}

function computeInitials(name: string): string {
  const parts = String(name || "A").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sanitizeProfile(profile: StoredProfile | null): PublicProfile | null {
  if (!profile) return null;
  const { pin_hash, ...safe } = profile;
  const role: UserRole =
    profile.role === "admin" || profile.role === "manager" || profile.role === "member"
      ? profile.role
      : "member";
  return {
    ...safe,
    role,
    role_label: ROLE_LABELS_FR[role],
    has_pin: Boolean(pin_hash),
    capabilities: ROLE_CAPABILITIES[role],
    ai_persona: { ...defaultAiPersona(profile.tone), ...(profile.ai_persona || {}) },
    permissions: {
      allowed_modules: Array.isArray(profile.permissions?.allowed_modules)
        ? profile.permissions.allowed_modules
        : [],
      denied_tools: Array.isArray(profile.permissions?.denied_tools)
        ? profile.permissions.denied_tools
        : [],
      granted_sensitive_tools: Array.isArray(profile.permissions?.granted_sensitive_tools)
        ? profile.permissions.granted_sensitive_tools
        : [],
      force_human_validation: profile.permissions?.force_human_validation !== false,
    },
  };
}

export function getActiveProfileRaw(): StoredProfile | null {
  const store = loadStore();
  if (!store.active_profile_id) return null;
  return store.profiles.find((p) => p.id === store.active_profile_id && p.active !== false) || null;
}

export function getActiveProfile(): PublicProfile | null {
  return sanitizeProfile(getActiveProfileRaw());
}

export function getActiveMemoryFileName(): string {
  const active = getActiveProfileRaw();
  if (!active || !active.memory_file) return "MEMOIRE_ALF.md";
  return active.memory_file;
}

export function listProfilesState() {
  const store = loadStore();
  const activeRaw = store.active_profile_id
    ? store.profiles.find((p) => p.id === store.active_profile_id) || null
    : null;
  return {
    initialized: store.profiles.length > 0,
    active_profile_id: store.active_profile_id,
    active_profile: sanitizeProfile(activeRaw),
    organization_brand: store.organization_brand,
    profiles: store.profiles.map((p) => sanitizeProfile(p)!),
    modules: ALF_MODULES,
  };
}

export function canActiveProfileAccessModule(moduleId: AlfModuleId): { allowed: boolean; message?: string } {
  const store = loadStore();
  // Tant que le multi-profil n'est pas activé, comportement mono-utilisateur complet
  if (store.profiles.length === 0) return { allowed: true };
  const active = getActiveProfileRaw();
  if (!active) return { allowed: false, message: "Aucun profil actif sélectionné." };
  if (active.role === "admin") return { allowed: true };
  const allowed = active.permissions?.allowed_modules || [];
  if (allowed.includes("*") || allowed.includes(moduleId)) return { allowed: true };
  return {
    allowed: false,
    message: `Accès réservé : le module "${moduleId}" n'est pas autorisé pour ${active.display_name} (${ROLE_LABELS_FR[active.role]}).`,
  };
}

export function canActiveProfileUseTool(toolName: string): { allowed: boolean; message?: string } {
  const store = loadStore();
  if (store.profiles.length === 0) return { allowed: true };
  const active = getActiveProfileRaw();
  if (!active) return { allowed: false, message: "Aucun profil actif sélectionné." };
  if (active.role === "admin") return { allowed: true };

  const denied = new Set(active.permissions?.denied_tools || []);
  if (denied.has(toolName)) {
    return {
      allowed: false,
      message: `L'outil "${toolName}" est désactivé pour le profil ${active.display_name}.`,
    };
  }

  const granted = new Set(active.permissions?.granted_sensitive_tools || []);
  if (ADMIN_SENSITIVE_TOOLS.has(toolName) && !granted.has(toolName)) {
    return {
      allowed: false,
      message: `Action réservée au Dirigeant : l'outil sensible "${toolName}" n'est pas autorisé pour ${active.display_name} (${ROLE_LABELS_FR[active.role]}).`,
    };
  }
  return { allowed: true };
}

export function buildActiveProfilePromptContext(): string {
  const store = loadStore();
  const active = getActiveProfileRaw();
  const brand = store.organization_brand;
  const blocks: string[] = [];

  if (brand && (brand.name || brand.mission || brand.editorial_guidelines || brand.forbidden_words.length > 0)) {
    const lines = ["### Charte & identité de l'organisation"];
    if (brand.name) lines.push(`- Organisation : ${brand.name}${brand.tagline ? ` — ${brand.tagline}` : ""}`);
    if (brand.mission) lines.push(`- Mission : ${brand.mission}`);
    if (brand.values.length > 0) lines.push(`- Valeurs : ${brand.values.join(", ")}`);
    if (brand.editorial_guidelines) lines.push(`- Consignes éditoriales : ${brand.editorial_guidelines}`);
    if (brand.forbidden_words.length > 0) lines.push(`- Termes à proscrire : ${brand.forbidden_words.join(", ")}`);
    blocks.push(lines.join("\n"));
  }

  if (active) {
    const p = { ...defaultAiPersona(active.tone), ...(active.ai_persona || {}) };
    const lines = [
      `### Profil utilisateur actif : ${active.display_name} (${ROLE_LABELS_FR[active.role]})`,
      active.job_title ? `- Poste : ${active.job_title}` : "",
      `- Style d'écriture souhaité : ${p.writing_style} (registre : ${p.formality}, niveau de détail : ${p.detail_level})`,
      p.signature ? `- Signature par défaut : ${p.signature}` : "",
      p.custom_instructions ? `- Consignes personnelles : ${p.custom_instructions}` : "",
    ].filter(Boolean);
    blocks.push(lines.join("\n"));
  }

  return blocks.join("\n\n");
}

function assertAdminActor(store: ProfilesStoreFile, actorProfileId: string, actorPin: string): StoredProfile {
  const actor = store.profiles.find((p) => p.id === actorProfileId && p.active !== false);
  if (!actor) throw new Error("Profil dirigeant introuvable ou désactivé.");
  if (actor.role !== "admin") {
    throw new Error("Action refusée : seul un Dirigeant (admin) peut gérer les comptes et permissions.");
  }
  if (!verifySecret(actorPin, actor.pin_hash)) {
    throw new Error("Authentification Dirigeant refusée : code PIN incorrect.");
  }
  return actor;
}

export function initializeOwnerProfile(input: {
  display_name?: string;
  organization?: string;
  job_title?: string;
  pin?: string;
  tone?: string;
  language?: "fr" | "en";
}) {
  const store = loadStore();
  if (store.profiles.some((p) => p.role === "admin")) {
    throw new Error("Un compte Dirigeant existe déjà.");
  }
  const displayName = String(input.display_name || "").trim();
  if (!displayName) throw new Error("Le nom d'affichage du Dirigeant est obligatoire.");
  const pinHash = hashSecret(input.pin || "");
  const nowIso = new Date().toISOString();
  const org = String(input.organization || "").trim();

  const owner: StoredProfile = {
    id: `prof_admin_${Date.now().toString(36)}`,
    display_name: displayName,
    initials: computeInitials(displayName),
    organization: org,
    job_title: String(input.job_title || "Dirigeant").trim(),
    language: input.language === "en" ? "en" : "fr",
    tone: String(input.tone || "direct et professionnel").trim(),
    avatar_path: null,
    ai_persona: defaultAiPersona(input.tone || "direct et professionnel"),
    role: "admin",
    active: true,
    pin_hash: pinHash,
    memory_file: "MEMOIRE_ALF.md",
    permissions: {
      allowed_modules: ["*"],
      denied_tools: [],
      granted_sensitive_tools: [],
      force_human_validation: true,
    },
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.profiles.push(owner);
  store.active_profile_id = owner.id;
  if (org && !store.organization_brand.name) {
    store.organization_brand.name = org;
    store.organization_brand.updated_at = nowIso;
  }
  saveStore(store);
  return { ok: true, profile: sanitizeProfile(owner), state: listProfilesState() };
}

export function switchProfile(targetProfileId: string, pin = "") {
  const store = loadStore();
  const target = store.profiles.find((p) => p.id === targetProfileId);
  if (!target) throw new Error("Profil introuvable.");
  if (target.active === false) throw new Error("Ce compte a été désactivé par le Dirigeant.");
  if (target.pin_hash && !verifySecret(pin, target.pin_hash)) {
    throw new Error("Code PIN incorrect pour ce compte.");
  }
  store.active_profile_id = target.id;
  saveStore(store);
  return { ok: true, profile: sanitizeProfile(target), state: listProfilesState() };
}

export function createSubProfile(input: {
  actorProfileId: string;
  actorPin: string;
  profile: {
    display_name?: string;
    job_title?: string;
    role?: "manager" | "member";
    pin?: string;
    allowed_modules?: string[];
    granted_sensitive_tools?: string[];
  };
}) {
  const store = loadStore();
  assertAdminActor(store, input.actorProfileId, input.actorPin);

  const role: UserRole = input.profile.role === "manager" ? "manager" : "member";
  const displayName = String(input.profile.display_name || "").trim();
  if (!displayName) throw new Error("Le nom du collaborateur est obligatoire.");

  const pinHash = input.profile.pin && input.profile.pin.trim() ? hashSecret(input.profile.pin.trim()) : null;
  const nowIso = new Date().toISOString();
  const id = `prof_${role}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  const created: StoredProfile = {
    id,
    display_name: displayName,
    initials: computeInitials(displayName),
    organization: store.organization_brand.name || "",
    job_title: String(input.profile.job_title || ROLE_LABELS_FR[role]).trim(),
    language: "fr",
    tone: "professionnel",
    avatar_path: null,
    ai_persona: defaultAiPersona("professionnel"),
    role,
    active: true,
    pin_hash: pinHash,
    memory_file: `MEMOIRE_${id}.md`,
    permissions: {
      allowed_modules: Array.isArray(input.profile.allowed_modules)
        ? Array.from(new Set(input.profile.allowed_modules.filter(Boolean)))
        : ["reporting", "press"],
      denied_tools: [],
      granted_sensitive_tools: Array.isArray(input.profile.granted_sensitive_tools)
        ? Array.from(new Set(input.profile.granted_sensitive_tools.filter(Boolean)))
        : [],
      force_human_validation: true,
    },
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.profiles.push(created);
  saveStore(store);
  return { ok: true, profile: sanitizeProfile(created), state: listProfilesState() };
}

export function updateSubProfilePermissions(input: {
  actorProfileId: string;
  actorPin: string;
  targetProfileId: string;
  patch: {
    display_name?: string;
    job_title?: string;
    role?: "manager" | "member";
    active?: boolean;
    pin?: string;
    clear_pin?: boolean;
    allowed_modules?: string[];
    granted_sensitive_tools?: string[];
  };
}) {
  const store = loadStore();
  assertAdminActor(store, input.actorProfileId, input.actorPin);

  const target = store.profiles.find((p) => p.id === input.targetProfileId);
  if (!target) throw new Error("Profil cible introuvable.");
  if (target.role === "admin" && input.patch.active === false) {
    throw new Error("Impossible de désactiver le Dirigeant principal.");
  }

  if (input.patch.display_name && input.patch.display_name.trim()) {
    target.display_name = input.patch.display_name.trim();
    target.initials = computeInitials(target.display_name);
  }
  if (input.patch.job_title !== undefined) {
    target.job_title = String(input.patch.job_title).trim();
  }
  if (target.role !== "admin" && (input.patch.role === "manager" || input.patch.role === "member")) {
    target.role = input.patch.role;
  }
  if (typeof input.patch.active === "boolean") {
    target.active = input.patch.active;
  }
  if (input.patch.pin && input.patch.pin.trim()) {
    target.pin_hash = hashSecret(input.patch.pin.trim());
  } else if (input.patch.clear_pin && target.role !== "admin") {
    target.pin_hash = null;
  }
  if (Array.isArray(input.patch.allowed_modules)) {
    target.permissions.allowed_modules = Array.from(new Set(input.patch.allowed_modules));
  }
  if (Array.isArray(input.patch.granted_sensitive_tools)) {
    target.permissions.granted_sensitive_tools = Array.from(new Set(input.patch.granted_sensitive_tools));
  }
  target.updated_at = new Date().toISOString();
  saveStore(store);
  return { ok: true, profile: sanitizeProfile(target), state: listProfilesState() };
}

export function deleteSubProfile(input: {
  actorProfileId: string;
  actorPin: string;
  targetProfileId: string;
}) {
  const store = loadStore();
  assertAdminActor(store, input.actorProfileId, input.actorPin);

  const target = store.profiles.find((p) => p.id === input.targetProfileId);
  if (!target) throw new Error("Profil introuvable.");
  if (target.role === "admin") throw new Error("Impossible de supprimer le profil Dirigeant principal.");

  store.profiles = store.profiles.filter((p) => p.id !== input.targetProfileId);
  if (store.active_profile_id === input.targetProfileId) {
    const admin = store.profiles.find((p) => p.role === "admin") || store.profiles[0] || null;
    store.active_profile_id = admin?.id || null;
  }
  saveStore(store);
  return { ok: true, state: listProfilesState() };
}

export function updateOwnPersonalization(input: {
  profileId: string;
  pin?: string;
  patch: {
    display_name?: string;
    job_title?: string;
    new_pin?: string;
    ai_persona?: Partial<ProfileAiPersona>;
  };
}) {
  const store = loadStore();
  const target = store.profiles.find((p) => p.id === input.profileId && p.active !== false);
  if (!target) throw new Error("Profil introuvable ou désactivé.");
  if (input.patch.new_pin && target.pin_hash && !verifySecret(input.pin || "", target.pin_hash)) {
    throw new Error("Code PIN actuel requis pour modifier votre PIN.");
  }

  if (input.patch.display_name && input.patch.display_name.trim()) {
    target.display_name = input.patch.display_name.trim();
    target.initials = computeInitials(target.display_name);
  }
  if (input.patch.job_title !== undefined) {
    target.job_title = String(input.patch.job_title).trim();
  }
  if (input.patch.new_pin && input.patch.new_pin.trim()) {
    target.pin_hash = hashSecret(input.patch.new_pin.trim());
  }
  if (input.patch.ai_persona) {
    const current = { ...defaultAiPersona(target.tone), ...(target.ai_persona || {}) };
    const p = input.patch.ai_persona;
    if (p.writing_style !== undefined) {
      current.writing_style = String(p.writing_style).trim();
      target.tone = current.writing_style;
    }
    if (p.formality && ["tutoiement", "vouvoiement", "adaptatif"].includes(p.formality)) {
      current.formality = p.formality;
    }
    if (p.detail_level && ["concis", "equilibre", "detaille"].includes(p.detail_level)) {
      current.detail_level = p.detail_level;
    }
    if (p.custom_instructions !== undefined) {
      current.custom_instructions = String(p.custom_instructions).trim();
    }
    if (p.signature !== undefined) {
      current.signature = String(p.signature).trim();
    }
    target.ai_persona = current;
  }
  target.updated_at = new Date().toISOString();
  saveStore(store);
  return { ok: true, profile: sanitizeProfile(target), state: listProfilesState() };
}

export function updateOrganizationBrand(input: {
  actorProfileId: string;
  actorPin: string;
  brand: Partial<OrganizationBrand>;
}) {
  const store = loadStore();
  assertAdminActor(store, input.actorProfileId, input.actorPin);

  const cur = store.organization_brand || defaultBrand();
  store.organization_brand = {
    name: input.brand.name !== undefined ? String(input.brand.name).trim() : cur.name,
    tagline: input.brand.tagline !== undefined ? String(input.brand.tagline).trim() : cur.tagline,
    mission: input.brand.mission !== undefined ? String(input.brand.mission).trim() : cur.mission,
    values: Array.isArray(input.brand.values)
      ? Array.from(new Set(input.brand.values.map((v) => String(v).trim()).filter(Boolean)))
      : cur.values,
    editorial_guidelines:
      input.brand.editorial_guidelines !== undefined
        ? String(input.brand.editorial_guidelines).trim()
        : cur.editorial_guidelines,
    forbidden_words: Array.isArray(input.brand.forbidden_words)
      ? Array.from(new Set(input.brand.forbidden_words.map((w) => String(w).trim()).filter(Boolean)))
      : cur.forbidden_words,
    updated_at: new Date().toISOString(),
  };
  saveStore(store);
  return { ok: true, organization_brand: store.organization_brand, state: listProfilesState() };
}
