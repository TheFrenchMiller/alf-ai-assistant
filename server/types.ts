// Types partagés entre le serveur Express et l'interface React

export type AlfMode =
  | "general"
  | "warmtv"
  | "prospection"
  | "dossiers"
  | "reporting"
  | "dev";

export interface McpServerConfig {
  command: string;
  args: string[];
  domains: string[];
  description: string;
  env?: Record<string, string>;
}

export interface McpConfig {
  servers: Record<string, McpServerConfig>;
}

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

export interface ChatRequest {
  prompt: string;
  conversationId?: string;
  mode?: AlfMode;
}

export interface ChatResponse {
  conversationId: string;
  mode?: AlfMode;
  response: string;
  actions: Action[];
  pendingActions?: PendingAction[];
  error?: string;
}

export interface ExecuteActionRequest {
  toolName: string;
  args: Record<string, unknown>;
  pendingId?: string;
  conversationId?: string;
}

export interface RejectActionRequest {
  pendingId: string;
  conversationId?: string;
  reason?: string;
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
