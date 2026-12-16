import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "fs";
import { homedir, tmpdir } from "os";
import { dirname, join, resolve } from "path";

export const TFM_CLIENTS_ROOT =
  process.env.ALF_CLIENTS_ROOT ||
  process.env.TFM_CLIENTS_ROOT ||
  "D:/Mon Drive/TFM/THE FRENCH MILLER - WORKSPACE/01_TFM/01_CLIENTS EN COURS";

export const TFM_FACTURES_ROOT =
  process.env.ALF_FACTURES_ROOT ||
  process.env.TFM_FACTURES_ROOT ||
  "D:/Mon Drive/TFM/THE FRENCH MILLER - WORKSPACE/01_TFM/00_AGENCE_&_ADMIN/01_DEVIS_&_FACTURES/02_Factures";

function isSystemProtectedDir(p: string): boolean {
  const norm = resolve(p).replace(/\//g, "\\").toLowerCase();
  const winDir = (process.env.SystemRoot || "C:\\Windows").replace(/\//g, "\\").toLowerCase();
  return (
    norm === winDir ||
    norm.startsWith(`${winDir}\\`) ||
    norm.includes("\\program files\\") ||
    norm.includes("\\program files (x86)\\")
  );
}

export function resolveAnalyticsDataDir(): string {
  const explicitCandidates = [
    process.env.ALF_ANALYTICS_DATA_DIR,
    process.env.MCP_SERVERS_DIR
      ? join(process.env.MCP_SERVERS_DIR, "mcp-analytics", "data")
      : "",
    process.env.ALF_ENV_PATH
      ? join(dirname(process.env.ALF_ENV_PATH), "mcp-analytics", "data")
      : "",
    process.env.ALF_MCP_CONFIG_PATH
      ? resolve(dirname(process.env.ALF_MCP_CONFIG_PATH), "../../mcp-servers/mcp-analytics/data")
      : "",
  ]
    .filter(Boolean)
    .map((p) => resolve(p as string));

  const devCandidate = resolve(process.cwd(), "../mcp-servers/mcp-analytics/data");
  const allCandidates = isSystemProtectedDir(devCandidate)
    ? explicitCandidates
    : [...explicitCandidates, devCandidate];

  for (const dir of allCandidates) {
    if (!isSystemProtectedDir(dir) && existsSync(dir)) {
      return dir;
    }
  }

  for (const dir of explicitCandidates) {
    if (!isSystemProtectedDir(dir) && existsSync(dirname(dirname(dir)))) {
      return dir;
    }
  }

  const userDataRoot =
    process.env.LOCALAPPDATA ||
    process.env.APPDATA ||
    join(homedir() || tmpdir(), ".alf");
  return resolve(join(userDataRoot, "Alf", "data"));
}

const DATA_DIR = resolveAnalyticsDataDir();
const CLIENTS_CONFIG_PATH = join(DATA_DIR, "clients_config.json");
const AGENCY_BILLING_PATH = join(DATA_DIR, "agency_billing_profile.json");
const TFM_LOGO_PATH = join(DATA_DIR, "invoice_assets", "image1.png");

function loadTfmLogoDataUri(): string | null {
  try {
    if (existsSync(TFM_LOGO_PATH)) {
      const b64 = readFileSync(TFM_LOGO_PATH).toString("base64");
      return `data:image/png;base64,${b64}`;
    }
  } catch {
    // ignore
  }
  return null;
}

function computeDueDateFr(issueDate: Date, paymentTerms: string): string {
  const d = new Date(issueDate.getTime());
  const t = String(paymentTerms || "").toLowerCase();
  if (t.includes("réception") || t.includes("reception")) {
    return d.toLocaleDateString("fr-FR");
  }
  const daysMatch = t.match(/(\d+)\s*jour/);
  const days = daysMatch ? Number(daysMatch[1]) : 30;
  d.setDate(d.getDate() + days);
  if (t.includes("fin de mois")) {
    d.setMonth(d.getMonth() + 1, 0);
  }
  return d.toLocaleDateString("fr-FR");
}

export interface ClientTemplateItem {
  id: string;
  name: string;
  channel: string;
  structure: string;
}

export interface ClientSemanticField {
  tone: string;
  keywords: string;
  avoid: string;
}

export interface ClientCommunicationPrefs {
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  preferred_channel: string;
  cadence: string;
}

export interface ClientBillingSettings {
  monthly_amount_ht: number | null;
  vat_rate: number;
  service_label: string;
  issue_day: number;
  payment_terms: string;
  billing_email: string;
  client_legal_name: string;
  client_address: string;
  client_siret: string;
  client_number?: string;
  payment_link?: string;
  auto_billing_enabled: boolean;
  last_invoiced_period: string;
}

export interface ClientReportingProfile {
  folder_name: string;
  display_name: string;
  archived?: boolean;
  sector: string;
  platforms: string[];
  followers: {
    facebook?: number | null;
    instagram?: number | null;
    tiktok?: number | null;
    youtube?: number | null;
  };
  notes: string;
  semantic_field: ClientSemanticField;
  communication: ClientCommunicationPrefs;
  templates: ClientTemplateItem[];
  billing: ClientBillingSettings;
}

export interface AgencyBillingProfile {
  company_name: string;
  owner_name: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  siret: string;
  iban: string;
  bic: string;
  default_payment_link?: string;
  vat_exemption_notice: string;
  next_invoice_seq: number;
}

export function compactClientKey(str: string): string {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(controle|contre\s*l|contre)\b/g, "ctrl")
    .replace(/\b(supprime[rz]?|surprime[rz]?)\b/g, "suppr")
    .replace(/[^a-z0-9]/g, "");
}

function escHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(n: number): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtPeriodFr(period: string): string {
  const [y, m] = period.split("-").map(Number);
  const months = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
  ];
  if (!y || !m) return period;
  return `${months[m - 1] || m} ${y}`;
}

