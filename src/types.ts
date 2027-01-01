// Types locaux à l'interface React

export type AgentState = "idle" | "thinking" | "speaking" | "error";

export type AlfMode =
  | "general"
  | "editorial"
  | "prospection"
  | "dossiers"
  | "reporting"
  | "dev";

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

export interface ChatMessage {
  id: string;
  role: "user" | "agent";
  content: string;
  timestamp: number;
  actions?: Action[];
  pendingActions?: PendingAction[];
}

export type Domain =
  | "messagerie"
  | "code"
  | "reseaux-sociaux"
  | "wordpress"
  | "recherche"
  | "prospection"
  | "dossiers"
  | "reporting"
  | "google-workspace"
  | "general";

export interface ProspectRecord {
  id: number;
  name: string;
  company?: string | null;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  city?: string | null;
  segment: "musique" | "tpe_artisan" | "autre";
  source?: string | null;
  status:
    | "NEW"
    | "DRAFTED"
    | "SENT"
    | "REPLIED"
    | "MEETING"
    | "CLIENT"
    | "ARCHIVED"
    | "OPT_OUT";
  angle_notes?: string | null;
  followup_count: number;
  last_contact_at?: string | null;
  next_followup_at?: string | null;
  updated_at: string;
}

export interface DossierRecord {
  id: number;
  prospect_id?: number | null;
  client_name: string;
  title: string;
  offer_type?: string | null;
  status:
    | "DECOUVERTE"
    | "DEVIS_ENVOYE"
    | "EN_COURS"
    | "ATTENTE_CLIENT"
    | "LIVRE"
    | "FACTURE"
    | "CLOS";
  amount_eur?: number | null;
  deadline?: string | null;
  local_folder?: string | null;
  next_action?: string | null;
  next_action_at?: string | null;
  priority: "basse" | "normale" | "haute" | "urgente";
  notes?: string | null;
  updated_at: string;
}

export interface CrmOverview {
  briefing: {
    date: string;
    replied_prospects: ProspectRecord[];
    due_followups: Array<ProspectRecord & { reason?: string }>;
    drafts_waiting_in_thunderbird: ProspectRecord[];
    priority_or_due_dossiers: DossierRecord[];
    stats: {
      prospects_by_status: Array<{ status: string; count: number }>;
      dossiers_by_status: Array<{ status: string; count: number }>;
    };
  };
  prospects: ProspectRecord[];
  dossiers: DossierRecord[];
}

export interface AlfNotification {
  id: string;
  title: string;
  message: string;
  variant: "success" | "info" | "warning";
}

export interface SocialSignalRecord {
  id: number;
  radar_id: string;
  platform: string;
  segment: "musique" | "tpe_artisan" | "autre";
  region?: string | null;
  title: string;
  url: string;
  snippet?: string | null;
  detected_handle?: string | null;
  prospect_id?: number | null;
  prospect_name?: string | null;
  prospect_email?: string | null;
  prospect_status?: string | null;
  status: "NEW" | "QUALIFIED" | "DISMISSED";
  signal_reason?: string | null;
  recommended_offer?: string | null;
  angle_suggestion?: string | null;
  discovered_at: string;
}

export interface RadarStatus {
  is_running: boolean;
  ran_today: boolean;
  new_signals_count: number;
  last_run: {
    id: number;
    trigger: string;
    started_at: string;
    finished_at?: string | null;
    radars_scanned: number;
    raw_signals: number;
    new_signals: number;
    new_prospects: number;
    status: "RUNNING" | "DONE" | "ERROR";
    summary?: string | null;
    error?: string | null;
  } | null;
}

export interface AutostartStatus {
  enabled: boolean;
  targetExists: boolean;
  targetPath: string;
  shortcutPath: string;
}

export interface GoogleWorkspaceStatus {
  connected: boolean;
  hasCredentials: boolean;
  hasToken: boolean;
  credentialsPath: string;
  tokenPath: string;
}
