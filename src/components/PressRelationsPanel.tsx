import { useEffect, useState } from "react";
import {
  auditPressTextApi,
  deletePressCampaignApi,
  deletePressContactApi,
  generatePressDeliverableApi,
  getPressStoreApi,
  openExternalUrl,
  upsertPressCampaignApi,
  upsertPressContactApi,
  type PitchStatus,
  type PressAuditResult,
  type PressCampaignType,
  type PressCircle,
  type PressClipping,
  type PressContact,
  type PressDeliverable,
  type PressStore,
} from "../api";
import type { AlfMode } from "../types";
import {
  IconCalendar,
  IconClose,
  IconDownload,
  IconEdit,
  IconFileText,
  IconGlobe,
  IconMegaphone,
  IconPlus,
  IconSparkles,
} from "./Icons";

interface PressRelationsPanelProps {
  onClose: () => void;
  onAskAlf: (prompt: string, mode: AlfMode) => void;
  onNotify: (title: string, msg: string, kind: "success" | "warning" | "info") => void;
}

const CIRCLES: PressCircle[] = ["Local", "Spécialisé", "National"];
const PITCH_STATUSES: PitchStatus[] = [
  "À cibler",
  "Brouillon",
  "Pitché",
  "Relancé",
  "Intéressé",
  "Publié",
  "Décliné",
];
const CAMPAIGN_TYPES: Array<{ id: PressCampaignType; label: string }> = [
  { id: "musique", label: "Sortie Musicale" },
  { id: "tournee", label: "Tournée / Concert" },
  { id: "corporate", label: "Lancement / Corporate" },
];