export function loadAgencyBillingProfile(): AgencyBillingProfile {
  const defaults: AgencyBillingProfile = {
    company_name: "Your Studio / Agency",
    owner_name: "Founder Name",
    phone: "",
    email: "contact@example.com",
    website: "www.example.com",
    address: "",
    siret: "",
    iban: "",
    bic: "",
    default_payment_link: "",
    vat_exemption_notice: "TVA non applicable, article 293B du code général des impôts",
    next_invoice_seq: 1,
  };
  try {
    if (existsSync(AGENCY_BILLING_PATH)) {
      const raw = readFileSync(AGENCY_BILLING_PATH, "utf-8").replace(/^\uFEFF/, "");
      return { ...defaults, ...JSON.parse(raw) };
    }
  } catch {
    // fallback defaults
  }
  return defaults;
}

export function saveAgencyBillingProfile(
  patch: Partial<AgencyBillingProfile>
): AgencyBillingProfile {
  const current = loadAgencyBillingProfile();
  const updated: AgencyBillingProfile = {
    ...current,
    company_name: patch.company_name !== undefined ? String(patch.company_name).trim() || current.company_name : current.company_name,
    owner_name: patch.owner_name !== undefined ? String(patch.owner_name).trim() : current.owner_name,
    phone: patch.phone !== undefined ? String(patch.phone).trim() : current.phone,
    email: patch.email !== undefined ? String(patch.email).trim() : current.email,
    website: patch.website !== undefined ? String(patch.website).trim() : current.website,
    address: patch.address !== undefined ? String(patch.address).trim() : current.address,
    siret: patch.siret !== undefined ? String(patch.siret).trim() : current.siret,
    iban: patch.iban !== undefined ? String(patch.iban).trim() : current.iban,
    bic: patch.bic !== undefined ? String(patch.bic).trim() : current.bic,
    default_payment_link:
      patch.default_payment_link !== undefined
        ? String(patch.default_payment_link).trim()
        : current.default_payment_link || "",
    vat_exemption_notice:
      patch.vat_exemption_notice !== undefined
        ? String(patch.vat_exemption_notice).trim()
        : current.vat_exemption_notice,
    next_invoice_seq:
      typeof patch.next_invoice_seq === "number" && patch.next_invoice_seq >= 1
        ? Math.floor(patch.next_invoice_seq)
        : current.next_invoice_seq,
  };
  mkdirSync(dirname(AGENCY_BILLING_PATH), { recursive: true });
  writeFileSync(AGENCY_BILLING_PATH, JSON.stringify(updated, null, 2), "utf-8");
  return updated;
}

export function loadClientsConfigMap(): Record<string, Partial<ClientReportingProfile>> {
  try {
    if (existsSync(CLIENTS_CONFIG_PATH)) {
      const raw = readFileSync(CLIENTS_CONFIG_PATH, "utf-8").replace(/^\uFEFF/, "");
      return JSON.parse(raw);
    }
  } catch {
    // fallback vide
  }
  return {};
}

