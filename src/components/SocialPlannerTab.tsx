import { IconClose, IconDownload, IconGlobe, IconPlus, IconSparkles } from "./Icons";
import { useEffect, useState } from "react";
import {
  deleteSocialPostApi,
  generateSocialPlanApi,
  getSocialPlanApi,
  importSocialPostsCsvApi,
  openExternalUrl,
  upsertSocialPostApi,
  type SocialNetwork,
  type SocialPlan,
  type SocialPost,
  type SocialPostStats,
  type SocialStatus,
} from "../api";

function getPostInteractions(st?: SocialPostStats): number {
  if (!st) return 0;
  return (st.likes || 0) + (st.comments || 0) + (st.shares || 0) + (st.saves || 0);
}

function getPostEngagementRate(st?: SocialPostStats): number | null {
  if (!st) return null;
  const denom = st.reach && st.reach > 0 ? st.reach : st.views && st.views > 0 ? st.views : 0;
  if (!denom) return null;
  return Math.round((getPostInteractions(st) / denom) * 1000) / 10;
}

interface SocialPlannerTabProps {
  clientFolderName: string;
  clientDisplayName: string;
  clientSector?: string;
  clientTone?: string;
  onLaunchPrompt: (prompt: string) => void;
  onNotify: (title: string, msg: string, kind: "success" | "warning" | "info") => void;
}

const NETWORKS: SocialNetwork[] = ["Instagram", "Facebook", "LinkedIn", "TikTok"];
const STATUSES: SocialStatus[] = ["Idée", "Brouillon", "À valider", "Validé", "Publié"];
const FORMATS = ["Post", "Carrousel", "Reel", "Script vidéo", "Story"];

const NET_BADGE: Record<SocialNetwork, string> = {
  Instagram: "border-alf-accent/40 text-alf-accent bg-alf-accent/10",
  Facebook: "border-alf-border text-alf-text bg-alf-surface",
  LinkedIn: "border-alf-accent/40 text-alf-accent bg-alf-accent/10",
  TikTok: "border-alf-border text-alf-text bg-alf-surface",
};

