// Client API pour parler à l'orchestrateur (server/index.ts)
import type {
  AlfMode,
  AutostartStatus,
  CrmOverview,
  GoogleWorkspaceStatus,
  RadarStatus,
  SocialSignalRecord,
} from "./types";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) || "http://localhost:3001";

// --- Types (miroir de server/types.ts) ---

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
  serverId: string;
  domain: string;
}

export interface Action {
  toolName: string;
  serverId: string;
  args: Record<string, unknown>;
  result: string;
  timestamp: number;
}

export interface PendingAction {
  id: string;
  toolName: string;
  serverId: string;
  args: Record<string, unknown>;
  createdAt: number;
  callId?: string;
}

export interface ChatResponse {
  conversationId: string;
  mode?: AlfMode;
  response: string;
  actions: Action[];
  pendingActions?: PendingAction[];
  error?: string;
}

export interface ServerStatus {
  id: string;
  connected: boolean;
  toolCount: number;
  error?: string;
}

export interface StatusResponse {
  servers: ServerStatus[];
  totalTools: number;
  hasApiKey?: boolean;
  demoMode?: boolean;
}

export interface ToolsResponse {
  all: ToolDefinition[];
  byDomain: Record<string, ToolDefinition[]>;
}

// --- Fonctions ---

export async function getStatus(): Promise<StatusResponse> {
  const res = await fetch(`${API_BASE}/status`);
  if (!res.ok) throw new Error(`Erreur status: ${res.status}`);
  return res.json();
}

export async function getMemory(): Promise<{ memory: string }> {
  const res = await fetch(`${API_BASE}/memory`);
  if (!res.ok) throw new Error(`Erreur mémoire: ${res.status}`);
  return res.json();
}

export async function saveMemory(memory: string): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE}/memory`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ memory }),
  });
  if (!res.ok) throw new Error(`Erreur sauvegarde mémoire: ${res.status}`);
  return res.json();
}

export async function appendMemoryNote(
  note: string,
  categorie: "journal" | "directives" | "ecosysteme" | "jalons" = "journal"
): Promise<{ ok: boolean; duplicate: boolean; entry: string; memory: string }> {
  const res = await fetch(`${API_BASE}/memory/append`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note, categorie }),
  });
  if (!res.ok) throw new Error(`Erreur ajout mémoire: ${res.status}`);
  return res.json();
}

export async function setApiKey(apiKey: string): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE}/api-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ apiKey }),
  });
  if (!res.ok) throw new Error(`Erreur configuration clé: ${res.status}`);
  return res.json();
}

export async function toggleDemoMode(demo?: boolean): Promise<{ demoMode: boolean }> {
  const res = await fetch(`${API_BASE}/toggle-demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demo }),
  });
  if (!res.ok) throw new Error(`Erreur bascule démo: ${res.status}`);
  return res.json();
}

export async function getTools(): Promise<ToolsResponse> {
  const res = await fetch(`${API_BASE}/tools`);
  if (!res.ok) throw new Error(`Erreur tools: ${res.status}`);
  return res.json();
}

export async function sendMessage(
  prompt: string,
  conversationId?: string,
  mode: AlfMode = "general"
): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, conversationId, mode }),
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Erreur chat (${res.status}): ${errorBody}`);
  }
  return res.json();
}

export async function resetConversation(conversationId: string): Promise<void> {
  await fetch(`${API_BASE}/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId }),
  });
}

export async function transcribeAudio(
  base64: string,
  mimeType: string
): Promise<{ text: string; error?: string }> {
  const res = await fetch(`${API_BASE}/transcribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audio: base64, mimeType }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    return {
      text: "",
      error: `Erreur transcription (${res.status}): ${errorBody}`,
    };
  }

  return res.json();
}

export async function executeAction(
  toolName: string,
  args: Record<string, unknown>,
  pendingId?: string,
  conversationId?: string
): Promise<{ result: string; error?: string; alreadyExecuted?: boolean }> {
  const res = await fetch(`${API_BASE}/execute-action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toolName, args, pendingId, conversationId }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    return {
      result: "",
      error: `Erreur exécution (${res.status}): ${errorBody}`,
    };
  }

  return res.json();
}