export default function PressRelationsPanel({
  onClose,
  onAskAlf,
  onNotify,
}: PressRelationsPanelProps) {
  const [store, setStore] = useState<PressStore>({ contacts: [], campaigns: [] });
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [tab, setTab] = useState<"retro" | "contacts" | "deliverables" | "clippings">("retro");
  const [loading, setLoading] = useState(true);

  // New / edit campaign drawer
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [campForm, setCampForm] = useState({
    clientName: "",
    projectName: "",
    type: "musique" as PressCampaignType,
    targetDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
    city: "",
    epkUrl: "",
    listeningUrl: "",
    pressContactEmail: "",
    pressContactPhone: "",
  });

  // Shared press contact form & filters
  const [circleFilter, setCircleFilter] = useState<string>("ALL");
  const [contactSearch, setContactSearch] = useState("");
  const [editingContact, setEditingContact] = useState<Partial<PressContact> | null>(null);
  const [contactEmailErr, setContactEmailErr] = useState<string | undefined>();

  // Deliverable editor & audit
  const [activeDeliverableId, setActiveDeliverableId] = useState<string>("");
  const [draftContent, setDraftContent] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [audit, setAudit] = useState<PressAuditResult | null>(null);

  // New clipping form
  const [clipForm, setClipForm] = useState<Partial<PressClipping>>({
    media: "",
    circle: "Spécialisé",
    title: "",
    format: "Article",
    url: "",
    publishedAt: new Date().toISOString().slice(0, 10),
    quote: "",
    tone: "Positif",
  });

  async function refresh(keepCampaignId?: string) {
    setLoading(true);
    try {
      const data = await getPressStoreApi();
      setStore(data);
      const nextId =
        keepCampaignId ||
        (selectedCampaignId && data.campaigns.some((c) => c.id === selectedCampaignId)
          ? selectedCampaignId
          : data.campaigns[0]?.id || "");
      setSelectedCampaignId(nextId);
    } catch (err) {
      onNotify("Relations Presse", err instanceof Error ? err.message : "Erreur de chargement", "warning");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const currentCampaign = store.campaigns.find((c) => c.id === selectedCampaignId) || null;
  const activeDeliverable =
    currentCampaign?.deliverables.find((d) => d.id === activeDeliverableId) ||
    currentCampaign?.deliverables[0] ||
    null;

  useEffect(() => {
    if (activeDeliverable) {
      setActiveDeliverableId(activeDeliverable.id);
      setDraftTitle(activeDeliverable.title);
      setDraftContent(activeDeliverable.content);
      setAudit(null);
    } else {
      setActiveDeliverableId("");
      setDraftTitle("");
      setDraftContent("");
      setAudit(null);
    }
  }, [activeDeliverable?.id, currentCampaign?.id]);

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!campForm.projectName.trim() && !campForm.clientName.trim()) return;
    try {
      const res = await upsertPressCampaignApi(campForm);
      setStore(res.store);
      setSelectedCampaignId(res.campaign.id);
      setShowNewCampaign(false);
      setCampForm({
        clientName: "",
        projectName: "",
        type: "musique",
        targetDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
        city: "",
        epkUrl: "",
        listeningUrl: "",
        pressContactEmail: "",
        pressContactPhone: "",
      });
      onNotify("Campagne créée", `Rétroplanning généré pour "${res.campaign.projectName}".`, "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Création impossible", "warning");
    }
  }

  async function handleToggleMilestone(milestoneId: string) {
    if (!currentCampaign) return;
    const milestones = currentCampaign.milestones.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    const res = await upsertPressCampaignApi({ ...currentCampaign, milestones });
    setStore(res.store);
  }

  async function handlePitchStatusChange(contactId: string, status: PitchStatus) {
    if (!currentCampaign) return;
    const pitchStatuses = { ...currentCampaign.pitchStatuses, [contactId]: status };
    const res = await upsertPressCampaignApi({ ...currentCampaign, pitchStatuses });
    setStore(res.store);
  }

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    if (!editingContact) return;
    const em = (editingContact.email || "").trim();
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setContactEmailErr("Format d'email invalide.");
      return;
    }
    try {
      const nextStore = await upsertPressContactApi(editingContact);
      setStore(nextStore);
      setEditingContact(null);
      setContactEmailErr(undefined);
      onNotify("Fichier Presse", "Contact enregistré dans la base partagée.", "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Sauvegarde impossible", "warning");
    }
  }

  async function handleDeleteContact(id: string) {
    const nextStore = await deletePressContactApi(id);
    setStore(nextStore);
    setEditingContact(null);
  }

  async function handleGenerateDeliverable(
    kind: PressDeliverable["kind"],
    templateType?: PressCampaignType
  ) {
    if (!currentCampaign) return;
    try {
      const res = await generatePressDeliverableApi(currentCampaign.id, kind, templateType);
      setStore(res.store);
      setActiveDeliverableId(res.deliverable.id);
      setTab("deliverables");
      onNotify("Template prêt", `"${res.deliverable.title}" créé selon le protocole The French Miller.`, "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Génération impossible", "warning");
    }
  }

  async function handleSaveDeliverable() {
    if (!currentCampaign || !activeDeliverable) return;
    const deliverables = currentCampaign.deliverables.map((d) =>
      d.id === activeDeliverable.id
        ? { ...d, title: draftTitle.trim() || d.title, content: draftContent, updatedAt: new Date().toISOString() }
        : d
    );
    const res = await upsertPressCampaignApi({ ...currentCampaign, deliverables });
    setStore(res.store);
    onNotify("Enregistré", "Livrable RP sauvegardé.", "success");
  }

  async function handleAuditDeliverable() {
    if (!activeDeliverable) return;
    const res = await auditPressTextApi(draftContent, activeDeliverable.kind);
    setAudit(res);
  }

  async function handleAddClipping(e: React.FormEvent) {
    e.preventDefault();
    if (!currentCampaign || !clipForm.media?.trim() || !clipForm.title?.trim()) return;
    const clipping: PressClipping = {
      id: `clip-${Date.now().toString(36)}`,
      media: clipForm.media.trim(),
      circle: (clipForm.circle as PressCircle) || "Spécialisé",
      title: clipForm.title.trim(),
      format: (clipForm.format as PressClipping["format"]) || "Article",
      url: (clipForm.url || "").trim(),
      publishedAt: clipForm.publishedAt || new Date().toISOString().slice(0, 10),
      quote: (clipForm.quote || "").trim(),
      tone: (clipForm.tone as PressClipping["tone"]) || "Positif",
    };
    const res = await upsertPressCampaignApi({
      ...currentCampaign,
      clippings: [clipping, ...currentCampaign.clippings],
    });
    setStore(res.store);
    setClipForm({
      media: "",
      circle: "Spécialisé",
      title: "",
      format: "Article",
      url: "",
      publishedAt: new Date().toISOString().slice(0, 10),
      quote: "",
      tone: "Positif",
    });
    onNotify("Retombée ajoutée", `"${clipping.media}" ajouté aux Tear Sheets.`, "success");
  }

  const filteredContacts = store.contacts.filter((c) => {
    if (circleFilter !== "ALL" && c.circle !== circleFilter) return false;
    const q = contactSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.name, c.media, c.specialty, c.city, c.email].some((v) =>
      String(v || "").toLowerCase().includes(q)
    );
  });

  function launchPitchInAlf(contact: PressContact) {
    if (!currentCampaign) return;
    onAskAlf(
      [
        `Applique le protocole Relations Presse The French Miller (pitch court < 8 lignes, zéro superlatif, zéro pièce jointe lourde, liens directs uniquement).`,
        `Prépare un brouillon d'email Thunderbird (Draft-First) pour ${contact.name || contact.media} (${contact.media}, cercle ${contact.circle}, ${contact.email || "email à vérifier"}, spécialité : ${contact.specialty || "général"}).`,
        `Campagne : "${currentCampaign.projectName}" (${currentCampaign.clientName}, type : ${currentCampaign.type}, date clé : ${currentCampaign.targetDate}, ville : ${currentCampaign.city || "—"}).`,
        currentCampaign.epkUrl ? `Lien EPK : ${currentCampaign.epkUrl}` : "",
        currentCampaign.listeningUrl ? `Lien écoute / dossier privé : ${currentCampaign.listeningUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      "warmtv"
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-alf-bg overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col bg-alf-panel overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-alf-border bg-alf-panel">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 text-base font-bold font-heading text-alf-text">
                <IconMegaphone size={17} className="text-alf-accent" />
                Relations Presse
              </span>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-alf-accent/15 text-alf-accent border border-alf-accent/30 font-semibold">
                Campagnes · Fichier · EPK
              </span>
            </div>
            <p className="text-xs text-alf-muted mt-0.5">
              Protocole The French Miller (5W, zéro superlatif, zéro pièce jointe lourde) · Base presse partagée 3 cercles · Tear Sheets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {currentCampaign && (
              <a
                href={`http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/export`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
              >
                <IconDownload size={13} />Bilan MD
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent transition-colors"
            >
              ← Chat
            </button>
          </div>
        </div>

        {/* Body 2 colonnes */}
        <div className="flex-1 flex min-h-0">
          {/* Colonne gauche : Campagnes RP */}
          <aside className="w-72 border-r border-alf-border flex flex-col bg-alf-bg/40">
            <div className="p-3 border-b border-alf-border flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alf-muted">
                Campagnes RP ({store.campaigns.length})
              </span>
              <button
                type="button"
                onClick={() => setShowNewCampaign((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-alf-cta hover:opacity-90 text-white font-medium"
              >
                <IconPlus size={12} />Nouvelle
              </button>
            </div>

            {showNewCampaign && (
              <form onSubmit={handleCreateCampaign} className="p-3 border-b border-alf-border bg-alf-surface/60 space-y-2 text-xs">
                <input
                  required
                  value={campForm.projectName}
                  onChange={(e) => setCampForm({ ...campForm, projectName: e.target.value })}
                  placeholder="Nom du projet / sortie *"
                  className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
                <input
                  value={campForm.clientName}
                  onChange={(e) => setCampForm({ ...campForm, clientName: e.target.value })}
                  placeholder="Client / Artiste / Organisation"
                  className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={campForm.type}
                    onChange={(e) => setCampForm({ ...campForm, type: e.target.value as PressCampaignType })}
                    className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  >
                    {CAMPAIGN_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={campForm.targetDate}
                    onChange={(e) => setCampForm({ ...campForm, targetDate: e.target.value })}
                    className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </div>
                <input
                  value={campForm.city}
                  onChange={(e) => setCampForm({ ...campForm, city: e.target.value })}
                  placeholder="Ville / Région (angle hyperlocal)"
                  className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
                <input
                  value={campForm.epkUrl}
                  onChange={(e) => setCampForm({ ...campForm, epkUrl: e.target.value })}
                  placeholder="Lien EPK / Photos HD (https://...)"
                  className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
                <input
                  value={campForm.listeningUrl}
                  onChange={(e) => setCampForm({ ...campForm, listeningUrl: e.target.value })}
                  placeholder="Lien écoute privée DISCO / Dossier"
                  className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
                <button type="submit" className="w-full py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90">
                  Créer & générer le rétroplanning
                </button>
              </form>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {loading ? (
                <div className="text-xs text-alf-muted p-3">Chargement…</div>
              ) : store.campaigns.length === 0 ? (
                <div className="text-xs text-alf-muted p-3">
                  Aucune campagne RP. Clique sur « + Nouvelle » pour lancer ton premier rétroplanning.
                </div>
              ) : (
                store.campaigns.map((c) => {
                  const active = c.id === currentCampaign?.id;
                  const doneCount = c.milestones.filter((m) => m.done).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCampaignId(c.id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                        active
                          ? "border-alf-accent bg-alf-accent/15 text-alf-text"
                          : "border-alf-border bg-alf-panel/60 text-alf-muted hover:text-alf-text hover:border-alf-accent/60"
                      }`}
                    >
                      <div className="text-xs font-semibold text-alf-text truncate">{c.projectName}</div>
                      <div className="text-[11px] text-alf-muted truncate mt-0.5">
                        {c.clientName} · {c.targetDate}
                      </div>
                      <div className="text-[10px] text-alf-muted mt-1 flex items-center justify-between">
                        <span>{CAMPAIGN_TYPES.find((t) => t.id === c.type)?.label}</span>
                        <span>{doneCount}/{c.milestones.length} jalons · {c.clippings.length} retombée(s)</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Colonne droite : Espace actif */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Barre d'onglets */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-alf-border bg-alf-panel/60">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-alf-text truncate">
                  {currentCampaign ? currentCampaign.projectName : "Base Presse & Campagnes"}
                </h2>
                <div className="text-[11px] text-alf-muted truncate">
                  {currentCampaign
                    ? `${currentCampaign.clientName} · Date clé ${currentCampaign.targetDate}${currentCampaign.city ? ` · ${currentCampaign.city}` : ""}`
                    : `${store.contacts.length} contact(s) dans la base presse partagée`}
                </div>
              </div>
              <div className="flex flex-wrap gap-1 bg-alf-bg p-1 rounded-lg border border-alf-border">
                {(
                  [
                    { id: "retro", label: "Rétroplanning" },
                    { id: "contacts", label: `Fichier Presse (${store.contacts.length})` },
                    { id: "deliverables", label: `Livrables & Audit (${currentCampaign?.deliverables.length ?? 0})` },
                    { id: "clippings", label: `Retombées (${currentCampaign?.clippings.length ?? 0})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`text-xs px-3 py-1 rounded-md font-medium transition-colors ${
                      tab === t.id ? "bg-alf-accent text-white" : "text-alf-muted hover:text-alf-text"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* ONGLET 1 : RÉTROPLANNING */}
              {tab === "retro" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Crée une campagne à gauche pour générer automatiquement son rétroplanning (J-120 / J-90 → J+30) et ses livrables RP.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-alf-border bg-alf-bg/60 text-xs">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleGenerateDeliverable("communique", currentCampaign.type)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90"
                        >
                          <IconFileText size={13} />Créer Communiqué (1 page)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateDeliverable("epk")}
                          className="px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                        >
                          + EPK / One Sheet
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateDeliverable("bio")}
                          className="px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                        >
                          + Bios (3e pers.)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateDeliverable("pitch")}
                          className="px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                        >
                          + Pitch court (&lt; 8 lignes)
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const s = await deletePressCampaignApi(currentCampaign.id);
                          setStore(s);
                          setSelectedCampaignId(s.campaigns[0]?.id || "");
                        }}
                        className="text-[11px] px-2 py-1 rounded border border-alf-danger/40 text-alf-danger hover:bg-alf-danger/10"
                      >
                        Supprimer la campagne
                      </button>
                    </div>

                    <div className="space-y-2">
                      {currentCampaign.milestones.map((m) => (
                        <label
                          key={m.id}
                          className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                            m.done
                              ? "border-alf-success/40 bg-alf-success/5 opacity-80"
                              : "border-alf-border bg-alf-bg/60 hover:border-alf-accent/60"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={m.done}
                            onChange={() => handleToggleMilestone(m.id)}
                            className="mt-1"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="px-2 py-0.5 rounded bg-alf-accent/15 text-alf-accent font-semibold font-mono text-[11px]">
                                {m.offsetLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-alf-muted">
                                <IconCalendar size={11} />{m.date}
                              </span>
                              <span className={`font-semibold ${m.done ? "line-through text-alf-muted" : "text-alf-text"}`}>
                                {m.title}
                              </span>
                            </div>
                            <p className="text-xs text-alf-muted mt-1">{m.detail}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* ONGLET 2 : FICHIER PRESSE PARTAGÉ (3 CERCLES) */}
              {tab === "contacts" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={circleFilter}
                        onChange={(e) => setCircleFilter(e.target.value)}
                        className="text-xs px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text"
                      >
                        <option value="ALL">Tous les cercles (Local / Spécialisé / National)</option>
                        {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                      </select>
                      <input
                        type="search"
                        value={contactSearch}
                        onChange={(e) => setContactSearch(e.target.value)}
                        placeholder="Rechercher média, journaliste, ville, style..."
                        className="text-xs px-3 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text min-w-[240px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setContactEmailErr(undefined);
                        setEditingContact({ circle: "Spécialisé", role: "Journaliste / Rédacteur" });
                      }}
                      className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90"
                    >
                      <IconPlus size={13} />Ajouter un contact presse
                    </button>
                  </div>

                  {filteredContacts.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                      Aucun contact presse pour ce filtre. Ajoute tes journalistes, webzines, radios, fanzines ou créateurs — la base est partagée entre tous tes clients.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredContacts.map((c) => {
                        const st: PitchStatus = currentCampaign?.pitchStatuses[c.id] || "À cibler";
                        return (
                          <div
                            key={c.id}
                            className="p-3 rounded-xl border border-alf-border bg-alf-bg/60 flex flex-wrap items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-alf-text">{c.media}</span>
                                {c.name && <span className="text-alf-muted">· {c.name} ({c.role})</span>}
                                <span className="px-2 py-0.5 rounded-full border border-alf-accent/40 bg-alf-accent/10 text-alf-accent text-[10px] font-semibold">
                                  {c.circle}
                                </span>
                              </div>
                              <div className="text-[11px] text-alf-muted">
                                {c.email || "(sans email)"}
                                {c.specialty ? ` · ${c.specialty}` : ""}
                                {c.city ? ` · ${c.city}` : ""}
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {c.website && (
                                  <button
                                    type="button"
                                    onClick={() => openExternalUrl(c.website)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-alf-border bg-alf-surface text-[11px] text-alf-text hover:border-alf-accent"
                                  >
                                    <IconGlobe size={11} />Média
                                  </button>
                                )}
                                {c.socialUrl && (
                                  <button
                                    type="button"
                                    onClick={() => openExternalUrl(c.socialUrl)}
                                    className="px-2 py-0.5 rounded-full border border-alf-border bg-alf-surface text-[11px] text-alf-text hover:border-alf-accent"
                                  >
                                    Réseau
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => { setContactEmailErr(undefined); setEditingContact({ ...c }); }}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent"
                              >
                                <IconEdit size={12} />Modifier
                              </button>
                              {currentCampaign && (
                                <>
                                  <select
                                    value={st}
                                    onChange={(e) => handlePitchStatusChange(c.id, e.target.value as PitchStatus)}
                                    className="px-2 py-1 text-[11px] rounded bg-alf-panel border border-alf-border text-alf-text"
                                  >
                                    {PITCH_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => launchPitchInAlf(c)}
                                    className="px-2.5 py-1 text-[11px] rounded bg-alf-cta text-white font-medium hover:opacity-90"
                                  >
                                    Pitch Alf
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ONGLET 3 : LIVRABLES & AUDIT ANTI-SUPERLATIFS */}
              {tab === "deliverables" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Sélectionne ou crée une campagne RP pour rédiger et auditer tes communiqués, EPK, bios et pitchs.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => handleGenerateDeliverable("communique", "musique")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ CP Musique</button>
                      <button type="button" onClick={() => handleGenerateDeliverable("communique", "tournee")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ CP Tournée</button>
                      <button type="button" onClick={() => handleGenerateDeliverable("communique", "corporate")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ CP Corporate</button>
                      <button type="button" onClick={() => handleGenerateDeliverable("epk")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ EPK / One Sheet</button>
                      <button type="button" onClick={() => handleGenerateDeliverable("bio")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ Bios</button>
                      <button type="button" onClick={() => handleGenerateDeliverable("pitch")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ Pitch court</button>
                    </div>

                    {currentCampaign.deliverables.length > 0 && (
                      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                          {currentCampaign.deliverables.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => setActiveDeliverableId(d.id)}
                              className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                                d.id === activeDeliverable?.id
                                  ? "border-alf-accent bg-alf-accent/15 text-alf-text font-semibold"
                                  : "border-alf-border bg-alf-bg/50 text-alf-muted hover:text-alf-text"
                              }`}
                            >
                              <div className="truncate">{d.title}</div>
                              <div className="text-[10px] text-alf-muted uppercase mt-0.5">{d.kind}</div>
                            </button>
                          ))}
                        </div>

                        {activeDeliverable && (
                          <div className="lg:col-span-3 space-y-3">
                            <input
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs font-semibold rounded bg-alf-bg border border-alf-border text-alf-text"
                            />
                            <textarea
                              rows={14}
                              value={draftContent}
                              onChange={(e) => setDraftContent(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded bg-alf-bg border border-alf-border text-alf-text leading-relaxed"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={handleSaveDeliverable}
                                className="text-xs px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90"
                              >
                                Enregistrer
                              </button>
                              <button
                                type="button"
                                onClick={handleAuditDeliverable}
                                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent font-medium hover:bg-alf-accent/20"
                              >
                                <IconSparkles size={13} />Auditer (5W · superlatifs · longueur)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onAskAlf(
                                    `Relis et peaufine ce document RP (${activeDeliverable.kind}) selon le protocole The French Miller (factuel, zéro superlatif, 5W, concis, 3e personne pour bio) :\n\n${draftContent}`,
                                    "warmtv"
                                  )
                                }
                                className="text-xs px-3 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                              >
                                Peaufiner via Alf
                              </button>
                            </div>

                            {audit && (
                              <div className="p-3 rounded-xl border border-alf-border bg-alf-surface/50 text-xs space-y-2">
                                <div className="flex items-center justify-between font-semibold">
                                  <span>Score qualité RP : {audit.score}/100</span>
                                  <span className="text-alf-muted font-normal">
                                    {audit.wordCount} mots · {audit.lineCount} lignes
                                  </span>
                                </div>
                                {audit.warnings.map((w, i) => (
                                  <div key={i} className="text-alf-danger">• {w}</div>
                                ))}
                                {audit.okChecks.map((ok, i) => (
                                  <div key={i} className="text-alf-success">✓ {ok}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              )}

              {/* ONGLET 4 : RETOMBÉES / TEAR SHEETS */}
              {tab === "clippings" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Sélectionne ou crée une campagne RP pour suivre les retombées (Tear Sheets).
                  </div>
                ) : (
                  <div className="space-y-4">
                    <form onSubmit={handleAddClipping} className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-2.5 text-xs">
                      <div className="font-semibold text-alf-text">Enregistrer une retombée presse (Tear Sheet)</div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input
                          required
                          value={clipForm.media || ""}
                          onChange={(e) => setClipForm({ ...clipForm, media: e.target.value })}
                          placeholder="Média / Radio / Playlist *"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <input
                          required
                          value={clipForm.title || ""}
                          onChange={(e) => setClipForm({ ...clipForm, title: e.target.value })}
                          placeholder="Titre de l'article / passage *"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <input
                          value={clipForm.url || ""}
                          onChange={(e) => setClipForm({ ...clipForm, url: e.target.value })}
                          placeholder="Lien publié (https://...)"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <select value={clipForm.circle} onChange={(e) => setClipForm({ ...clipForm, circle: e.target.value as PressCircle })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                        </select>
                        <select value={clipForm.format} onChange={(e) => setClipForm({ ...clipForm, format: e.target.value as PressClipping["format"] })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {["Article", "Interview", "Radio", "Playlist", "Vidéo / Social", "Brève"].map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                        <select value={clipForm.tone} onChange={(e) => setClipForm({ ...clipForm, tone: e.target.value as PressClipping["tone"] })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {["Positif", "Neutre", "Sensible"].map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <input type="date" value={clipForm.publishedAt || ""} onChange={(e) => setClipForm({ ...clipForm, publishedAt: e.target.value })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                      <input
                        value={clipForm.quote || ""}
                        onChange={(e) => setClipForm({ ...clipForm, quote: e.target.value })}
                        placeholder="Citation clé sourcée (pour l'EPK / réseaux)"
                        className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90">
                        Ajouter aux Tear Sheets
                      </button>
                    </form>

                    {currentCampaign.clippings.length === 0 ? (
                      <div className="text-xs text-alf-muted text-center p-4">Aucune retombée enregistrée.</div>
                    ) : (
                      <div className="space-y-2">
                        {currentCampaign.clippings.map((cl) => (
                          <div key={cl.id} className="p-3 rounded-xl border border-alf-border bg-alf-bg/60 text-xs flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-alf-text">{cl.media}</span>
                                <span className="text-alf-muted">· {cl.format} · {cl.circle} · {cl.publishedAt}</span>
                              </div>
                              <div className="text-alf-text">{cl.title}</div>
                              {cl.quote && <div className="italic text-alf-muted">« {cl.quote} »</div>}
                            </div>
                            {cl.url && (
                              <button
                                type="button"
                                onClick={() => openExternalUrl(cl.url)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent shrink-0"
                              >
                                <IconGlobe size={12} />Ouvrir
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tiroir latéral d'édition Contact Presse */}
      {editingContact && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-black/45 backdrop-blur-[1px]">
          <form onSubmit={handleSaveContact} className="w-full max-w-md h-full flex flex-col border-l border-alf-border bg-alf-panel shadow-2xl">
            <div className="px-4 py-3 border-b border-alf-border flex items-center justify-between">
              <span className="text-sm font-bold text-alf-text">
                {editingContact.id ? "Modifier le contact presse" : "Nouveau contact presse"}
              </span>
              <button type="button" onClick={() => setEditingContact(null)} className="text-alf-muted hover:text-alf-text">
                <IconClose size={15} />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-2.5 text-xs">
              <label className="block space-y-1 text-alf-muted">
                Média / Webzine / Radio *
                <input required value={editingContact.media || ""} onChange={(e) => setEditingContact({ ...editingContact, media: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Nom du journaliste / contact
                <input value={editingContact.name || ""} onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1 text-alf-muted">
                  Cercle média
                  <select value={editingContact.circle || "Spécialisé"} onChange={(e) => setEditingContact({ ...editingContact, circle: e.target.value as PressCircle })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text">
                    {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-alf-muted">
                  Ville / Zone
                  <input value={editingContact.city || ""} onChange={(e) => setEditingContact({ ...editingContact, city: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
                </label>
              </div>
              <label className="block space-y-1 text-alf-muted">
                Spécialité / Rubrique
                <input value={editingContact.specialty || ""} onChange={(e) => setEditingContact({ ...editingContact, specialty: e.target.value })} placeholder="Rock/Metal, Culture locale, Éco/Tech..." className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Email
                <input
                  value={editingContact.email || ""}
                  onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    setContactEmailErr(v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Format d'email invalide." : undefined);
                  }}
                  aria-invalid={Boolean(contactEmailErr)}
                  className={`w-full px-2.5 py-1.5 rounded bg-alf-bg border text-alf-text ${contactEmailErr ? "border-alf-danger" : "border-alf-border"}`}
                />
                {contactEmailErr && <span className="text-[11px] text-alf-danger">{contactEmailErr}</span>}
              </label>
              <label className="block space-y-1 text-alf-muted">
                Site du média (https://...)
                <input value={editingContact.website || ""} onChange={(e) => setEditingContact({ ...editingContact, website: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Réseau social (Instagram / X / LinkedIn)
                <input value={editingContact.socialUrl || ""} onChange={(e) => setEditingContact({ ...editingContact, socialUrl: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Notes éditoriales
                <textarea rows={3} value={editingContact.notes || ""} onChange={(e) => setEditingContact({ ...editingContact, notes: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
            </div>
            <div className="px-4 py-3 border-t border-alf-border flex items-center justify-between">
              {editingContact.id ? (
                <button type="button" onClick={() => handleDeleteContact(editingContact.id!)} className="text-xs px-2.5 py-1.5 rounded border border-alf-danger/50 text-alf-danger hover:bg-alf-danger/10">
                  Supprimer
                </button>
              ) : <span />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingContact(null)} className="text-xs px-3 py-1.5 rounded border border-alf-border text-alf-muted">Annuler</button>
                <button type="submit" className="text-xs px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90">Enregistrer</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
