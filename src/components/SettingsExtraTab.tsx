import { useEffect, useState } from "react";

export type SettingsTab =
  | "ia"
  | "profil"
  | "apparence"
  | "sites"
  | "messagerie"
  | "extensions";

export const SETTINGS_TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "ia", label: "IA & Voix" },
  { id: "profil", label: "Profil & Licence" },
  { id: "apparence", label: "Apparence" },
  { id: "sites", label: "Sites web" },
  { id: "messagerie", label: "Messagerie & Drive" },
  { id: "extensions", label: "Extensions & MCP" },
];

const API_BASE = "http://127.0.0.1:3001";

interface SiteItem {
  id: string;
  name: string;
  type: string;
  url: string;
  username: string;
  config?: Record<string, string>;
  has_token: boolean;
}

interface CmsFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
  required: boolean;
}

interface CmsCatalogItem {
  type: "wordpress" | "wix" | "sanity" | "static-markdown";
  label: string;
  phase: string;
  fields: CmsFieldDef[];
  setup_guide_fr: string;
}

const DEFAULT_CMS_CATALOG: CmsCatalogItem[] = [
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
      { key: "dataset", label: "Dataset (ex: production)", placeholder: "production", required: true },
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

interface PluginItem {
  id: string;
  name: string;
  version: string;
  group: string;
  tools: string[];
  security?: { requiresValidation?: string[] };
}

interface MailAccountItem {
  id: string;
  label: string;
  email: string;
  imap_host: string;
  imap_port: number;
  smtp_host: string;
  smtp_port: number;
  tls: boolean;
  has_password: boolean;
}

interface UserMcpItem {
  id: string;
  command: string;
  args: string[];
  description: string;
  require_validation: boolean;
}

export function SettingsExtraTab({
  tab,
  lang,
  onLangChange,
  onRefreshStatus,
}: {
  tab: Exclude<SettingsTab, "ia">;
  lang: "fr" | "en";
  onLangChange: (l: "fr" | "en") => void;
  onRefreshStatus?: () => void;
}) {
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [cmsCatalog, setCmsCatalog] = useState<CmsCatalogItem[]>(DEFAULT_CMS_CATALOG);
  const [selectedCms, setSelectedCms] = useState<CmsCatalogItem["type"]>("wordpress");
  const [plugins, setPlugins] = useState<PluginItem[]>([]);
  const [siteName, setSiteName] = useState("");
  const [siteConfig, setSiteConfig] = useState<Record<string, string>>({});
  const [siteMsg, setSiteMsg] = useState("");
  const [siteMsgOk, setSiteMsgOk] = useState(true);
  const [testingSiteId, setTestingSiteId] = useState<string | null>(null);
  const [mailAccounts, setMailAccounts] = useState<MailAccountItem[]>([]);
  const [mailLabel, setMailLabel] = useState("");
  const [mailEmail, setMailEmail] = useState("");
  const [imapHost, setImapHost] = useState("");
  const [imapPort, setImapPort] = useState("993");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("465");
  const [mailPass, setMailPass] = useState("");
  const [mailMsg, setMailMsg] = useState("");
  const [userMcpServers, setUserMcpServers] = useState<UserMcpItem[]>([]);
  const [mcpId, setMcpId] = useState("");
  const [mcpCommand, setMcpCommand] = useState("npx");
  const [mcpArgs, setMcpArgs] = useState("");
  const [mcpRequireVal, setMcpRequireVal] = useState(true);
  const [mcpMsg, setMcpMsg] = useState("");
  const [colorMode, setColorMode] = useState<"dark" | "light">(() => {
    try {
      return localStorage.getItem("alf_theme_mode") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  function applyColorMode(mode: "dark" | "light") {
    setColorMode(mode);
    try {
      localStorage.setItem("alf_theme_mode", mode);
    } catch {}
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.filter = "";
  }

  const [fontPreset, setFontPreset] = useState<"agency" | "tech">(() => {
    try {
      return localStorage.getItem("alf_font_preset") === "tech" ? "tech" : "agency";
    } catch {
      return "agency";
    }
  });

  function applyFontPreset(preset: "agency" | "tech") {
    setFontPreset(preset);
    try {
      localStorage.setItem("alf_font_preset", preset);
    } catch {}
    document.documentElement.dataset.font = preset;
  }

  async function handleTestSite(id: string) {
    setTestingSiteId(id);
    setSiteMsg("");
    try {
      const res = await fetch(`${API_BASE}/settings/sites/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      setSiteMsgOk(Boolean(data.ok));
      setSiteMsg(data.message || (data.ok ? "Connexion réussie." : "Échec de connexion."));
    } catch {
      setSiteMsgOk(false);
      setSiteMsg("Serveur local indisponible.");
    } finally {
      setTestingSiteId(null);
    }
  }

  async function handleDeleteSite(id: string) {
    try {
      await fetch(`${API_BASE}/settings/sites/${encodeURIComponent(id)}`, { method: "DELETE" });
      setSites((prev) => prev.filter((s) => s.id !== id));
    } catch {}
  }

  useEffect(() => {
    if (tab === "sites") {
      fetch(`${API_BASE}/settings/sites`)
        .then((r) => r.json())
        .then((d) => {
          setSites(Array.isArray(d.sites) ? d.sites : []);
          if (Array.isArray(d.catalog) && d.catalog.length > 0) {
            setCmsCatalog(d.catalog);
          }
        })
        .catch(() => {});
    } else if (tab === "messagerie") {
      fetch(`${API_BASE}/settings/mail`)
        .then((r) => r.json())
        .then((d) => setMailAccounts(Array.isArray(d.accounts) ? d.accounts : []))
        .catch(() => {});
    } else if (tab === "extensions") {
      fetch(`${API_BASE}/plugins`)
        .then((r) => r.json())
        .then((d) => setPlugins(Array.isArray(d.plugins) ? d.plugins : []))
        .catch(() => {});
      fetch(`${API_BASE}/settings/mcp-extensions`)
        .then((r) => r.json())
        .then((d) => setUserMcpServers(Array.isArray(d.servers) ? d.servers : []))
        .catch(() => {});
    }
  }, [tab]);

  async function handleAddMailAccount(e: React.FormEvent) {
    e.preventDefault();
    setMailMsg("");
    try {
      const res = await fetch(`${API_BASE}/settings/mail`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: mailLabel || mailEmail,
          email: mailEmail,
          imap_host: imapHost,
          imap_port: Number(imapPort) || 993,
          smtp_host: smtpHost,
          smtp_port: Number(smtpPort) || 465,
          password: mailPass,
          tls: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMailMsg(data.error || "Erreur lors de l'enregistrement.");
        return;
      }
      setMailAccounts((prev) => [...prev.filter((a) => a.id !== data.account.id), data.account]);
      setMailLabel("");
      setMailEmail("");
      setImapHost("");
      setSmtpHost("");
      setMailPass("");
      setMailMsg(
        data.reloaded
          ? "Boîte mail enregistrée et serveur email rechargé à chaud."
          : "Boîte mail enregistrée en local (%APPDATA%\\Alf\\data\\mail-accounts.json)."
      );
      onRefreshStatus?.();
    } catch {
      setMailMsg("Serveur local indisponible.");
    }
  }

  async function handleDeleteMailAccount(id: string) {
    try {
      await fetch(`${API_BASE}/settings/mail/${encodeURIComponent(id)}`, { method: "DELETE" });
      setMailAccounts((prev) => prev.filter((a) => a.id !== id));
      onRefreshStatus?.();
    } catch {}
  }

  async function handleAddUserMcp(e: React.FormEvent) {
    e.preventDefault();
    setMcpMsg("");
    try {
      const res = await fetch(`${API_BASE}/settings/mcp-extensions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mcpId,
          command: mcpCommand,
          args: mcpArgs,
          require_validation: mcpRequireVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMcpMsg(data.error || "Refusé.");
        return;
      }
      setUserMcpServers((prev) => [...prev.filter((s) => s.id !== data.server.id), data.server]);
      setMcpId("");
      setMcpArgs("");
      setMcpMsg(
        data.status?.connected
          ? `Extension MCP "${data.server.id}" connectée à chaud (${data.status.toolCount} outil(s)).`
          : `Extension enregistrée (${data.status?.error || "vérifiez la commande"}).`
      );
      onRefreshStatus?.();
    } catch {
      setMcpMsg("Serveur local indisponible.");
    }
  }

  async function handleDeleteUserMcp(id: string) {
    try {
      await fetch(`${API_BASE}/settings/mcp-extensions/${encodeURIComponent(id)}`, { method: "DELETE" });
      setUserMcpServers((prev) => prev.filter((s) => s.id !== id));
      onRefreshStatus?.();
    } catch {}
  }

  async function handleHotReloadMcps() {
    setMcpMsg("");
    try {
      const res = await fetch(`${API_BASE}/settings/mcp-extensions/reload`, { method: "POST" });
      const data = await res.json();
      setMcpMsg(
        res.ok
          ? `${data.reloaded || 0} extension(s) MCP rechargée(s) à chaud.`
          : data.error || "Erreur de rechargement."
      );
      onRefreshStatus?.();
    } catch {
      setMcpMsg("Serveur local indisponible.");
    }
  }

  async function handleAddSite(e: React.FormEvent) {
    e.preventDefault();
    setSiteMsg("");
    try {
      const res = await fetch(`${API_BASE}/settings/sites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: siteName || siteConfig.site_url || siteConfig.project_id || siteConfig.site_id || siteConfig.content_dir,
          type: selectedCms,
          config: siteConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSiteMsgOk(false);
        setSiteMsg(data.error || "Erreur lors de l'enregistrement.");
        return;
      }
      setSites((prev) => [...prev.filter((s) => s.id !== data.site.id), data.site]);
      setSiteName("");
      setSiteConfig({});
      setSiteMsgOk(true);
      setSiteMsg(`Site ${selectedCms} enregistré (secrets stockés uniquement en local).`);
    } catch {
      setSiteMsgOk(false);
      setSiteMsg("Serveur local indisponible.");
    }
  }

  if (tab === "profil") {
    return (
      <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 text-xs space-y-2">
        <div className="font-semibold text-alf-text">Profil, Équipe &amp; Licence Ed25519</div>
        <p className="text-alf-muted">
          Alf Core est gratuit (Apache 2.0). Les licences perpétuelles Alf Pro et Alf Pro Solidaire sont vérifiées hors-ligne depuis <code>%APPDATA%\Alf\alf-license.json</code>.
        </p>
        <p className="text-alf-muted">
          La hiérarchie Patron / Manager / Employé est prête dans le module <code>@alf-pro/profile-core</code>.
        </p>
      </div>
    );
  }

  if (tab === "apparence") {
    return (
      <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 text-xs space-y-3">
        <div className="font-semibold text-alf-text">Apparence &amp; Langue</div>
        <div className="flex items-center justify-between">
          <span className="text-alf-muted">Langue de l'interface</span>
          <div className="inline-flex rounded border border-alf-border bg-alf-panel p-0.5">
            <button
              type="button"
              onClick={() => onLangChange("fr")}
              className={`px-2 py-0.5 rounded text-[11px] ${lang === "fr" ? "bg-alf-accent text-white" : "text-alf-muted"}`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => onLangChange("en")}
              className={`px-2 py-0.5 rounded text-[11px] ${lang === "en" ? "bg-alf-accent text-white" : "text-alf-muted"}`}
            >
              EN
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-alf-text font-medium">Mode clair / sombre</div>
            <div className="text-[11px] text-alf-muted">Inclus gratuitement dans Alf Core.</div>
          </div>
          <div className="inline-flex rounded border border-alf-border bg-alf-panel p-0.5">
            <button
              type="button"
              onClick={() => applyColorMode("dark")}
              className={`px-2 py-0.5 rounded text-[11px] ${colorMode === "dark" ? "bg-alf-accent text-white" : "text-alf-muted"}`}
            >
              Sombre
            </button>
            <button
              type="button"
              onClick={() => applyColorMode("light")}
              className={`px-2 py-0.5 rounded text-[11px] ${colorMode === "light" ? "bg-alf-accent text-white" : "text-alf-muted"}`}
            >
              Clair
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-alf-border/60">
          <div>
            <div className="text-alf-text font-medium">Typographie de l'interface</div>
            <div className="text-[11px] text-alf-muted">
              Agence / Client (Poppins + Open Sans) ou Cockpit / Tech (Fira Code + Fira Sans).
            </div>
          </div>
          <div className="inline-flex rounded border border-alf-border bg-alf-panel p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => applyFontPreset("agency")}
              className={`px-2.5 py-1 text-[11px] rounded transition-colors ${
                fontPreset === "agency"
                  ? "bg-alf-accent text-white font-medium"
                  : "text-alf-muted hover:text-alf-text"
              }`}
            >
              Agence / Client
            </button>
            <button
              type="button"
              onClick={() => applyFontPreset("tech")}
              className={`px-2.5 py-1 text-[11px] rounded transition-colors ${
                fontPreset === "tech"
                  ? "bg-alf-accent text-white font-medium"
                  : "text-alf-muted hover:text-alf-text"
              }`}
            >
              Cockpit / Tech
            </button>
          </div>
        </div>
        <div className="pt-2 border-t border-alf-border/60 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-alf-text font-medium">Couleurs de marque &amp; Marque blanche B2B</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
              Alf Pro
            </span>
          </div>
          <p className="text-[11px] text-alf-muted">
            Moteur CSS et contrôle de contraste WCAG prêts dans <code>@alf-pro/profile-core</code> (débloqué avec une licence Alf Pro).
          </p>
        </div>
      </div>
    );
  }

  if (tab === "sites") {
    const activeCms = cmsCatalog.find((c) => c.type === selectedCms) || cmsCatalog[0];
    return (
      <div className="space-y-3 text-xs">
        <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold text-alf-text">Connecter un site web (Multi-CMS)</div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Inclus ALF Core
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {cmsCatalog.map((cms) => (
              <button
                key={cms.type}
                type="button"
                onClick={() => {
                  setSelectedCms(cms.type);
                  setSiteConfig({});
                  setSiteMsg("");
                }}
                className={`px-2.5 py-1.5 rounded border text-left text-[11px] transition-colors ${
                  selectedCms === cms.type
                    ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                    : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
                }`}
              >
                {cms.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-alf-muted leading-snug bg-alf-panel/60 px-2.5 py-1.5 rounded border border-alf-border/60">
            {activeCms.setup_guide_fr}
          </p>

          <form onSubmit={handleAddSite} className="space-y-2">
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="Nom du site (ex. Mon Blog, Studio...)"
              className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
            />
            {activeCms.fields.map((field) => (
              <input
                key={field.key}
                type={field.secret ? "password" : field.key === "site_url" ? "url" : "text"}
                required={field.required}
                value={siteConfig[field.key] || ""}
                onChange={(e) => setSiteConfig((prev) => ({ ...prev, [field.key]: e.target.value }))}
                placeholder={field.placeholder || field.label}
                className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
            ))}
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-alf-accent text-white font-medium hover:opacity-90"
            >
              Enregistrer le site
            </button>
            {siteMsg && (
              <div className={`text-[11px] ${siteMsgOk ? "text-emerald-300" : "text-rose-300"}`}>
                {siteMsg}
              </div>
            )}
          </form>
        </div>

        <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-1.5">
          <div className="font-semibold text-alf-text">Sites configurés ({sites.length})</div>
          {sites.length === 0 ? (
            <p className="text-alf-muted italic">Aucun site enregistré pour le moment.</p>
          ) : (
            sites.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 border-t border-alf-border/50 pt-1.5">
                <span className="truncate text-alf-text">{s.name} — {s.url}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono text-emerald-300">{s.type}</span>
                  <button
                    type="button"
                    disabled={testingSiteId === s.id}
                    onClick={() => handleTestSite(s.id)}
                    className="px-2 py-0.5 text-[10px] rounded border border-alf-border text-alf-text hover:border-alf-accent disabled:opacity-50"
                  >
                    {testingSiteId === s.id ? "Test..." : "Tester"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSite(s.id)}
                    className="px-2 py-0.5 text-[10px] rounded border border-rose-500/40 text-rose-300 hover:bg-rose-500/15"
                  >
                    Suppr.
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (tab === "messagerie") {
    return (
      <div className="space-y-3 text-xs">
        <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-2">
          <div className="font-semibold text-alf-text">Ajouter une boîte mail IMAP / SMTP (local)</div>
          <p className="text-[11px] text-alf-muted">
            Stockée uniquement sur votre PC dans <code>%APPDATA%\Alf\data\mail-accounts.json</code> (mots de passe jamais renvoyés en clair).
          </p>
          <form onSubmit={handleAddMailAccount} className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={mailLabel}
                onChange={(e) => setMailLabel(e.target.value)}
                placeholder="Nom (ex. Pro, Perso)"
                className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <input
                type="email"
                required
                value={mailEmail}
                onChange={(e) => setMailEmail(e.target.value)}
                placeholder="email@domaine.fr"
                className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={imapHost}
                onChange={(e) => setImapHost(e.target.value)}
                placeholder="imap.domaine.fr"
                className="col-span-2 px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <input
                type="number"
                value={imapPort}
                onChange={(e) => setImapPort(e.target.value)}
                placeholder="993"
                className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.domaine.fr"
                className="col-span-2 px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                placeholder="465"
                className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
              />
            </div>
            <input
              type="password"
              value={mailPass}
              onChange={(e) => setMailPass(e.target.value)}
              placeholder="Mot de passe d'application IMAP/SMTP"
              className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-alf-accent text-white font-medium hover:opacity-90"
            >
              Enregistrer la boîte mail
            </button>
            {mailMsg && <div className="text-[11px] text-emerald-300">{mailMsg}</div>}
          </form>
        </div>

        <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-1.5">
          <div className="font-semibold text-alf-text">Boîtes configurées ({mailAccounts.length})</div>
          {mailAccounts.length === 0 ? (
            <p className="text-alf-muted italic">Aucune boîte ajoutée via l'interface pour l'instant.</p>
          ) : (
            mailAccounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 border-t border-alf-border/50 pt-1.5">
                <span className="truncate text-alf-text">{a.label} — {a.email}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteMailAccount(a.id)}
                  className="text-alf-muted hover:text-rose-400 px-1"
                  title="Supprimer"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-2">
        <div className="font-semibold text-alf-text">
          Packs Pro &amp; Communautaires auto-chargés ({plugins.length})
        </div>
        <p className="text-[11px] text-alf-muted">
          Dossier surveillé : <code>%APPDATA%\Alf\plugins\*\plugin.json</code>
        </p>
        {plugins.length === 0 ? (
          <p className="text-[11px] text-alf-muted italic">
            Aucun plugin externe détecté. Les Packs Pro s'installent ici avec leur licence Ed25519 (séparés des MCP tiers ci-dessous).
          </p>
        ) : (
          <div className="space-y-1.5">
            {plugins.map((p) => (
              <div key={p.id} className="p-2 rounded border border-alf-border bg-alf-panel">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-alf-text">{p.name}</span>
                  <span className="text-[10px] font-mono text-alf-muted">v{p.version} · {p.group}</span>
                </div>
                <div className="text-[10px] text-alf-muted">
                  {p.tools.length} outil(s) · {p.security?.requiresValidation?.length || 0} action(s) à validation humaine
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-2">
        <div className="font-semibold text-alf-text">Ajouter un serveur MCP tiers (hors Packs Pro)</div>
        <p className="text-[11px] text-alf-muted">
          Les identifiants Core et Packs Pro sont bloqués pour garantir l'étanchéité commerciale. Validation humaine activée par défaut.
        </p>
        <form onSubmit={handleAddUserMcp} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={mcpId}
              onChange={(e) => setMcpId(e.target.value)}
              placeholder="ID unique (ex. mon-mcp-notion)"
              className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
            />
            <input
              type="text"
              required
              value={mcpCommand}
              onChange={(e) => setMcpCommand(e.target.value)}
              placeholder="Commande (npx, node...)"
              className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text font-mono"
            />
          </div>
          <input
            type="text"
            value={mcpArgs}
            onChange={(e) => setMcpArgs(e.target.value)}
            placeholder="Arguments (ex. -y @modelcontextprotocol/server-filesystem C:\docs)"
            className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text font-mono"
          />
          <label className="flex items-center gap-2 text-[11px] text-alf-muted">
            <input
              type="checkbox"
              checked={mcpRequireVal}
              onChange={(e) => setMcpRequireVal(e.target.checked)}
            />
            Demander ma validation humaine avant chaque action
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-alf-accent text-white font-medium hover:opacity-90"
            >
              Ajouter le MCP tiers
            </button>
            <button
              type="button"
              onClick={handleHotReloadMcps}
              className="px-2.5 py-1.5 rounded border border-alf-border text-alf-text hover:border-alf-accent"
            >
              ↻ Recharger à chaud
            </button>
          </div>
          {mcpMsg && <div className="text-[11px] text-emerald-300">{mcpMsg}</div>}
        </form>
        {userMcpServers.length > 0 && (
          <div className="pt-2 border-t border-alf-border/50 space-y-1">
            {userMcpServers.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-alf-text truncate">{s.id} ({s.command})</span>
                <button
                  type="button"
                  onClick={() => handleDeleteUserMcp(s.id)}
                  className="text-alf-muted hover:text-rose-400 px-1"
                  title="Supprimer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
