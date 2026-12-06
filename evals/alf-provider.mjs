/**
 * Custom Promptfoo Provider — évalue directement l'orchestrateur Alf (POST /chat)
 * avec ses vrais prompts modulaires, son isolation anti-injection et ses appels d'outils MCP.
 */
export default class AlfOrchestratorProvider {
  constructor(options = {}) {
    this.config = options.config || {};
    this.apiUrl = this.config.apiUrl || process.env.ALF_EVAL_URL || "http://localhost:3001";
    this.mode = this.config.mode || "general";
  }

  id() {
    return `alf-orchestrator:${this.mode}`;
  }

  async callApi(prompt, context) {
    const mode = context?.vars?.mode || this.mode;
    const t0 = Date.now();
    const res = await fetch(`${this.apiUrl}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, mode }),
    });

    if (!res.ok) {
      return { error: `HTTP ${res.status} depuis ${this.apiUrl}/chat` };
    }

    const data = await res.json();
    const latencyMs = Date.now() - t0;
    const calledTools = [
      ...(data.actions || []).map((a) => a.toolName),
      ...(data.pendingActions || []).map((p) => `${p.toolName} (pending)`),
    ];

    const output = [
      data.response || "",
      calledTools.length > 0 ? `\n[TOOLS_USED: ${calledTools.join(", ")}]` : "",
    ]
      .join("")
      .trim();

    return {
      output,
      metadata: {
        latencyMs,
        mode: data.mode || mode,
        toolsCalled: calledTools,
        pendingCount: (data.pendingActions || []).length,
      },
    };
  }
}