export function saveClientsConfigMap(
  map: Record<string, Partial<ClientReportingProfile>>
): void {
  mkdirSync(dirname(CLIENTS_CONFIG_PATH), { recursive: true });
  writeFileSync(CLIENTS_CONFIG_PATH, JSON.stringify(map, null, 2), "utf-8");
}

export function defaultProfileForFolder(folderName: string): ClientReportingProfile {
  const cleanDisplay = folderName.replace(/\s*\(\d+\)\s*$/, "").trim();

  const defaultBilling: ClientBillingSettings = {
    monthly_amount_ht: null,
    vat_rate: 0,
    service_label: "Accompagnement Community Management, création de contenus & reporting mensuel",
    issue_day: 1,
    payment_terms: "30 jours",
    billing_email: "",
    client_legal_name: cleanDisplay,
    client_address: "",
    client_siret: "",
    client_number: "",
    payment_link: "",
    auto_billing_enabled: false,
    last_invoiced_period: "",
  };

  return {
    folder_name: folderName,
    display_name: cleanDisplay,
    sector: "",
    platforms: ["instagram", "facebook"],
    followers: {},
    notes: "",
    semantic_field: {
      tone: "Professionnel, chaleureux et clair (zéro jargon)",
      keywords: "",
      avoid: "jargon technique inutile, formulations génériques",
    },
    communication: {
      contact_name: "",
      contact_email: "",
      contact_phone: "",
      preferred_channel: "Email",
      cadence: "Mensuel (début de mois)",
    },
    templates: [
      {
        id: "tpl-bilan-email",
        name: "Email d'envoi du Bilan Mensuel",
        channel: "email",
        structure:
          "Objet : Bilan Social Media [Mois] — [Client]\n1. Salutation directe et chaleureuse\n2. Les 3 chiffres clés marquants du mois (sans jargon)\n3. Le contenu qui a le mieux fonctionné + pourquoi\n4. Les 3 priorités du mois suivant\n5. Lien vers le Dashboard + Google Doc de bilan",
      },
      {
        id: "tpl-facture-email",
        name: "Mail type facturation",
        channel: "email",
        structure:
          "Objet : Facture #[NUM] - [Client]\nSalut [Prénom],\nJe t'envoie la facture n°[NUM] pour [prestation du mois].\nLe total est de [montant] euros. Tu trouveras toutes les infos pour le règlement sur la facture.\nMerci encore pour ta confiance !\nÀ bientôt,",
      },
      {
        id: "tpl-reel",
        name: "Légende Reel Instagram / Facebook",
        channel: "instagram",
        structure:
          "1. Hook fort (1 phrase courte qui interpelle)\n2. Contexte / Storytelling en 2-3 lignes\n3. Question ouverte ou Call-To-Action clair\n4. 5 à 8 hashtags ciblés de niche",
      },
    ],
    billing: defaultBilling,
  };
}

function fixLegacyMojibake(s: string): string {
  if (!s || !/Ã[\x80-\xBF]|Â[\x80-\xBF]/.test(s)) return s;
  try {
    const fixed = Buffer.from(s, "latin1").toString("utf8");
    return fixed.includes("\uFFFD") ? s : fixed;
  } catch {
    return s;
  }
}

export function mergeClientProfile(
  folderName: string,
  stored?: Partial<ClientReportingProfile>
): ClientReportingProfile {
  const base = defaultProfileForFolder(folderName);
  if (!stored) return base;
  const comm = { ...base.communication, ...(stored.communication || {}) };
  comm.cadence = fixLegacyMojibake(comm.cadence);
  comm.preferred_channel = fixLegacyMojibake(comm.preferred_channel);
  const sem = { ...base.semantic_field, ...(stored.semantic_field || {}) };
  sem.tone = fixLegacyMojibake(sem.tone);
  return {
    ...base,
    ...stored,
    folder_name: folderName,
    display_name: fixLegacyMojibake(stored.display_name || base.display_name),
    sector: fixLegacyMojibake(stored.sector || base.sector),
    archived: Boolean(stored.archived),
    platforms:
      Array.isArray(stored.platforms) && stored.platforms.length > 0
        ? stored.platforms
        : base.platforms,
    followers: { ...base.followers, ...(stored.followers || {}) },
    semantic_field: sem,
    communication: comm,
    templates: Array.isArray(stored.templates) ? stored.templates : base.templates,
    billing: { ...base.billing, ...(stored.billing || {}) },
  };
}