export default function SocialPlannerTab({
  clientFolderName,
  clientDisplayName,
  clientSector,
  clientTone,
  onLaunchPrompt,
  onNotify,
}: SocialPlannerTabProps) {
  const [plan, setPlan] = useState<SocialPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<"cards" | "kanban" | "table">("cards");
  const [filterNetwork, setFilterNetwork] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "views_desc" | "eng_desc">("date_desc");
  const [showGen, setShowGen] = useState(false);
  const [genTopics, setGenTopics] = useState("");
  const [genStart, setGenStart] = useState(new Date().toISOString().slice(0, 10));
  const [genCadence, setGenCadence] = useState(2);
  const [editing, setEditing] = useState<Partial<SocialPost> | null>(null);
  const [editErrors, setEditErrors] = useState<{ date?: string; hook?: string }>({});
  const [importingCsv, setImportingCsv] = useState(false);

  async function handleImportCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportingCsv(true);
    try {
      const text = await file.text();
      const res = await importSocialPostsCsvApi(clientFolderName, text, {
        defaultNetwork: (filterNetwork as SocialNetwork) || undefined,
        defaultStatus: "Publié",
      });
      setPlan(res.plan);
      onNotify(
        "Publications importées",
        `${res.imported} ajoutée(s), ${res.updated} mise(s) à jour avec stats (${res.skipped} ignoré).`,
        "success"
      );
    } catch (err) {
      onNotify("Erreur import CSV", err instanceof Error ? err.message : "Format CSV non reconnu.", "warning");
    } finally {
      setImportingCsv(false);
    }
  }

  function validateEditField(field: "date" | "hook", val: string) {
    const v = val.trim();
    const msg =
      field === "date" && !v
        ? "La date de publication est requise."
        : field === "hook" && !v
          ? "Ajoute une accroche ou un sujet."
          : undefined;
    setEditErrors((prev) => ({ ...prev, [field]: msg }));
    return !msg;
  }

  async function refresh() {
    if (!clientFolderName) return;
    setLoading(true);
    try {
      const data = await getSocialPlanApi(clientFolderName);
      setPlan(data.plan);
    } catch (err) {
      onNotify("Planning Social", err instanceof Error ? err.message : "Erreur de chargement", "warning");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [clientFolderName]);

  function applyPeriodPreset(preset: "all" | "30d" | "this_month" | "last_month" | "this_year") {
    const now = new Date();
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
      return;
    }
    if (preset === "30d") {
      const start = new Date(now.getTime() - 30 * 86400000);
      setDateFrom(fmt(start));
      setDateTo(fmt(now));
      return;
    }
    if (preset === "this_month") {
      setDateFrom(fmt(new Date(now.getFullYear(), now.getMonth(), 1)));
      setDateTo(fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
      return;
    }
    if (preset === "last_month") {
      setDateFrom(fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setDateTo(fmt(new Date(now.getFullYear(), now.getMonth(), 0)));
      return;
    }
    setDateFrom(`${now.getFullYear()}-01-01`);
    setDateTo(`${now.getFullYear()}-12-31`);
  }

  const posts = (plan?.posts || [])
    .filter((p) => {
      if (filterNetwork && p.network !== filterNetwork) return false;
      if (filterStatus && p.status !== filterStatus) return false;
      if (dateFrom && p.date && p.date < dateFrom) return false;
      if (dateTo && p.date && p.date > dateTo) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "views_desc") {
        return (b.stats?.views || 0) - (a.stats?.views || 0);
      }
      if (sortBy === "eng_desc") {
        return getPostInteractions(b.stats) - getPostInteractions(a.stats);
      }
      const cmp = `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
      return sortBy === "date_desc" ? -cmp : cmp;
    });

  // Statistiques agrégées sur la période affichée
  const periodStats = (() => {
    let views = 0;
    let reach = 0;
    let likes = 0;
    let comments = 0;
    let shares = 0;
    let saves = 0;
    let followers = 0;
    let withStats = 0;
    for (const p of posts) {
      if (!p.stats) continue;
      withStats++;
      views += p.stats.views || 0;
      reach += p.stats.reach || 0;
      likes += p.stats.likes || 0;
      comments += p.stats.comments || 0;
      shares += p.stats.shares || 0;
      saves += p.stats.saves || 0;
      followers += p.stats.followers || 0;
    }
    const interactions = likes + comments + shares + saves;
    const denom = reach > 0 ? reach : views > 0 ? views : 0;
    const engRate = denom > 0 ? Math.round((interactions / denom) * 1000) / 10 : 0;
    return { views, reach, likes, comments, shares, saves, followers, interactions, engRate, withStats };
  })();

  async function handleGenerate() {
    const topics = genTopics.split("\n").map((s) => s.trim()).filter(Boolean);
    try {
      const res = await generateSocialPlanApi(clientFolderName, {
        topics,
        startDate: genStart,
        cadenceDays: genCadence,
      });
      setPlan(res.plan);
      setShowGen(false);
      setGenTopics("");
      onNotify("Planning généré", `${res.createdCount} publication(s) créée(s) pour ${clientDisplayName}.`, "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Génération impossible", "warning");
    }
  }

  async function handleSavePost() {
    if (!editing) return;
    const okDate = validateEditField("date", editing.date || "");
    const okHook = validateEditField("hook", editing.hook || editing.topic || "");
    if (!okDate || !okHook) return;
    try {
      const res = await upsertSocialPostApi(clientFolderName, editing);
      setPlan(res.plan);
      setEditing(null); setEditErrors({});
      onNotify("Enregistré", "Publication sauvegardée dans SOCIAL_PLANNER/plan.json.", "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Sauvegarde impossible", "warning");
    }
  }

  async function handleDeletePost(id: string) {
    try {
      const res = await deleteSocialPostApi(clientFolderName, id);
      setPlan(res.plan);
      setEditing(null);
      onNotify("Supprimé", "Publication retirée du planning.", "info");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Suppression impossible", "warning");
    }
  }

  function handleDraftWithAlf() {
    const prompt = [
      `Utilise les outils pack-social-planner pour enrichir le planning social media (Instagram, Facebook, LinkedIn, TikTok) du client "${clientDisplayName}" (dossier : ${clientFolderName}).`,
      clientSector ? `Secteur : ${clientSector}.` : "",
      clientTone ? `Ton souhaité : ${clientTone}.` : "",
      "Inspecte d'abord le dossier client (social_client_inspect) et son planning actuel (social_plan_get), puis propose des hooks, corps de posts et CTA prêts à publier adaptés à chaque réseau.",
    ]
      .filter(Boolean)
      .join("\n");
    onLaunchPrompt(prompt);
  }

  function handleSchedulePost(post: Partial<SocialPost>) {
    const clientSlug = clientFolderName || "the-french-miller";
    const fmtLow = String(post.format || "Post").toLowerCase();
    const mediaType = fmtLow.includes("carrousel")
      ? "CAROUSEL"
      : fmtLow.includes("story")
        ? "STORIES"
        : fmtLow.includes("reel") || fmtLow.includes("vidéo") || fmtLow.includes("video")
          ? "REELS"
          : "IMAGE";
    const caption = [post.hook, post.body, post.cta, post.hashtags]
      .filter((s) => Boolean(s && String(s).trim()))
      .join("\n\n");
    const scheduledAt =
      post.date ? `${post.date}T${post.time || "10:00"}:00` : "à préciser";

    const prompt = [
      `Prépare la programmation Instagram (Human-in-the-Loop) pour cette publication de "${clientDisplayName}" (client_slug: "${clientSlug}") :`,
      `- Format Meta : ${mediaType}`,
      `- Date / heure prévue : ${scheduledAt}`,
      post.mediaRef && /^https?:\/\//i.test(post.mediaRef)
        ? `- URL média existante : ${post.mediaRef}`
        : `- Média : à exporter depuis Studio Social puis déposer sur Cloudflare R2 (tfm-media-staging).`,
      "",
      `Légende proposée :`,
      caption || "(à compléter)",
      "",
      `Utilise tfm_studio_schedule_post en commençant OBLIGATOIREMENT par l'aperçu (human_approved: false) avant de me demander ma validation explicite.`,
    ].join("\n");

    setEditing(null);
    onLaunchPrompt(prompt);
  }

  function handleCreateVisuals(post: Partial<SocialPost>) {
    const format = (post.format || "Post").trim();
    const network = post.network || "Instagram";
    const fmtLow = format.toLowerCase();
    const clientSlug = clientFolderName || "the-french-miller";

    let actionLine = `Génère le visuel dans Le French Studio avec tfm_studio_push_to_social (client_slug: "${clientSlug}") en utilisant la charte graphique, le fond et le logo du client, puis propose d'ouvrir Le French Studio pour ajuster la mise en page.`;
    if (fmtLow.includes("carrousel") || fmtLow.includes("carousel")) {
      actionLine = `Structure un carrousel (4 à 6 slides claires) et charge-le dans Le French Studio via tfm_studio_push_to_social (client_slug: "${clientSlug}") avec la charte, le fond et le logo du client.`;
    } else if (fmtLow.includes("story")) {
      actionLine = `Génère les frames Story 1080×1920 (safe zones y=250..1600) avec tfm_studio_render_story (client_slug: "${clientSlug}") en appliquant la charte graphique, le fond et le logo du client.`;
    } else if (fmtLow.includes("reel") || fmtLow.includes("vidéo") || fmtLow.includes("video")) {
      actionLine = `Prépare les visuels / le storyboard du ${format} et génère un pack de production via tfm_studio_export_davinci_pack (client_slug: "${clientSlug}") — ou un aperçu rapide via tfm_studio_render_snack_video si des médias sont déjà prêts.`;
    }

    const prompt = [
      `Crée les visuels pour cette publication du planning social de "${clientDisplayName}" (client_slug: "${clientSlug}") :`,
      `- Réseau : ${network}`,
      `- Format : ${format}`,
      post.date ? `- Date prévue : ${post.date}${post.time ? ` à ${post.time}` : ""}` : "",
      post.hook ? `- Accroche (Hook) : ${post.hook}` : post.topic ? `- Sujet : ${post.topic}` : "",
      post.body ? `- Corps / Script :\n${post.body}` : "",
      post.cta ? `- CTA : ${post.cta}` : "",
      post.visualNotes ? `- Notes visuelles : ${post.visualNotes}` : "",
      "",
      actionLine,
    ]
      .filter((line) => line !== "")
      .join("\n");

    setEditing(null);
    onLaunchPrompt(prompt);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-alf-border bg-alf-bg/60">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-alf-border bg-alf-panel p-0.5">
            {(
              [
                { id: "cards", label: "Cartes" },
                { id: "kanban", label: "Kanban" },
                { id: "table", label: "Tableau" },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`text-xs px-2.5 py-1 rounded-md transition-colors ${
                  view === v.id ? "bg-alf-accent text-white" : "text-alf-muted hover:text-alf-text"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <select
            value={filterNetwork}
            onChange={(e) => setFilterNetwork(e.target.value)}
            className="text-xs px-2 py-1.5 rounded-md bg-alf-panel border border-alf-border text-alf-text"
          >
            <option value="">Tous les réseaux</option>
            {NETWORKS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs px-2 py-1.5 rounded-md bg-alf-panel border border-alf-border text-alf-text"
          >
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGen((v) => !v)}
            className="text-xs px-2.5 py-1.5 rounded-md bg-alf-cta hover:opacity-90 text-white font-medium"
          >
            <span className="inline-flex items-center gap-1"><IconPlus size={13} />Générer planning</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setEditing({
                date: new Date().toISOString().slice(0, 10),
                time: "10:00",
                network: "Instagram",
                format: "Post",
                status: "Brouillon",
                pillar: "Éducation",
              })
            }
            className="text-xs px-2.5 py-1.5 rounded-md border border-alf-border bg-alf-panel text-alf-text hover:border-alf-accent"
          >
            <span className="inline-flex items-center gap-1"><IconPlus size={13} />Publication</span>
          </button>
          <button
            type="button"
            onClick={handleDraftWithAlf}
            className="text-xs px-2.5 py-1.5 rounded-md border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20 font-medium"
          >
            <span className="inline-flex items-center gap-1.5"><IconSparkles size={13} />Rédiger via Alf</span>
          </button>
          <label
            title="Importer des publications passées (Meta Business Suite IG/FB, TikTok, LinkedIn ou CSV Alf) pour créer des cartes « Publié »"
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20 font-medium cursor-pointer"
          >
            {importingCsv ? "Import..." : "Importer CSV"}
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleImportCsvFile}
              className="hidden"
            />
          </label>
          <a
            href={`http://127.0.0.1:3001/social-planner/clients/${encodeURIComponent(clientFolderName)}/export?format=csv`}
            target="_blank"
            rel="noreferrer"
            title="Télécharger ce planning au format tableur CSV (Excel / Google Sheets)"
            className="inline-flex items-center gap-1 text-xs px-2 py-1.5 rounded-md border border-alf-border text-alf-muted hover:text-alf-text"
          >
            <IconDownload size={12} />Exporter CSV
          </a>
          <a
            href={`http://127.0.0.1:3001/social-planner/clients/${encodeURIComponent(clientFolderName)}/export?format=md`}
            target="_blank"
            rel="noreferrer"
            title="Télécharger ce planning au format Markdown (Notion / Google Docs)"
            className="inline-flex items-center gap-1 text-xs px-2 py-1.5 rounded-md border border-alf-border text-alf-muted hover:text-alf-text"
          >
            <IconDownload size={12} />Exporter MD
          </a>
        </div>

        {/* Sélecteur de période (Du / Au + raccourcis + tri) */}
        <div className="w-full pt-2 border-t border-alf-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-alf-muted">Période :</span>
            <label className="inline-flex items-center gap-1 text-alf-muted">
              Du
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
              />
            </label>
            <label className="inline-flex items-center gap-1 text-alf-muted">
              au
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "all", label: "Tout" },
                  { id: "30d", label: "30 j" },
                  { id: "this_month", label: "Ce mois" },
                  { id: "last_month", label: "Mois dernier" },
                  { id: "this_year", label: "Cette année" },
                ] as const
              ).map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => applyPeriodPreset(pr.id)}
                  className="px-2 py-0.5 rounded border border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text hover:border-alf-accent"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-alf-muted">Tri :</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
            >
              <option value="date_desc">Plus récentes</option>
              <option value="date_asc">Plus anciennes</option>
              <option value="views_desc">Top Vues</option>
              <option value="eng_desc">Top Interactions</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bandeau KPI Statistiques de la période */}
      {posts.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Publications</div>
            <div className="text-base font-bold text-alf-text mt-0.5">
              {posts.length}
              {(plan?.posts.length || 0) !== posts.length && (
                <span className="text-[10px] font-normal text-alf-muted"> / {plan?.posts.length}</span>
              )}
            </div>
          </div>
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Vues</div>
            <div className="text-base font-bold text-alf-text mt-0.5">{periodStats.views.toLocaleString("fr-FR")}</div>
          </div>
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Couverture</div>
            <div className="text-base font-bold text-alf-text mt-0.5">{periodStats.reach.toLocaleString("fr-FR")}</div>
          </div>
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Interactions</div>
            <div className="text-base font-bold text-alf-accent mt-0.5">{periodStats.interactions.toLocaleString("fr-FR")}</div>
            <div className="text-[10px] text-alf-muted truncate">
              {periodStats.likes} j'aime · {periodStats.comments} comm. · {periodStats.shares} part.
            </div>
          </div>
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Engagement</div>
            <div className="text-base font-bold text-alf-success mt-0.5">{periodStats.engRate} %</div>
          </div>
          <div className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/60">
            <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Abonnés +</div>
            <div className="text-base font-bold text-alf-text mt-0.5">+{periodStats.followers.toLocaleString("fr-FR")}</div>
          </div>
        </div>
      )}

      {showGen && (
        <div className="p-4 rounded-xl border border-alf-accent/40 bg-alf-surface/60 space-y-3">
          <div className="text-xs font-semibold text-alf-text">
            Générer un lot Instagram · Facebook · LinkedIn · TikTok
          </div>
          <textarea
            value={genTopics}
            onChange={(e) => setGenTopics(e.target.value)}
            rows={3}
            placeholder={"1 sujet / problématique par ligne (laisse vide pour utiliser les problématiques par défaut)"}
            className="w-full px-3 py-2 text-xs rounded-md bg-alf-bg border border-alf-border text-alf-text"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[11px] text-alf-muted flex items-center gap-1.5">
              Départ
              <input
                type="date"
                value={genStart}
                onChange={(e) => setGenStart(e.target.value)}
                className="px-2 py-1 text-xs rounded bg-alf-bg border border-alf-border text-alf-text"
              />
            </label>
            <label className="text-[11px] text-alf-muted flex items-center gap-1.5">
              Intervalle (j)
              <input
                type="number"
                min={1}
                value={genCadence}
                onChange={(e) => setGenCadence(Number(e.target.value) || 2)}
                className="w-16 px-2 py-1 text-xs rounded bg-alf-bg border border-alf-border text-alf-text"
              />
            </label>
            <button
              type="button"
              onClick={handleGenerate}
              className="text-xs px-3 py-1.5 rounded-md bg-alf-cta hover:opacity-90 text-white font-medium"
            >
              Créer les brouillons
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-alf-muted p-6 text-center">Chargement du planning…</div>
      ) : posts.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
          Aucune publication dans le planning de <strong>{clientDisplayName}</strong>. Clique sur « + Générer planning », « + Publication » ou « Importer CSV » (pour intégrer les publications passées Meta / Instagram / Facebook / TikTok / LinkedIn).
        </div>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {posts.map((p) => (
            <div
              key={p.id}
              onClick={() => setEditing({ ...p })}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setEditing({ ...p });
              }}
              className="text-left p-3 rounded-xl border border-alf-border bg-alf-bg/60 hover:border-alf-accent transition-colors space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-alf-muted">
                <span>{p.date} · {p.time}</span>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${NET_BADGE[p.network]}`}>
                  {p.network}
                </span>
              </div>
              <div className="text-xs font-semibold text-alf-text line-clamp-2">
                {p.hook || p.topic || "(sans titre)"}
              </div>
              {p.stats && (
                <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                  {p.stats.views !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-alf-surface border border-alf-border text-alf-text font-medium">
                      {p.stats.views.toLocaleString("fr-FR")} vues
                    </span>
                  )}
                  {p.stats.reach !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-alf-surface border border-alf-border text-alf-muted">
                      {p.stats.reach.toLocaleString("fr-FR")} couv.
                    </span>
                  )}
                  {getPostInteractions(p.stats) > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-alf-accent/10 border border-alf-accent/30 text-alf-accent font-medium">
                      {getPostInteractions(p.stats).toLocaleString("fr-FR")} int.
                      {getPostEngagementRate(p.stats) !== null ? ` (${getPostEngagementRate(p.stats)} %)` : ""}
                    </span>
                  )}
                </div>
              )}
              {p.visualNotes && (
                <div className="text-[10px] text-alf-muted/90 truncate">{p.visualNotes}</div>
              )}
              <div className="flex items-center justify-between gap-2 text-[11px] text-alf-muted pt-0.5">
                <span>{p.format} · {p.status}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCreateVisuals(p);
                    }}
                    title="Initier la création des visuels dans Alf / Le French Studio"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-alf-accent/40 bg-alf-accent/10 text-[10px] font-semibold text-alf-accent hover:bg-alf-accent/20 transition-colors"
                  >
                    <IconSparkles size={11} />Visuels
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSchedulePost(p);
                    }}
                    title="Préparer la programmation Instagram (validation humaine requise)"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-alf-cta/50 bg-alf-cta/10 text-[10px] font-semibold text-alf-cta hover:bg-alf-cta/20 transition-colors"
                  >
                    Programmer
                  </button>
                  {p.mediaRef && /^https?:\/\//i.test(p.mediaRef) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void openExternalUrl(p.mediaRef);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] text-alf-accent hover:underline"
                    >
                      <IconGlobe size={11} />Voir
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : view === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 overflow-x-auto">
          {STATUSES.map((st) => {
            const col = posts.filter((p) => p.status === st);
            return (
              <div key={st} className="p-2.5 rounded-xl border border-alf-border bg-alf-bg/40 space-y-2 min-h-[180px]">
                <div className="flex items-center justify-between text-[11px] font-semibold text-alf-text">
                  <span>{st}</span>
                  <span className="text-alf-muted">{col.length}</span>
                </div>
                {col.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setEditing({ ...p })}
                    className="w-full text-left p-2 rounded-lg border border-alf-border bg-alf-panel hover:border-alf-accent space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] text-alf-muted">
                      <span>{p.date}</span>
                      <span className={`px-1.5 rounded border ${NET_BADGE[p.network]}`}>{p.network}</span>
                    </div>
                    <div className="text-[11px] font-medium text-alf-text line-clamp-2">
                      {p.hook || p.topic}
                    </div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-alf-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-alf-bg/80 text-alf-muted">
              <tr>
                <th className="p-2.5">Date</th>
                <th className="p-2.5">Réseau</th>
                <th className="p-2.5">Format</th>
                <th className="p-2.5">Statut</th>
                <th className="p-2.5">Hook / Sujet</th>
                <th className="p-2.5 text-right">Vues</th>
                <th className="p-2.5 text-right">Couv.</th>
                <th className="p-2.5 text-right">Int.</th>
                <th className="p-2.5 text-right">Eng.</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => {
                const inter = getPostInteractions(p.stats);
                const eng = getPostEngagementRate(p.stats);
                return (
                  <tr
                    key={p.id}
                    onClick={() => setEditing({ ...p })}
                    className="border-t border-alf-border hover:bg-alf-surface/50 cursor-pointer"
                  >
                    <td className="p-2.5 whitespace-nowrap">{p.date} {p.time}</td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${NET_BADGE[p.network]}`}>
                        {p.network}
                      </span>
                    </td>
                    <td className="p-2.5">{p.format}</td>
                    <td className="p-2.5">{p.status}</td>
                    <td className="p-2.5 max-w-[280px] truncate">{p.hook || p.topic}</td>
                    <td className="p-2.5 text-right font-mono">{p.stats?.views !== undefined ? p.stats.views.toLocaleString("fr-FR") : "—"}</td>
                    <td className="p-2.5 text-right font-mono">{p.stats?.reach !== undefined ? p.stats.reach.toLocaleString("fr-FR") : "—"}</td>
                    <td className="p-2.5 text-right font-mono">{p.stats ? inter.toLocaleString("fr-FR") : "—"}</td>
                    <td className="p-2.5 text-right font-mono">{eng !== null ? `${eng} %` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-black/45 backdrop-blur-[1px]">
          <div className="w-full max-w-lg h-full flex flex-col border-l border-alf-border bg-alf-panel shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-alf-border flex items-center justify-between">
              <span className="text-sm font-bold text-alf-text">
                {editing.id ? "Modifier la publication" : "Nouvelle publication"}
              </span>
              <button type="button" onClick={() => setEditing(null)} className="text-xs text-alf-muted hover:text-alf-text"><IconClose size={15} /></button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-alf-muted">
                  Date
                  <input type="date" value={editing.date || ""} onChange={(e) => setEditing({ ...editing, date: e.target.value })} onBlur={(e) => validateEditField("date", e.target.value)} aria-invalid={Boolean(editErrors.date)} className={`w-full px-2 py-1.5 rounded bg-alf-bg border text-alf-text ${editErrors.date ? "border-alf-danger" : "border-alf-border"}`} />{editErrors.date && <span className="text-[11px] text-alf-danger">{editErrors.date}</span>}
                </label>
                <label className="space-y-1 text-alf-muted">
                  Heure
                  <input type="time" value={editing.time || ""} onChange={(e) => setEditing({ ...editing, time: e.target.value })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1 text-alf-muted">
                  Réseau
                  <select value={editing.network || "Instagram"} onChange={(e) => setEditing({ ...editing, network: e.target.value as SocialNetwork })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text">
                    {NETWORKS.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-alf-muted">
                  Format
                  <select value={editing.format || "Post"} onChange={(e) => setEditing({ ...editing, format: e.target.value })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text">
                    {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-alf-muted">
                  Statut
                  <select value={editing.status || "Brouillon"} onChange={(e) => setEditing({ ...editing, status: e.target.value as SocialStatus })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text">
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-alf-muted">
                Hook / Accroche
                <input type="text" value={editing.hook || ""} onChange={(e) => setEditing({ ...editing, hook: e.target.value })} onBlur={(e) => validateEditField("hook", e.target.value)} aria-invalid={Boolean(editErrors.hook)} className={`w-full px-2.5 py-1.5 rounded bg-alf-bg border text-alf-text ${editErrors.hook ? "border-alf-danger" : "border-alf-border"}`} />{editErrors.hook && <span className="text-[11px] text-alf-danger">{editErrors.hook}</span>}
              </label>
              <label className="block space-y-1 text-alf-muted">
                Corps / Script
                <textarea rows={4} value={editing.body || ""} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                CTA
                <input type="text" value={editing.cta || ""} onChange={(e) => setEditing({ ...editing, cta: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Hashtags
                <input type="text" value={editing.hashtags || ""} onChange={(e) => setEditing({ ...editing, hashtags: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Notes visuelles / montage
                <input type="text" value={editing.visualNotes || ""} onChange={(e) => setEditing({ ...editing, visualNotes: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Lien de la publication (permalien)
                <input type="text" value={editing.mediaRef || ""} onChange={(e) => setEditing({ ...editing, mediaRef: e.target.value })} placeholder="https://www.instagram.com/p/..." className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>

              {/* Bloc Statistiques de la publication */}
              <div className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-alf-text">Statistiques de la publication</span>
                  {getPostEngagementRate(editing.stats) !== null && (
                    <span className="text-[11px] font-semibold text-alf-success">
                      Engagement : {getPostEngagementRate(editing.stats)} %
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: "views", label: "Vues" },
                      { key: "reach", label: "Couverture" },
                      { key: "likes", label: "J'aime" },
                      { key: "comments", label: "Commentaires" },
                      { key: "shares", label: "Partages" },
                      { key: "saves", label: "Enregistrements" },
                      { key: "followers", label: "Abonnés +" },
                      { key: "clicks", label: "Clics" },
                    ] as const
                  ).map((f) => (
                    <label key={f.key} className="space-y-0.5 text-[10px] text-alf-muted">
                      {f.label}
                      <input
                        type="number"
                        min={0}
                        value={editing.stats?.[f.key] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? undefined : Number(e.target.value);
                          setEditing({
                            ...editing,
                            stats: { ...(editing.stats || {}), [f.key]: val },
                          });
                        }}
                        className="w-full px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-xs font-mono"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-alf-border flex items-center justify-between">
              {editing.id ? (
                <button type="button" onClick={() => handleDeletePost(editing.id!)} className="text-xs px-2.5 py-1.5 rounded border border-alf-danger/50 text-alf-danger hover:bg-alf-danger/10">
                  Supprimer
                </button>
              ) : <span />}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateVisuals(editing)}
                  className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent font-medium hover:bg-alf-accent/20"
                >
                  <IconSparkles size={12} />Créer les visuels
                </button>
                <button
                  type="button"
                  onClick={() => handleSchedulePost(editing)}
                  className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-alf-cta/50 bg-alf-cta/10 text-alf-cta font-medium hover:bg-alf-cta/20"
                >
                  Programmer IG
                </button>
                <button type="button" onClick={() => setEditing(null)} className="text-xs px-3 py-1.5 rounded border border-alf-border text-alf-muted">Annuler</button>
                <button type="button" onClick={handleSavePost} className="text-xs px-3 py-1.5 rounded bg-alf-cta hover:opacity-90 text-white font-medium">Enregistrer</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