export async function rejectAction(
  pendingId: string,
  conversationId?: string,
  reason?: string
): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE}/reject-action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pendingId, conversationId, reason }),
  });
  if (!res.ok) throw new Error(`Erreur annulation (${res.status})`);
  return res.json();
}

export async function speakText(
  text: string,
  signal?: AbortSignal,
  voice?: string
): Promise<Blob> {
  const res = await fetch(`${API_BASE}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, ...(voice ? { voice } : {}) }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Erreur speak (${res.status})`);
  }

  return res.blob();
}

export async function getCrmOverview(): Promise<CrmOverview> {
  const res = await fetch(`${API_BASE}/crm/overview`);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur CRM (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function syncCrmImap(
  compte = "thefrenchmiller",
  days_back = 30
): Promise<{
  checked_prospects: number;
  sent_detected: Array<{ name: string; email: string; subject: string }>;
  replies_detected: Array<{ name: string; email: string; subject: string }>;
  message?: string;
}> {
  const res = await fetch(`${API_BASE}/crm/sync-imap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ compte, days_back }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur sync IMAP (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function upsertCrmProspect(
  payload: Record<string, unknown>
): Promise<{ action: string; prospect: unknown }> {
  const res = await fetch(`${API_BASE}/crm/prospect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur prospect (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function upsertCrmDossier(
  payload: Record<string, unknown>
): Promise<{ action: string; dossier: unknown }> {
  const res = await fetch(`${API_BASE}/crm/dossier`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur dossier (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function getRadarStatus(): Promise<RadarStatus> {
  const res = await fetch(`${API_BASE}/radar/status`);
  if (!res.ok) throw new Error(`Erreur radar status (${res.status})`);
  return res.json();
}

export async function getRadarSignals(
  status = "NEW"
): Promise<{ signals: SocialSignalRecord[] }> {
  const res = await fetch(
    `${API_BASE}/radar/signals?status=${encodeURIComponent(status)}`
  );
  if (!res.ok) throw new Error(`Erreur radar signals (${res.status})`);
  return res.json();
}

export async function runRadarNow(segment = "ALL"): Promise<{
  ok?: boolean;
  skipped?: boolean;
  reason?: string;
  new_signals?: number;
  new_prospects?: number;
  summary?: string;
}> {
  const res = await fetch(`${API_BASE}/radar/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ segment, only_if_not_run_today: false }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur veille (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function dismissRadarSignal(id: number): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE}/radar/signals/${id}/dismiss`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`Erreur dismiss (${res.status})`);
  return res.json();
}

export async function getAutostartStatus(): Promise<AutostartStatus> {
  const res = await fetch(`${API_BASE}/system/autostart`);
  if (!res.ok) throw new Error(`Erreur autostart (${res.status})`);
  return res.json();
}

export async function setAutostartEnabled(
  enabled: boolean
): Promise<{ ok: boolean; enabled: boolean; error?: string }> {
  const res = await fetch(`${API_BASE}/system/autostart`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur autostart (${res.status})`);
  }
  return data;
}

export async function getGoogleWorkspaceStatus(): Promise<GoogleWorkspaceStatus> {
  const res = await fetch(`${API_BASE}/google/status`);
  if (!res.ok) throw new Error(`Erreur Google status (${res.status})`);
  return res.json();
}

export async function getGoogleOAuthUrl(): Promise<{ authUrl: string }> {
  const res = await fetch(`${API_BASE}/google/oauth/url`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Erreur Google OAuth (${res.status})`);
  return data;
}

/**
 * Ouvre une URL http(s) dans le navigateur système par défaut.
 * Indispensable dans Tauri v2 WebView2 où window.open et target="_blank" sont bloqués.
 */
export async function openExternalUrl(url: string): Promise<void> {
  try {
    const res = await fetch(`${API_BASE}/system/open-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (res.ok) return;
  } catch {
    // fallback navigateur classique
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export interface ReportingClientReport {
  id: number;
  period: string;
  title: string;
  preview_url: string;
  created_at: string;
}

export interface ClientTemplateItem {
  id: string;
  name: string;
  channel: string;
  structure: string;
}

export interface ClientInvoiceItem {
  filename: string;
  file_path: string;
  created_at: string;
  preview_url: string;
}

export interface AgencyBillingProfile {
  company_name: string;
  owner_name: string;
  phone?: string;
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

export interface ReportingClientItem {
  folder_name: string;
  display_name: string;
  sector: string;
  platforms: string[];
  followers: {
    facebook?: number | null;
    instagram?: number | null;
    tiktok?: number | null;
    youtube?: number | null;
  };
  notes: string;
  semantic_field: {
    tone: string;
    keywords: string;
    avoid: string;
  };
  communication: {
    contact_name: string;
    contact_email: string;
    contact_phone: string;
    preferred_channel: string;
    cadence: string;
  };
  templates: ClientTemplateItem[];
  billing: {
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
  };
  reporting_dir: string;
  admin_dir: string;
  archived?: boolean;
  reporting_dir_exists: boolean;
  pending_csv_count: number;
  pending_csv_files: string[];
  monthly_folders: string[];
  billing_due: boolean;
  invoices: ClientInvoiceItem[];
  reports: ReportingClientReport[];
}

export async function getReportingClients(): Promise<{
  clients_root: string;
  agency_billing: AgencyBillingProfile;
  clients: ReportingClientItem[];
}> {
  const res = await fetch(`${API_BASE}/reporting/clients`);
  if (!res.ok) throw new Error(`Erreur chargement clients (${res.status})`);
  return res.json();
}

export async function saveReportingClient(
  payload: Partial<ReportingClientItem> & {
    display_name: string;
    create_folder?: boolean;
  }
): Promise<{ ok: boolean; client: ReportingClientItem }> {
  const res = await fetch(`${API_BASE}/reporting/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur sauvegarde client (${res.status})`);
  }
  return data;
}

export async function setReportingClientArchivedApi(
  folderName: string,
  archived: boolean
): Promise<{ ok: boolean; client: ReportingClientItem }> {
  const res = await fetch(`${API_BASE}/reporting/clients/${encodeURIComponent(folderName)}/archive`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ archived }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur archivage client (${res.status})`);
  }
  return data;
}

export async function saveAgencyBilling(
  payload: Partial<AgencyBillingProfile>
): Promise<{ ok: boolean; agency_billing: AgencyBillingProfile }> {
  const res = await fetch(`${API_BASE}/reporting/agency-billing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur sauvegarde émetteur (${res.status})`);
  }
  return data;
}

export async function generateClientInvoice(payload: {
  folder_name: string;
  period: string;
  custom_amount_ht?: number;
  custom_service_label?: string;
}): Promise<{
  ok: boolean;
  invoice_number: string;
  filename: string;
  file_path: string;
  preview_url: string;
  amount_ht: number;
  vat_amount: number;
  amount_ttc: number;
  period: string;
}> {
  const res = await fetch(`${API_BASE}/reporting/clients/invoice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur génération facture (${res.status})`);
  }
  return data;
}

export async function openLocalFolder(folderPath: string): Promise<void> {
  const res = await fetch(`${API_BASE}/system/open-folder`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: folderPath }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Impossible d'ouvrir le dossier (${res.status})`);
  }
}

export interface HardwareTelemetry {
  platform: string;
  cpuModel: string;
  cpuCores: number;
  ramTotalGb: number;
  ramFreeGb: number;
  gpuName: string;
  vramGb: number | null;
  tier: "ultra" | "full" | "mid" | "hybrid";
  recommendation: string;
  detectedAt: string;
}

export interface LocalLlmProbeResult {
  reachable: boolean;
  provider: "ollama" | "openai-compatible" | "none";
  baseUrl: string;
  models: string[];
  error?: string;
}

export interface LlmConfigResponse {
  provider: "gemini" | "local";
  demoMode: boolean;
  hasGeminiKey: boolean;
  localBaseUrl: string;
  localModel: string;
  probe: LocalLlmProbeResult;
}

export async function getHardwareTelemetry(refresh = false): Promise<HardwareTelemetry> {
  const res = await fetch(`${API_BASE}/system/hardware${refresh ? "?refresh=1" : ""}`);
  if (!res.ok) throw new Error(`Erreur télémétrie hardware (${res.status})`);
  return res.json();
}

export async function getLlmConfig(baseUrl?: string): Promise<LlmConfigResponse> {
  const q = baseUrl ? `?baseUrl=${encodeURIComponent(baseUrl)}` : "";
  const res = await fetch(`${API_BASE}/llm/config${q}`);
  if (!res.ok) throw new Error(`Erreur config LLM (${res.status})`);
  return res.json();
}

export async function setLlmConfig(payload: {
  provider: "gemini" | "local";
  localBaseUrl?: string;
  localModel?: string;
}): Promise<{
  ok: boolean;
  provider: "gemini" | "local";
  localBaseUrl: string;
  localModel: string;
  demoMode?: boolean;
  probe?: LocalLlmProbeResult;
}> {
  const res = await fetch(`${API_BASE}/llm/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Erreur bascule moteur IA (${res.status})`);
  }
  return data;
}

// --- Social Planner (Client & Communication) ---
export type SocialNetwork = "Instagram" | "Facebook" | "LinkedIn" | "TikTok";
export type SocialStatus = "Idée" | "Brouillon" | "À valider" | "Validé" | "Publié";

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

export interface SocialPlan {
  version: number;
  client: { slug: string; name: string; folder: string };
  profile: {
    secteur: string;
    cible: string;
    ton: string;
    piliers: string[];
    problematiques: string[];
    cta: string;
    interdits: string[];
  };
  posts: SocialPost[];
  updatedAt: string;
}

export async function getSocialPlanApi(clientFolderName: string): Promise<{ plan: SocialPlan; planPath: string }> {
  const res = await fetch(`${API_BASE}/social-planner/clients/${encodeURIComponent(clientFolderName)}/plan`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur chargement planning social");
  return res.json();
}

export async function generateSocialPlanApi(
  clientFolderName: string,
  payload: { topics?: string[]; startDate?: string; cadenceDays?: number; replaceExisting?: boolean }
): Promise<{ plan: SocialPlan; createdCount: number }> {
  const res = await fetch(`${API_BASE}/social-planner/clients/${encodeURIComponent(clientFolderName)}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur génération planning");
  return res.json();
}

export async function upsertSocialPostApi(
  clientFolderName: string,
  post: Partial<SocialPost>
): Promise<{ plan: SocialPlan; post: SocialPost }> {
  const res = await fetch(`${API_BASE}/social-planner/clients/${encodeURIComponent(clientFolderName)}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(post),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur sauvegarde publication");
  return res.json();
}

export async function deleteSocialPostApi(
  clientFolderName: string,
  postId: string
): Promise<{ plan: SocialPlan }> {
  const res = await fetch(
    `${API_BASE}/social-planner/clients/${encodeURIComponent(clientFolderName)}/posts/${encodeURIComponent(postId)}`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur suppression publication");
  return res.json();
}

export async function importSocialPostsCsvApi(
  clientFolderName: string,
  csv: string,
  opts?: { defaultNetwork?: SocialNetwork; defaultStatus?: SocialStatus }
): Promise<{ plan: SocialPlan; imported: number; updated: number; skipped: number; total: number }> {
  const res = await fetch(
    `${API_BASE}/social-planner/clients/${encodeURIComponent(clientFolderName)}/import-csv`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv, ...(opts || {}) }),
    }
  );
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Échec import CSV publications.");
  return res.json();
}

// --- Paramètres Prospection & Liens sociaux prospects ---
export interface ProspectionConfig {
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

export interface ProspectSocialLinks {
  instagramUrl?: string;
  facebookUrl?: string;
}

export async function getProspectionConfigApi(): Promise<{ config: ProspectionConfig; activeProfileId: string; profiles: ProspectionConfig[] }> {
  const res = await fetch(`${API_BASE}/crm/prospection-config`);
  if (!res.ok) throw new Error("Impossible de charger la configuration de prospection.");
  return res.json();
}

export async function saveProspectionConfigApi(
  patch: Partial<ProspectionConfig>
): Promise<{ ok: boolean; config: ProspectionConfig; activeProfileId: string; profiles: ProspectionConfig[] }> {
  const res = await fetch(`${API_BASE}/crm/prospection-config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Impossible de sauvegarder la configuration de prospection.");
  return res.json();
}

export async function analyzeProspectionTargetsApi(
  config?: Partial<ProspectionConfig>
): Promise<{ ok: boolean; provider?: string; model?: string; analysis?: string; error?: string }> {
  const res = await fetch(`${API_BASE}/crm/prospection-analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config || {}),
  });
  return res.json();
}

export async function getProspectLinksApi(): Promise<{ links: Record<string, ProspectSocialLinks> }> {
  const res = await fetch(`${API_BASE}/crm/prospect-links`);
  if (!res.ok) return { links: {} };
  return res.json();
}

export async function saveProspectLinksApi(
  id: number | string,
  links: ProspectSocialLinks
): Promise<{ ok: boolean; links: Record<string, ProspectSocialLinks> }> {
  const res = await fetch(`${API_BASE}/crm/prospect-links/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(links),
  });
  return res.json();
}

export async function selectActiveProspectionProfileApi(
  id: string
): Promise<{ ok: boolean; config: ProspectionConfig; activeProfileId: string; profiles: ProspectionConfig[] }> {
  const res = await fetch(`${API_BASE}/crm/prospection-config/active`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) throw new Error("Impossible d'activer ce profil.");
  return res.json();
}

export async function deleteProspectionProfileApi(
  id: string
): Promise<{ ok: boolean; config: ProspectionConfig; activeProfileId: string; profiles: ProspectionConfig[] }> {
  const res = await fetch(`${API_BASE}/crm/prospection-config/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Suppression impossible.");
  return res.json();
}

// --- Relations Presse ---
export const PRESS_CIRCLES = [
  "Presse Papier Specialisee",
  "Presse Generaliste & Culturelle",
  "Fanzine & Presse Underground",
  "Radio & Webradio Specialisee",
  "Radio Generaliste & Publique",
  "Radio Locale & Specialisee",
  "Radio Campus / Universite",
  "Reseau Ferarock",
  "Television Regionale TNT",
  "Media Francophone",
  "Webzine Specialise",
  "Webzine & WebTV",
  "WebTV & YouTube",
  "Podcast & Emission",
  "Streamer & Chaine Twitch",
  "Influenceur & Reseaux",
  "Plateforme & Curateur Playlists",
  "Reseau Professionnel & SMAC",
  "Bar Rock Metal & Lieu Hybride",
  "Disquaire & Distribution Physique",
  "Marque & Brasserie Rock Metal",
] as const;

export type PressCircle = (typeof PRESS_CIRCLES)[number];
export type PressCampaignType = "musique" | "tournee" | "festival" | "corporate";
export type PressSupportFormat = "Le Diagnostic" | "La Mission" | "Le Fil Rouge";
export type PressPole = "Culture & Musique" | "Missions Atypiques" | "Entreprises & Indépendants";
export type PressVisualUsed = "Photo promo" | "Pochette" | "Vidéo" | "Aucun";
export type PressEditionType = "Online" | "Print" | "Print + Online" | "Audio / Vidéo";
export type PressTone = "Positif" | "Neutre" | "Négatif";
export type PressClippingFormat =
  | "Article"
  | "Interview"
  | "Portrait"
  | "Avant-papier"
  | "Chronique"
  | "Radio"
  | "Playlist"
  | "Vidéo / Social"
  | "Brève";
export type GeoPresenceStatus = "Non testé" | "Non" | "En progression" | "Oui";
export type PressEmailAccount = "thefrenchmiller" | "wearerockmetal" | "yahoo";
export type PressEmailMode = "draft" | "smtp";
export type PitchStatus = "À cibler" | "Brouillon" | "Pitché" | "Relancé" | "Intéressé" | "Publié" | "Décliné";

export interface PressEmailLog {
  id: string;
  contactId: string;
  media: string;
  recipient: string;
  cc?: string;
  account: PressEmailAccount;
  mode: PressEmailMode;
  subject: string;
  status: "ok" | "error";
  detail: string;
  sentAt: string;
}

export interface PressEmailAccountInfo {
  id: PressEmailAccount;
  label: string;
  address: string;
  configured: boolean;
}

export interface PressContact {
  id: string;
  category: string;
  media: string;
  support: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  circle: PressCircle;
  role: string;
  specialty: string;
  city: string;
  socialUrl: string;
  notes: string;
  updatedAt: string;
}

export interface PressMilestone {
  id: string;
  offsetLabel: string;
  date: string;
  title: string;
  detail: string;
  done: boolean;
}

export interface PressDeliverable {
  id: string;
  kind: "communique" | "epk" | "bio" | "pitch";
  templateType: PressCampaignType;
  title: string;
  content: string;
  updatedAt: string;
}

export interface PressClipping {
  id: string;
  media: string;
  circle: PressCircle;
  title: string;
  format: PressClippingFormat;
  edition: PressEditionType;
  url: string;
  publishedAt: string;
  quote: string;
  tone: PressTone;
  visualUsed: PressVisualUsed;
  keyMessages: Array<"M1" | "M2" | "M3">;
  spontaneous: boolean;
  reach?: number;
  interactions?: number;
  notes?: string;
}

export interface PressReportData {
  periodStart: string;
  periodEnd: string;
  supportFormat: PressSupportFormat;
  pole: PressPole;
  objective1: string;
  objective2: string;
  objective3: string;
  executiveSummary: string;
  targetContacts: number;
  targetClippings: number;
  targetPositiveVisualPct: number;
  targetClicks: number;
  targetBusinessGoal: string;
  keyMessage1: string;
  keyMessage2: string;
  keyMessage3: string;
  editorialLayoutNotes: string;
  printCheckNotes: string;
  spontaneousNotes: string;
  tearSheetsArchiveUrl: string;
  mediaLogosForEpk: string;
  socialReuseNotes: string;
  uniqueVisitors: string;
  visitorsTrend: string;
  referredClicks: string;
  ctrPct: string;
  bounceRatePct: string;
  conversionRatePct: string;
  shortVideoEngagement: string;
  businessSignals: string;
  geoQueries: string;
  geoPresenceStatus: GeoPresenceStatus;
  geoPresenceNotes: string;
  geoAuthoritySources: string;
  communityToneNotes: string;
  moderationSlaNotes: string;
  weakSignalsNotes: string;
  methodologyScope: string;
  measurementLimits: string;
  whatWorkedBest: string;
  nextStepsFollowup: string;
  nextStepsEpk: string;
  nextStepsRecycle: string;
}

export const PRESS_PRIORITIES = ["P1 - Haute", "P2 - Moyenne", "P3 - Basse"] as const;
export type PressPriority = (typeof PRESS_PRIORITIES)[number];

export const PRESS_EMAILING_STATUSES = [
  "Non contacté",
  "1er Mail Envoyé",
  "Relance 1 Effectuée",
  "Relance 2 Effectuée",
  "En Discussion",
  "Retombée Confirmée",
  "Refus / Sans suite",
] as const;
export type PressEmailingStatus = (typeof PRESS_EMAILING_STATUSES)[number];

export const PRESS_COVERAGE_TYPES = [
  "En attente",
  "Chronique d'album",
  "Interview",
  "Passage Radio",
  "Live Report",
  "Partage Réseaux",
  "Aucune",
] as const;
export type PressCoverageType = (typeof PRESS_COVERAGE_TYPES)[number];

export interface PressContactTracking {
  priority: PressPriority;
  status: PressEmailingStatus;
  dateFirstSent: string;
  dateFollowup1: string;
  dateFollowup2: string;
  coverageType: PressCoverageType;
  notes: string;
}

export interface RetroplanningPhase {
  id: string;
  title: string;
  color: string;
  actions: string[];
  startCol: number;
  endCol: number;
  milestoneLabel: string;
  milestoneCol: number;
  done?: boolean;
}

export interface RetroplanningLegendItem {
  id: string;
  label: string;
  color: string;
}

export interface RetroplanningBoard {
  title: string;
  subtitle: string;
  agencyName: string;
  agencySub: string;
  agencyLogoUrl: string;
  clientLogoUrl: string;
  formatLabel: string;
  durationLabel: string;
  clientLabel: string;
  ownerLabel: string;
  columns: string[];
  phases: RetroplanningPhase[];
  legend: RetroplanningLegendItem[];
  footerNote: string;
}

export interface PressEmailConfig {
  useHtmlMode: boolean;
  typeCampagne: string;
  tag: string;
  objetEmail: string;
  titrePrincipal: string;
  pitchCorps: string;
  imagePrincipaleUrl: string;
  bouton1Texte: string;
  bouton1Url: string;
  bouton2Texte: string;
  bouton2Url: string;
  encartTitre: string;
  encartLignes: string;
  galeriePhotosUrls: string;
}

export interface PressCampaign {
  id: string;
  clientName: string;
  projectName: string;
  type: PressCampaignType;
  targetDate: string;
  city: string;
  epkUrl: string;
  listeningUrl: string;
  pressContactName: string;
  pressContactEmail: string;
  pressContactPhone: string;
  milestones: PressMilestone[];
  retroBoard: RetroplanningBoard;
  pitchStatuses: Record<string, PitchStatus>;
  contactTracking: Record<string, PressContactTracking>;
  emailConfig: PressEmailConfig;
  deliverables: PressDeliverable[];
  clippings: PressClipping[];
  emailLogs: PressEmailLog[];
  report: PressReportData;
  updatedAt: string;
}

export interface PressStore {
  contacts: PressContact[];
  campaigns: PressCampaign[];
}

export interface PressAuditResult {
  score: number;
  wordCount: number;
  lineCount: number;
  warnings: string[];
  okChecks: string[];
}

export async function getPressStoreApi(): Promise<PressStore> {
  const res = await fetch(`${API_BASE}/press/store`);
  if (!res.ok) throw new Error("Impossible de charger l'espace Relations Presse.");
  return res.json();
}

export async function upsertPressContactApi(contact: Partial<PressContact>): Promise<PressStore> {
  const res = await fetch(`${API_BASE}/press/contacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contact),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur sauvegarde contact.");
  return res.json();
}

export async function deletePressContactApi(id: string): Promise<PressStore> {
  const res = await fetch(`${API_BASE}/press/contacts/${encodeURIComponent(id)}`, { method: "DELETE" });
  return res.json();
}

export async function upsertPressCampaignApi(
  campaign: Partial<PressCampaign>
): Promise<{ store: PressStore; campaign: PressCampaign }> {
  const res = await fetch(`${API_BASE}/press/campaigns`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(campaign),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur sauvegarde campagne.");
  return res.json();
}

export async function deletePressCampaignApi(id: string): Promise<PressStore> {
  const res = await fetch(`${API_BASE}/press/campaigns/${encodeURIComponent(id)}`, { method: "DELETE" });
  return res.json();
}

export async function generatePressDeliverableApi(
  campaignId: string,
  kind: PressDeliverable["kind"],
  templateType?: PressCampaignType
): Promise<{ store: PressStore; deliverable: PressDeliverable }> {
  const res = await fetch(`${API_BASE}/press/campaigns/${encodeURIComponent(campaignId)}/deliverables`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, templateType }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur génération livrable.");
  return res.json();
}

export async function auditPressTextApi(
  text: string,
  kind: PressDeliverable["kind"]
): Promise<PressAuditResult> {
  const res = await fetch(`${API_BASE}/press/audit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, kind }),
  });
  return res.json();
}

export async function importPressContactsCsvApi(csv: string): Promise<{
  imported: number;
  updated: number;
  skipped: number;
  total: number;
  store: PressStore;
}> {
  const res = await fetch(`${API_BASE}/press/contacts/import-csv`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ csv }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Échec import CSV.");
  return res.json();
}

export async function getPressEmailAccountsApi(): Promise<{ accounts: PressEmailAccountInfo[] }> {
  const res = await fetch(`${API_BASE}/press/email/accounts`);
  if (!res.ok) return { accounts: [] };
  return res.json();
}

export async function sendPressEmailBatchApi(
  campaignId: string,
  payload: {
    contactIds: string[];
    account: PressEmailAccount;
    mode: PressEmailMode;
    subjectTemplate: string;
    bodyTemplate: string;
    emailConfig?: PressEmailConfig;
    sendStage?: "first" | "followup1" | "followup2";
    ccSecondaryEmails?: boolean;
    markAsFollowup?: boolean;
  }
): Promise<{
  ok: boolean;
  sent: number;
  failed: number;
  skipped: number;
  results: PressEmailLog[];
  store: PressStore;
}> {
  const res = await fetch(`${API_BASE}/press/campaigns/${encodeURIComponent(campaignId)}/email-batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Échec de la salve d'emailing.");
  return res.json();
}

// --- v2.3.0 : Comptes, Équipe, PIN & RBAC ---
export type UserRole = "admin" | "manager" | "member";
export type AlfModuleId = "reporting" | "crm" | "press" | "colab" | "billing" | "settings";

export interface ProfileAiPersona {
  writing_style: string;
  formality: "tutoiement" | "vouvoiement" | "adaptatif";
  detail_level: "concis" | "equilibre" | "detaille";
  custom_instructions: string;
  signature: string;
}

export interface RoleCapabilities {
  manage_profiles: boolean;
  manage_license: boolean;
  manage_api_keys: boolean;
  manage_mcp_servers: boolean;
  access_billing_finance: boolean;
  bypass_draft_only: boolean;
}

export interface PublicProfile {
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
  role_label: string;
  active: boolean;
  has_pin: boolean;
  memory_file: string;
  capabilities: RoleCapabilities;
  permissions: {
    allowed_modules: string[];
    denied_tools: string[];
    granted_sensitive_tools: string[];
    force_human_validation: boolean;
  };
  created_at: string;
  updated_at: string;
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

export interface ProfilesState {
  initialized: boolean;
  active_profile_id: string | null;
  active_profile: PublicProfile | null;
  organization_brand: OrganizationBrand;
  profiles: PublicProfile[];
  modules: Array<{ id: AlfModuleId; label: string; description: string; adminOnly?: boolean }>;
}

export async function getProfilesStateApi(): Promise<ProfilesState> {
  const res = await fetch(`${API_BASE}/profiles`);
  if (!res.ok) throw new Error("Impossible de charger les comptes.");
  return res.json();
}

export async function initOwnerProfileApi(payload: {
  display_name: string;
  organization?: string;
  job_title?: string;
  pin: string;
}): Promise<{ ok: boolean; profile: PublicProfile; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/init-owner`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Initialisation impossible.");
  return res.json();
}

export async function switchProfileApi(
  profileId: string,
  pin = ""
): Promise<{ ok: boolean; profile: PublicProfile; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/switch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profileId, pin }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Bascule de compte refusée.");
  return res.json();
}

export async function createSubProfileApi(payload: {
  actorProfileId: string;
  actorPin: string;
  profile: {
    display_name: string;
    job_title?: string;
    role: "manager" | "member";
    pin?: string;
    allowed_modules: string[];
    granted_sensitive_tools?: string[];
  };
}): Promise<{ ok: boolean; profile: PublicProfile; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/sub`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Création collaborateur refusée.");
  return res.json();
}

export async function updateSubProfilePermissionsApi(
  targetId: string,
  payload: {
    actorProfileId: string;
    actorPin: string;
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
  }
): Promise<{ ok: boolean; profile: PublicProfile; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/${encodeURIComponent(targetId)}/permissions`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Mise à jour des permissions refusée.");
  return res.json();
}

export async function deleteSubProfileApi(
  targetId: string,
  actorProfileId: string,
  actorPin: string
): Promise<{ ok: boolean; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/${encodeURIComponent(targetId)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actorProfileId, actorPin }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Suppression refusée.");
  return res.json();
}

export async function updateOwnPersonalizationApi(payload: {
  profileId: string;
  pin?: string;
  patch: {
    display_name?: string;
    job_title?: string;
    new_pin?: string;
    ai_persona?: Partial<ProfileAiPersona>;
  };
}): Promise<{ ok: boolean; profile: PublicProfile; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Mise à jour du profil impossible.");
  return res.json();
}

export async function updateOrganizationBrandApi(payload: {
  actorProfileId: string;
  actorPin: string;
  brand: Partial<OrganizationBrand>;
}): Promise<{ ok: boolean; organization_brand: OrganizationBrand; state: ProfilesState }> {
  const res = await fetch(`${API_BASE}/profiles/brand`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Mise à jour de la charte refusée.");
  return res.json();
}