function normalizeInvoiceFolderKey(str: string): string {
  const cleaned = String(str || "")
    .replace(/^\d+[\s._-]+/, "")
    .replace(/\s*\(\d+\)\s*$/, "")
    .trim();
  return compactClientKey(cleaned);
}

function toInvoiceFolderSlug(str: string): string {
  return String(str || "")
    .replace(/\s*\(\d+\)\s*$/, "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "CLIENT";
}

function sanitizeInvoiceClientName(str: string): string {
  return String(str || "")
    .replace(/\s*\/\s*/g, " - ")
    .replace(/[<>:"\\|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim() || "Client";
}

/**
 * Résout le sous-dossier client exact dans 00_AGENCE_&_ADMIN/01_DEVIS_&_FACTURES/02_Factures
 * (ex: "CLIENT ALPHA (1)" -> "01_CLIENT_ALPHA", "STUDIO NOVA" -> "03_STUDIO_NOVA").
 * Si le client n'existe pas encore dans 02_Factures, propose le préfixe numéroté suivant (ex: "09_NOUVEAU_CLIENT").
 */
export function resolveClientInvoiceFolderName(
  folderName: string,
  displayName?: string
): string {
  const targetKeys = new Set<string>(
    [folderName, displayName]
      .map((s) => normalizeInvoiceFolderKey(s || ""))
      .filter(Boolean)
  );

  let maxNum = 0;
  if (existsSync(TFM_FACTURES_ROOT)) {
    try {
      const entries = readdirSync(TFM_FACTURES_ROOT, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
        const numMatch = entry.name.match(/^(\d+)_/);
        if (numMatch) {
          const n = Number(numMatch[1]);
          if (Number.isFinite(n) && n > maxNum) maxNum = n;
        }
        const dirKey = normalizeInvoiceFolderKey(entry.name);
        if (
          dirKey &&
          Array.from(targetKeys).some(
            (tk) => tk === dirKey || tk.includes(dirKey) || dirKey.includes(tk)
          )
        ) {
          return entry.name;
        }
      }
    } catch {
      // ignore scan error
    }
  }

  const nextPrefix = String(maxNum + 1).padStart(2, "0");
  return `${nextPrefix}_${toInvoiceFolderSlug(displayName || folderName)}`;
}

export function getClientInvoiceBaseDir(
  folderName: string,
  displayName?: string
): string {
  return join(TFM_FACTURES_ROOT, resolveClientInvoiceFolderName(folderName, displayName));
}

export function resolveInvoiceFilePath(
  folderName: string,
  relFile: string,
  displayName?: string
): string | null {
  const normalized = String(relFile || "").replace(/\\/g, "/").trim();
  if (!normalized || normalized.includes("\0")) return null;
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length > 3) return null;
  for (const seg of segments) {
    if (seg === "." || seg === ".." || /[<>:"\\|?*]/.test(seg)) return null;
  }
  const leaf = segments[segments.length - 1];
  if (!/\.(html|pdf)$/i.test(leaf)) return null;

  const centralBase = getClientInvoiceBaseDir(folderName, displayName);
  const centralTarget = resolve(join(centralBase, ...segments));
  const centralRoot = resolve(TFM_FACTURES_ROOT);
  if (
    centralTarget.toLowerCase().startsWith(centralRoot.toLowerCase()) &&
    existsSync(centralTarget)
  ) {
    return centralTarget;
  }

  // Repli lecture seule sur l'ancien emplacement 01_ADMIN_&_FINANCE si besoin
  if (segments.length === 1) {
    const legacyTarget = resolve(join(TFM_CLIENTS_ROOT, folderName, "01_ADMIN_&_FINANCE", leaf));
    const legacyRoot = resolve(TFM_CLIENTS_ROOT);
    if (
      legacyTarget.toLowerCase().startsWith(legacyRoot.toLowerCase()) &&
      existsSync(legacyTarget)
    ) {
      return legacyTarget;
    }
  }

  return null;
}

export function listClientInvoices(
  folderName: string,
  displayName?: string
): Array<{
  filename: string;
  rel_path: string;
  file_path: string;
  created_at: string;
}> {
  const results: Array<{
    filename: string;
    rel_path: string;
    file_path: string;
    created_at: string;
  }> = [];
  const seen = new Set<string>();

  const extractPeriod = (name: string, fallbackYear = ""): string => {
    const dotDate = name.match(/(\d{4})\.(\d{2})\.\d{2}/);
    if (dotDate) return `${dotDate[1]}-${dotDate[2]}`;
    const dashDate = name.match(/(\d{4}-\d{2})/);
    if (dashDate) return dashDate[1];
    return fallbackYear;
  };

  const scanDir = (dir: string, relPrefix: string, fallbackYear = "") => {
    if (!existsSync(dir)) return;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        if (!e.isFile() || !/\.(html|pdf)$/i.test(e.name)) continue;
        if (!/facture/i.test(e.name)) continue;
        const full = join(dir, e.name).replace(/\\/g, "/");
        if (seen.has(full.toLowerCase())) continue;
        seen.add(full.toLowerCase());
        const relPath = relPrefix ? `${relPrefix}/${e.name}` : e.name;
        results.push({
          filename: e.name,
          rel_path: relPath,
          file_path: full,
          created_at: extractPeriod(e.name, fallbackYear),
        });
      }
    } catch {
      // ignore read error
    }
  };

  const clientInvoiceDir = getClientInvoiceBaseDir(folderName, displayName);
  if (existsSync(clientInvoiceDir)) {
    scanDir(clientInvoiceDir, "");
    try {
      const subdirs = readdirSync(clientInvoiceDir, { withFileTypes: true });
      for (const sub of subdirs) {
        if (sub.isDirectory() && /^\d{4}/.test(sub.name)) {
          const yearMatch = sub.name.match(/^(\d{4})/)?.[1] || "";
          scanDir(join(clientInvoiceDir, sub.name), sub.name, yearMatch);
        }
      }
    } catch {
      // ignore read error
    }
  }

  // Repli sur d'éventuelles anciennes factures restées dans 01_ADMIN_&_FINANCE
  const legacyAdminDir = join(TFM_CLIENTS_ROOT, folderName, "01_ADMIN_&_FINANCE");
  if (existsSync(legacyAdminDir)) {
    scanDir(legacyAdminDir, "");
  }

  return results.sort((a, b) => b.filename.localeCompare(a.filename));
}

export function isClientBillingDue(profile: ClientReportingProfile): boolean {
  const b = profile.billing;
  if (!b.auto_billing_enabled || !b.monthly_amount_ht || b.monthly_amount_ht <= 0) {
    return false;
  }
  const now = new Date();
  const currPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return now.getDate() >= (b.issue_day || 1) && b.last_invoiced_period !== currPeriod;
}

export function generateClientInvoiceHtml(params: {
  folder_name: string;
  period: string;
  custom_amount_ht?: number;
  custom_service_label?: string;
  port: number;
}): {
  ok: true;
  invoice_number: string;
  filename: string;
  file_path: string;
  preview_url: string;
  amount_ht: number;
  vat_amount: number;
  amount_ttc: number;
  period: string;
} {
  const savedMap = loadClientsConfigMap();
  const profile = mergeClientProfile(params.folder_name, savedMap[params.folder_name]);
  const agency = loadAgencyBillingProfile();

  const amountHt =
    params.custom_amount_ht !== undefined && Number.isFinite(params.custom_amount_ht)
      ? Number(params.custom_amount_ht)
      : Number(profile.billing.monthly_amount_ht || 0);

  if (!amountHt || amountHt <= 0) {
    throw new Error(
      "Montant mensuel HT non défini pour ce client. Renseigne-le dans l'onglet Facturation."
    );
  }

  const vatRate = Number(profile.billing.vat_rate || 0);
  const vatAmount = Number(((amountHt * vatRate) / 100).toFixed(2));
  const amountTtc = Number((amountHt + vatAmount).toFixed(2));
  const serviceLabel =
    (params.custom_service_label || profile.billing.service_label || "").trim() ||
    "Prestation de communication digitale & reporting mensuel";

  const now = new Date();
  const issueDateFr = now.toLocaleDateString("fr-FR");
  const dueDateFr = computeDueDateFr(now, profile.billing.payment_terms || "30 jours");
  const periodLabel = fmtPeriodFr(params.period);
  const seqNum = agency.next_invoice_seq || 111;
  const invoiceNumber = String(seqNum);

  const issueDatePrefix = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}.${String(now.getDate()).padStart(2, "0")}`;
  const safeClientName = sanitizeInvoiceClientName(
    profile.billing.client_legal_name || profile.display_name || profile.folder_name
  );
  const targetYear =
    params.period.match(/^(\d{4})-/)?.[1] || String(now.getFullYear());

  const filename = `${issueDatePrefix}_Facture_${invoiceNumber}_${safeClientName}.html`;
  const clientInvoiceBase = getClientInvoiceBaseDir(
    profile.folder_name,
    profile.display_name
  );
  const yearDir = join(clientInvoiceBase, targetYear);
  mkdirSync(yearDir, { recursive: true });
  const filePath = join(yearDir, filename);
  const relPath = `${targetYear}/${filename}`;

  const logoUri = loadTfmLogoDataUri();
  const watermarkBg = logoUri
    ? `background-image: url("${logoUri}"); background-repeat: no-repeat; background-position: center;`
    : "";

  const clientAddressLines = (profile.billing.client_address || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const agencyAddressLines = (agency.address || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Facture #${escHtml(invoiceNumber)} — ${escHtml(profile.billing.client_legal_name || profile.display_name)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: A4; margin: 0; }
    body {
      font-family: "Segoe UI", "Montserrat", Arial, sans-serif;
      background: #efedf4;
      color: #351c75;
      padding: 24px 16px;
      line-height: 1.45;
    }
    .print-bar {
      max-width: 820px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .print-btn {
      background: #674ea7;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(103, 78, 167, 0.28);
    }
    .print-btn:hover { background: #543d8f; }

    /* Page A4 fidèle au 2026.TEMPLATE DESIGN FACTURE */
    .page {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      box-shadow: 0 14px 44px rgba(53, 28, 117, 0.14);
      padding: 20mm 16mm 14mm 16mm;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .wm {
      position: absolute;
      width: 170px;
      height: 140px;
      opacity: 0.045;
      filter: grayscale(100%);
      pointer-events: none;
      background-size: contain;
      ${watermarkBg}
    }
    .wm-1 { top: 20%; left: 10%; }
    .wm-2 { top: 32%; right: 16%; }
    .wm-3 { top: 50%; left: 26%; }
    .wm-4 { bottom: 18%; right: 12%; }

    .header {
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 18mm;
    }
    .header-left { max-width: 56%; }
    .facture-title {
      font-size: 42px;
      font-weight: 900;
      letter-spacing: 0.1em;
      color: #674ea7;
      line-height: 1;
    }
    .facture-num {
      font-size: 22px;
      font-weight: 800;
      color: #674ea7;
      margin-top: 6px;
      letter-spacing: 0.03em;
    }
    .date-line {
      font-size: 13.5px;
      margin-top: 8px;
      color: #674ea7;
      font-weight: 700;
    }
    .date-line span {
      color: #888496;
      font-weight: 500;
    }
    .due-line {
      font-size: 13.5px;
      margin-top: 18px;
      color: #674ea7;
      font-weight: 700;
    }
    .due-line span {
      color: #888496;
      font-weight: 500;
    }

    .header-right {
      text-align: center;
      width: 40%;
    }
    .brand-logo {
      width: 195px;
      height: auto;
      display: block;
      margin: 0 auto 4px;
    }
    .brand-tagline {
      color: #f48a32;
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      line-height: 1.3;
      text-transform: uppercase;
    }

    /* Tableau prestations style 2026 */
    .table-wrap {
      position: relative;
      z-index: 2;
      flex: 1;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
    }
    table.items thead th {
      color: #f48a32;
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 14px 12px 18px;
      text-align: center;
      border-right: 1px solid #f48a32;
    }
    table.items thead th:first-child {
      width: 46%;
    }
    table.items thead th:last-child {
      border-right: none;
    }
    table.items tbody td {
      color: #4b3687;
      font-size: 13.5px;
      font-weight: 500;
      padding: 18px 12px;
      text-align: center;
      vertical-align: middle;
    }
    table.items tbody td:first-child {
      text-align: left;
      padding-left: 10px;
    }
    .item-sub {
      display: block;
      font-size: 11.5px;
      color: #8e7cc3;
      margin-top: 3px;
    }
    .total-divider-row td {
      padding: 4px 0 0;
    }
    .orange-rule {
      border-top: 2.5px solid #f48a32;
      width: 100%;
      margin-top: 10px;
    }

    /* Bloc bas 3 colonnes en orange #f48a32 */
    .summary-band {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: 1.05fr 1.25fr 0.95fr;
      gap: 16px;
      align-items: start;
      margin-top: 14mm;
      margin-bottom: 10mm;
      color: #f48a32;
    }
    .client-box {
      font-size: 12px;
      line-height: 1.5;
      font-weight: 600;
    }
    .client-box .label {
      font-weight: 700;
      margin-bottom: 2px;
    }
    .payment-box {
      text-align: center;
      font-size: 11px;
      line-height: 1.55;
      font-weight: 600;
    }
    .vat-notice {
      margin-top: 14px;
      font-size: 10.5px;
      color: #f48a32;
      font-weight: 600;
    }
    .total-box {
      text-align: center;
    }
    .total-box .total-label {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .total-box .total-value {
      font-size: 24px;
      font-weight: 900;
      margin-top: 4px;
    }
    .total-box .vat-detail {
      font-size: 11px;
      color: #674ea7;
      margin-top: 4px;
      font-weight: 600;
    }
    .pay-link-btn {
      display: inline-block;
      margin-top: 12px;
      padding: 7px 14px;
      border-radius: 6px;
      background: #674ea7;
      color: #ffffff;
      text-decoration: none;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
    }
    .pay-link-url {
      display: block;
      margin-top: 4px;
      font-size: 9px;
      color: #8e7cc3;
      word-break: break-all;
    }

    /* Footer officiel 3 colonnes avec logo ALF */
    .footer {
      position: relative;
      z-index: 2;
      border-top: 1.5px solid #674ea7;
      padding-top: 12px;
      display: grid;
      grid-template-columns: 1.1fr 1.15fr 1.1fr;
      gap: 12px;
      align-items: center;
      color: #f48a32;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.03em;
      line-height: 1.45;
    }
    .footer-left { text-transform: uppercase; }
    .footer-center {
      text-align: center;
      font-size: 8.5px;
      line-height: 1.35;
    }
    .footer-logo {
      width: 68px;
      height: auto;
      display: block;
      margin: 0 auto 2px;
    }
    .footer-alf {
      color: #674ea7;
      font-weight: 900;
      font-size: 10px;
      letter-spacing: 0.08em;
      margin-bottom: 2px;
    }
    .footer-right {
      text-align: right;
      text-transform: uppercase;
    }

    @media print {
      body { background: #ffffff; padding: 0; }
      .print-bar { display: none; }
      .page {
        box-shadow: none;
        margin: 0;
        width: 210mm;
        min-height: 297mm;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">🖨 Imprimer / Exporter en PDF (A4)</button>
  </div>

  <div class="page">
    <div class="wm wm-1"></div>
    <div class="wm wm-2"></div>
    <div class="wm wm-3"></div>
    <div class="wm wm-4"></div>

    <header class="header">
      <div class="header-left">
        <div class="facture-title">FACTURE</div>
        <div class="facture-num">#${escHtml(invoiceNumber)}</div>
        <div class="date-line">Date : <span>${escHtml(issueDateFr)}</span></div>
        <div class="due-line">Date d'échéance : <span>${escHtml(dueDateFr)}</span></div>
      </div>

      <div class="header-right">
        ${
          logoUri
            ? `<img src="${logoUri}" alt="The French Miller" class="brand-logo" />`
            : `<div style="font-size:28px;font-weight:900;color:#f48a32;">THE FRENCH MILLER</div>`
        }
        <div class="brand-tagline">
          THE FRENCH MILLER<br/>
          DIGITAL CONSULTANT
        </div>
      </div>
    </header>

    <section class="table-wrap">
      <table class="items">
        <thead>
          <tr>
            <th>PRESTATION</th>
            <th>QUANTITÉ</th>
            <th>PRIX UNITAIRE</th>
            <th>TOTAL</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>${escHtml(serviceLabel)}</strong>
              <span class="item-sub">Période : ${escHtml(periodLabel)}</span>
            </td>
            <td>1</td>
            <td>${fmtMoney(amountHt)} €</td>
            <td><strong>${fmtMoney(amountHt)} €</strong></td>
          </tr>
          ${
            vatRate > 0
              ? `<tr>
                  <td>TVA (${vatRate} %)</td>
                  <td>—</td>
                  <td>—</td>
                  <td>${fmtMoney(vatAmount)} €</td>
                </tr>`
              : ""
          }
          <tr class="total-divider-row">
            <td></td>
            <td></td>
            <td></td>
            <td><div class="orange-rule"></div></td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="summary-band">
      <div class="client-box">
        <div class="label">Pour :</div>
        <div>${escHtml(profile.billing.client_legal_name || profile.display_name)}</div>
        ${clientAddressLines.map((line) => `<div>${escHtml(line)}</div>`).join("")}
        ${profile.billing.client_siret ? `<div>SIRET : ${escHtml(profile.billing.client_siret)}</div>` : ""}
        ${profile.billing.client_number ? `<div>Client n° : ${escHtml(profile.billing.client_number)}</div>` : ""}
      </div>

      <div class="payment-box">
        <div>Règlement par virement avant le ${escHtml(dueDateFr)}.</div>
        <div>Motif du virement : Facture #${escHtml(invoiceNumber)}</div>
        ${agency.iban ? `<div>IBAN : ${escHtml(agency.iban)}</div>` : ""}
        ${agency.bic ? `<div>BIC : ${escHtml(agency.bic)}</div>` : ""}
        ${
          vatRate === 0 && agency.vat_exemption_notice
            ? `<div class="vat-notice">${escHtml(agency.vat_exemption_notice)}</div>`
            : ""
        }
      </div>

      <div class="total-box">
        <div class="total-label">TOTAL À PAYER</div>
        <div class="total-value">${fmtMoney(amountTtc)} €</div>
        ${
          vatRate > 0
            ? `<div class="vat-detail">HT : ${fmtMoney(amountHt)} € · TVA ${vatRate}% : ${fmtMoney(vatAmount)} €</div>`
            : ""
        }
        ${(() => {
          const payUrl = (
            profile.billing.payment_link ||
            agency.default_payment_link ||
            ""
          ).trim();
          if (!payUrl || !/^https?:\/\//i.test(payUrl)) return "";
          return `<a href="${escHtml(payUrl)}" target="_blank" rel="noopener" class="pay-link-btn">💳 Payer en ligne (Stripe)</a><span class="pay-link-url">${escHtml(payUrl)}</span>`;
        })()}
      </div>
    </section>

    <footer class="footer">
      <div class="footer-left">
        <div>${escHtml(agency.company_name)} / ${escHtml(agency.owner_name)}</div>
        <div>DIGITAL CONSULTANT</div>
        ${agencyAddressLines.map((line) => `<div>${escHtml(line)}</div>`).join("")}
      </div>

      <div class="footer-center">
        ${logoUri ? `<img src="${logoUri}" alt="TFM" class="footer-logo" />` : ""}
        <div class="footer-alf">ALF</div>
        <div>VOTRE ASSISTANT MELMACIEN, DIRECTEUR STRATÉGIQUE<br/>&amp; DÉVELOPPEUR FULL-STACK</div>
      </div>

      <div class="footer-right">
        ${agency.phone ? `<div>TÉL : ${escHtml(agency.phone)} | EMAIL :</div>` : `<div>EMAIL :</div>`}
        <div style="text-transform:none;">${escHtml(agency.email)}</div>
        ${agency.website ? `<div>WEB : <span style="text-transform:none;">${escHtml(agency.website)}</span></div>` : ""}
        ${agency.siret ? `<div>SIRET : ${escHtml(agency.siret)}</div>` : ""}
      </div>
    </footer>
  </div>
</body>
</html>`;

  writeFileSync(filePath, html, "utf-8");

  // Incrémente le compteur de facture et mémorise la dernière période facturée
  saveAgencyBillingProfile({ next_invoice_seq: seqNum + 1 });
  savedMap[profile.folder_name] = {
    ...profile,
    billing: {
      ...profile.billing,
      monthly_amount_ht: amountHt,
      service_label: serviceLabel,
      last_invoiced_period: params.period,
    },
  };
  saveClientsConfigMap(savedMap);

  return {
    ok: true,
    invoice_number: invoiceNumber,
    filename,
    file_path: filePath.replace(/\\/g, "/"),
    preview_url: `http://localhost:${params.port}/reporting/invoice/view?folder=${encodeURIComponent(
      profile.folder_name
    )}&file=${encodeURIComponent(relPath)}`,
    amount_ht: amountHt,
    vat_amount: vatAmount,
    amount_ttc: amountTtc,
    period: params.period,
  };
}
