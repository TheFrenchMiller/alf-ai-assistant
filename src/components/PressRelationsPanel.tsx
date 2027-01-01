import { useEffect, useState } from "react";
import {
  auditPressTextApi,
  deletePressCampaignApi,
  deletePressContactApi,
  generatePressDeliverableApi,
  getPressEmailAccountsApi,
  getPressStoreApi,
  importPressContactsCsvApi,
  openExternalUrl,
  PRESS_CIRCLES,
  sendPressEmailBatchApi,
  upsertPressCampaignApi,
  upsertPressContactApi,
  type GeoPresenceStatus,
  type PitchStatus,
  type PressAuditResult,
  type PressCampaignType,
  type PressCircle,
  type PressClipping,
  type PressClippingFormat,
  type PressContact,
  type PressContactTracking,
  type PressDeliverable,
  type PressEditionType,
  type PressEmailAccount,
  type PressEmailAccountInfo,
  type PressEmailConfig,
  type PressEmailMode,
  type PressPole,
  type PressReportData,
  type PressStore,
  type PressSupportFormat,
  type PressTone,
  type PressVisualUsed,
  type RetroplanningBoard,
} from "../api";
import PressRetroplanningBoard from "./PressRetroplanningBoard";
import PressTrackingDashboard from "./PressTrackingDashboard";
import type { AlfMode } from "../types";
import {
  IconClose,
  IconDownload,
  IconEdit,
  IconFileText,
  IconGlobe,
  IconMail,
  IconMegaphone,
  IconPlus,
  IconSparkles,
} from "./Icons";

interface PressRelationsPanelProps {
  onClose: () => void;
  onAskAlf: (prompt: string, mode: AlfMode) => void;
  onNotify: (title: string, msg: string, kind: "success" | "warning" | "info") => void;
}

const CIRCLES: readonly PressCircle[] = PRESS_CIRCLES;
const CLIPPING_FORMATS: PressClippingFormat[] = [
  "Article",
  "Interview",
  "Portrait",
  "Avant-papier",
  "Chronique",
  "Radio",
  "Playlist",
  "Vidéo / Social",
  "Brève",
];
const EDITION_TYPES: PressEditionType[] = ["Online", "Print", "Print + Online", "Audio / Vidéo"];
const VISUAL_OPTIONS: PressVisualUsed[] = ["Photo promo", "Pochette", "Vidéo", "Aucun"];
const TONE_OPTIONS: PressTone[] = ["Positif", "Neutre", "Négatif"];
const SUPPORT_FORMATS: PressSupportFormat[] = ["Le Diagnostic", "La Mission", "Le Fil Rouge"];
const POLES: PressPole[] = ["Culture & Musique", "Missions Atypiques", "Entreprises & Indépendants"];
const GEO_STATUSES: GeoPresenceStatus[] = ["Non testé", "Non", "En progression", "Oui"];

function createEmptyClipForm(): Partial<PressClipping> {
  return {
    media: "",
    circle: "Webzine Specialise",
    title: "",
    format: "Article",
    edition: "Online",
    url: "",
    publishedAt: new Date().toISOString().slice(0, 10),
    quote: "",
    tone: "Positif",
    visualUsed: "Photo promo",
    keyMessages: [],
    spontaneous: false,
    reach: undefined,
    interactions: undefined,
    notes: "",
  };
}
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
  { id: "festival", label: "Festival" },
  { id: "corporate", label: "Lancement / Corporate" },
];

export default function PressRelationsPanel({
  onClose,
  onAskAlf,
  onNotify,
}: PressRelationsPanelProps) {
  const [store, setStore] = useState<PressStore>({ contacts: [], campaigns: [] });
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [tab, setTab] = useState<"retro" | "tracking" | "contacts" | "emailing" | "deliverables" | "clippings" | "report">("retro");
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
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [importingCsv, setImportingCsv] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [editingContact, setEditingContact] = useState<Partial<PressContact> | null>(null);
  const [contactEmailErr, setContactEmailErr] = useState<string | undefined>();

  // Deliverable editor & audit
  const [activeDeliverableId, setActiveDeliverableId] = useState<string>("");
  const [draftContent, setDraftContent] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [audit, setAudit] = useState<PressAuditResult | null>(null);

  // Clipping (Tear Sheet) form & edit mode
  const [clipForm, setClipForm] = useState<Partial<PressClipping>>(createEmptyClipForm);
  const [editingClipId, setEditingClipId] = useState<string | null>(null);

  // Bilan RP structured draft
  const [reportDraft, setReportDraft] = useState<PressReportData | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  // Emailing RP (ciblage, comptes, mode Brouillon IMAP / Envoi SMTP, aperçu)
  const [emailAccounts, setEmailAccounts] = useState<PressEmailAccountInfo[]>([]);
  const [emailAccount, setEmailAccount] = useState<PressEmailAccount>("thefrenchmiller");
  const [emailMode, setEmailMode] = useState<PressEmailMode>("draft");
  const [emailCircleFilter, setEmailCircleFilter] = useState<string>("ALL");
  const [emailStatusFilter, setEmailStatusFilter] = useState<string>("ALL");
  const [emailSearch, setEmailSearch] = useState<string>("");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [emailSubject, setEmailSubject] = useState<string>("");
  const [emailBody, setEmailBody] = useState<string>("");
  const [ccSecondaryEmails, setCcSecondaryEmails] = useState<boolean>(true);
  const [markAsFollowup, setMarkAsFollowup] = useState<boolean>(false);
  const [sendStage, setSendStage] = useState<"first" | "followup1" | "followup2">("first");
  const [emailCfg, setEmailCfg] = useState<PressEmailConfig | null>(null);
  const [savingEmailCfg, setSavingEmailCfg] = useState<boolean>(false);
  const [confirmSmtpReady, setConfirmSmtpReady] = useState<boolean>(false);
  const [sendingBatch, setSendingBatch] = useState<boolean>(false);
  const [emailAudit, setEmailAudit] = useState<PressAuditResult | null>(null);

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
    void getPressEmailAccountsApi().then((res) => {
      if (Array.isArray(res.accounts) && res.accounts.length > 0) {
        setEmailAccounts(res.accounts);
        const firstConfigured = res.accounts.find((a) => a.configured);
        if (firstConfigured) setEmailAccount(firstConfigured.id);
      }
    });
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
    const emails = em ? em.split(/[/;,]+/).map((s) => s.trim()).filter(Boolean) : [];
    if (emails.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) {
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

  useEffect(() => {
    setReportDraft(currentCampaign?.report ? { ...currentCampaign.report } : null);
    setEmailCfg(currentCampaign?.emailConfig ? { ...currentCampaign.emailConfig } : null);
    if (currentCampaign?.emailConfig) {
      setEmailSubject(currentCampaign.emailConfig.objetEmail || "");
      setEmailBody(currentCampaign.emailConfig.pitchCorps || "");
    }
    setEditingClipId(null);
    setClipForm(createEmptyClipForm());
    setConfirmSmtpReady(false);
    setEmailAudit(null);
  }, [currentCampaign?.id, currentCampaign?.updatedAt]);

  async function handleSaveRetroBoard(board: RetroplanningBoard) {
    if (!currentCampaign) return;
    const res = await upsertPressCampaignApi({ ...currentCampaign, retroBoard: board });
    setStore(res.store);
    onNotify("Rétroplanning enregistré", "Le planning stratégique Gantt a été sauvegardé.", "success");
  }

  async function handleUpdateContactTracking(contactId: string, patch: Partial<PressContactTracking>) {
    if (!currentCampaign) return;
    const prevTr: PressContactTracking = currentCampaign.contactTracking?.[contactId] || {
      priority: "P2 - Moyenne",
      status: "Non contacté",
      dateFirstSent: "",
      dateFollowup1: "",
      dateFollowup2: "",
      coverageType: "En attente",
      notes: "",
    };
    const res = await upsertPressCampaignApi({
      ...currentCampaign,
      contactTracking: {
        ...(currentCampaign.contactTracking || {}),
        [contactId]: { ...prevTr, ...patch },
      },
    });
    setStore(res.store);
  }

  async function handleSaveEmailConfig() {
    if (!currentCampaign || !emailCfg) return;
    setSavingEmailCfg(true);
    try {
      const nextCfg: PressEmailConfig = {
        ...emailCfg,
        objetEmail: emailSubject,
        pitchCorps: emailBody,
      };
      const res = await upsertPressCampaignApi({ ...currentCampaign, emailConfig: nextCfg });
      setStore(res.store);
      onNotify("Configuration sauvegardée", "Le modèle d'emailing HTML (Config_Campagne) est enregistré.", "success");
    } finally {
      setSavingEmailCfg(false);
    }
  }

  function applyEmailPreset(kind: "pitch" | "followup" | "accred", camp = currentCampaign) {
    if (!camp) return;
    setEmailAudit(null);
    setConfirmSmtpReady(false);
    if (kind === "followup") {
      setMarkAsFollowup(true);
      setEmailSubject(`Relance — {projet} ({ville} · {date})`);
      setEmailBody(
        [
          "Bonjour {prenom},",
          "",
          "Je me permets une courte relance au sujet de {projet} ({date}) pour {media}.",
          "Dites-moi si une écoute, une interview ou une accréditation vous intéresserait.",
          "",
          "Liens directs (sans pièce jointe) :",
          "• EPK & Photos HD (JPEG Print/Web) : {epk}",
          "• Écoute / Dossier privé : {ecoute}",
          "",
          "Merci et belle journée,",
          "{signature}",
        ].join("\n")
      );
      return;
    }
    if (kind === "accred") {
      setMarkAsFollowup(false);
      setEmailSubject(`Accréditation presse / photo — {projet} ({ville} · {date})`);
      setEmailBody(
        [
          "Bonjour {prenom},",
          "",
          "{projet} aura lieu à {ville} le {date}. Souhaitez-vous une accréditation presse ou photo, ou caler un entretien en amont pour {media} ?",
          "",
          "Dossier, line-up & photos HD (JPEG Print/Web) en lien direct : {epk}",
          "",
          "Merci pour votre retour,",
          "{signature}",
        ].join("\n")
      );
      return;
    }
    setMarkAsFollowup(false);
    const intro =
      camp.type === "festival"
        ? `{projet} dévoile sa programmation pour son édition à {ville} le {date}.`
        : camp.type === "tournee"
          ? `{projet} fait escale à {ville} le {date} dans le cadre de sa tournée.`
          : camp.type === "corporate"
            ? `{client} lance {projet} le {date} à {ville}.`
            : `{client} publie « {projet} » le {date} ({ville}).`;
    setEmailSubject(`{ville} — {projet} ({date})`);
    setEmailBody(
      [
        "Bonjour {prenom},",
        "",
        `${intro} Ce sujet pourrait intéresser le lectorat de {media} ({categorie}).`,
        "",
        "Dites-moi si une chronique, une annonce ou une interview vous intéresserait.",
        "Liens directs ci-dessous (zéro pièce jointe lourde) :",
        "• EPK & Photos HD (JPEG Print/Web) : {epk}",
        "• Écoute / Dossier privé : {ecoute}",
        "",
        "Merci et belle journée,",
        "{signature}",
      ].join("\n")
    );
  }

  function splitContactEmailsClient(raw?: string): { primary: string; secondary: string[] } {
    const parts = String(raw || "")
      .split(/[/;,]+/)
      .map((s) => s.trim())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    const uniq = Array.from(new Set(parts.map((e) => e.toLowerCase())));
    return { primary: uniq[0] || "", secondary: uniq.slice(1) };
  }

  function renderPreviewText(tpl: string, contact: PressContact | undefined): string {
    if (!currentCampaign || !contact) return tpl;
    const rawName = (contact.name || "").trim();
    const firstSeg = rawName.split(/[/,&]+/)[0]?.trim() || "";
    const prenom =
      !firstSeg || /^(equipe|équipe|redaction|rédaction|pole|pôle|service|contact|programmation|bureau)/i.test(firstSeg)
        ? "l'équipe"
        : firstSeg.split(/\s+/)[0] || "l'équipe";
    const map: Record<string, string> = {
      "{media}": contact.media || "",
      "{contact}": contact.name || contact.media || "",
      "{prenom}": prenom,
      "{categorie}": contact.category || contact.circle || "",
      "{cercle}": contact.circle || "",
      "{support}": contact.support || "",
      "{projet}": currentCampaign.projectName || currentCampaign.clientName || "",
      "{client}": currentCampaign.clientName || currentCampaign.projectName || "",
      "{ville}": currentCampaign.city || "",
      "{date}": currentCampaign.targetDate || "",
      "{epk}": currentCampaign.epkUrl || "[URL EPK]",
      "{ecoute}": currentCampaign.listeningUrl || "[URL écoute]",
      "{signature}":
        currentCampaign.pressContactName ||
        "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro",
    };
    let out = tpl;
    for (const [k, v] of Object.entries(map)) out = out.split(k).join(v);
    return out;
  }

  const emailFilteredContacts = store.contacts.filter((c) => {
    if (emailCircleFilter !== "ALL" && c.circle !== emailCircleFilter) return false;
    const st: PitchStatus = currentCampaign?.pitchStatuses[c.id] || "À cibler";
    if (emailStatusFilter === "UNCONTACTED" && st !== "À cibler") return false;
    if (emailStatusFilter !== "ALL" && emailStatusFilter !== "UNCONTACTED" && st !== emailStatusFilter) return false;
    const q = emailSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.media, c.name, c.email, c.category, c.support].some((v) =>
      String(v || "").toLowerCase().includes(q)
    );
  });

  function toggleEmailContact(id: string) {
    setSelectedContactIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 50) {
        onNotify("Limite de salve", "Maximum 50 contacts par salve pour préserver ta délivrabilité.", "info");
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleRunEmailBatch() {
    if (!currentCampaign) return;
    if (selectedContactIds.length === 0) {
      onNotify("Aucun destinataire", "Sélectionne au moins un média dans la colonne de gauche.", "warning");
      return;
    }
    if (!emailSubject.trim() || !emailBody.trim()) {
      onNotify("Contenu incomplet", "Renseigne l'objet et le corps de l'email.", "warning");
      return;
    }
    if (emailMode === "smtp" && !confirmSmtpReady) {
      setConfirmSmtpReady(true);
      return;
    }
    setSendingBatch(true);
    setConfirmSmtpReady(false);
    try {
      const res = await sendPressEmailBatchApi(currentCampaign.id, {
        contactIds: selectedContactIds,
        account: emailAccount,
        mode: emailMode,
        subjectTemplate: emailSubject,
        bodyTemplate: emailBody,
        emailConfig: emailCfg
          ? { ...emailCfg, objetEmail: emailSubject, pitchCorps: emailBody }
          : undefined,
        sendStage,
        ccSecondaryEmails,
        markAsFollowup: sendStage !== "first" || markAsFollowup,
      });
      setStore(res.store);
      onNotify(
        emailMode === "draft" ? "Brouillons IMAP créés" : "Envoi SMTP terminé",
        `${res.sent} réussi(s), ${res.failed} erreur(s), ${res.skipped} ignoré(s).`,
        res.failed > 0 ? "warning" : "success"
      );
      if (res.sent > 0 && res.failed === 0) {
        setSelectedContactIds([]);
      }
    } catch (err) {
      onNotify("Erreur emailing", err instanceof Error ? err.message : "Échec de la salve.", "warning");
    } finally {
      setSendingBatch(false);
    }
  }

  async function handleSaveReport(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!currentCampaign || !reportDraft) return;
    setSavingReport(true);
    try {
      const res = await upsertPressCampaignApi({ ...currentCampaign, report: reportDraft });
      setStore(res.store);
      onNotify("Bilan RP enregistré", "Les chiffres, objectifs, GEO et conclusions ont été sauvegardés.", "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Sauvegarde impossible.", "warning");
    } finally {
      setSavingReport(false);
    }
  }

  function toggleClipKeyMessage(code: "M1" | "M2" | "M3") {
    const current = clipForm.keyMessages || [];
    const next = current.includes(code)
      ? current.filter((m) => m !== code)
      : [...current, code];
    setClipForm({ ...clipForm, keyMessages: next });
  }

  async function handleAddClipping(e: React.FormEvent) {
    e.preventDefault();
    if (!currentCampaign || !clipForm.media?.trim() || !clipForm.title?.trim()) return;
    const clipping: PressClipping = {
      id: editingClipId || `clip-${Date.now().toString(36)}`,
      media: clipForm.media.trim(),
      circle: (clipForm.circle as PressCircle) || "Webzine Specialise",
      title: clipForm.title.trim(),
      format: (clipForm.format as PressClippingFormat) || "Article",
      edition: (clipForm.edition as PressEditionType) || "Online",
      url: (clipForm.url || "").trim(),
      publishedAt: clipForm.publishedAt || new Date().toISOString().slice(0, 10),
      quote: (clipForm.quote || "").trim(),
      tone: (clipForm.tone as PressTone) || "Positif",
      visualUsed: (clipForm.visualUsed as PressVisualUsed) || "Aucun",
      keyMessages: clipForm.keyMessages || [],
      spontaneous: Boolean(clipForm.spontaneous),
      reach: clipForm.reach !== undefined && String(clipForm.reach) !== "" ? Number(clipForm.reach) : undefined,
      interactions:
        clipForm.interactions !== undefined && String(clipForm.interactions) !== ""
          ? Number(clipForm.interactions)
          : undefined,
      notes: (clipForm.notes || "").trim() || undefined,
    };
    const nextClippings = editingClipId
      ? currentCampaign.clippings.map((c) => (c.id === editingClipId ? clipping : c))
      : [clipping, ...currentCampaign.clippings];
    const res = await upsertPressCampaignApi({
      ...currentCampaign,
      clippings: nextClippings,
    });
    setStore(res.store);
    setEditingClipId(null);
    setClipForm(createEmptyClipForm());
    onNotify(
      editingClipId ? "Retombée mise à jour" : "Retombée ajoutée",
      `"${clipping.media}" enregistré dans la revue de presse.`,
      "success"
    );
  }

  async function handleDeleteClipping(clipId: string) {
    if (!currentCampaign) return;
    const nextClippings = currentCampaign.clippings.filter((c) => c.id !== clipId);
    const res = await upsertPressCampaignApi({ ...currentCampaign, clippings: nextClippings });
    setStore(res.store);
    if (editingClipId === clipId) {
      setEditingClipId(null);
      setClipForm(createEmptyClipForm());
    }
  }

  // Métriques temps réel pour Retombées & Bilan RP
  const liveMetrics = (() => {
    const clips = currentCampaign?.clippings || [];
    const total = clips.length;
    const pitched = Object.values(currentCampaign?.pitchStatuses || {}).filter((s) => s !== "À cibler").length;
    const pos = clips.filter((c) => c.tone === "Positif").length;
    const neu = clips.filter((c) => c.tone === "Neutre").length;
    const neg = clips.filter((c) => c.tone === "Négatif").length;
    const withVisual = clips.filter((c) => c.visualUsed && c.visualUsed !== "Aucun").length;
    const spontaneous = clips.filter((c) => c.spontaneous).length;
    const printCount = clips.filter((c) => c.edition === "Print" || c.edition === "Print + Online").length;
    const totalReach = clips.reduce((s, c) => s + (Number(c.reach) || 0), 0);
    const totalInteractions = clips.reduce((s, c) => s + (Number(c.interactions) || 0), 0);
    const km = (code: "M1" | "M2" | "M3") => {
      const n = clips.filter((c) => (c.keyMessages || []).includes(code)).length;
      return { count: n, pct: total ? Math.round((n / total) * 100) : 0 };
    };
    return {
      total,
      pitched,
      pos,
      neu,
      neg,
      posPct: total ? Math.round((pos / total) * 100) : 0,
      withVisual,
      visualPct: total ? Math.round((withVisual / total) * 100) : 0,
      spontaneous,
      printCount,
      totalReach,
      totalInteractions,
      m1: km("M1"),
      m2: km("M2"),
      m3: km("M3"),
    };
  })();

  function askAlfExecutiveSummary() {
    if (!currentCampaign || !reportDraft) return;
    const quotes = currentCampaign.clippings
      .filter((c) => c.quote)
      .slice(0, 5)
      .map((c) => `- ${c.media} : « ${c.quote} »`)
      .join("\n");
    onAskAlf(
      [
        `Applique le skill relations-presse (protocole The French Miller, Déclaration de Barcelone sans EVP brute, ton factuel, zéro superlatif).`,
        `Rédige un résumé exécutif client (5 à 6 lignes) et 3 recommandations opérationnelles pour le bilan RP de "${currentCampaign.projectName}" (${currentCampaign.clientName}).`,
        `Données réelles : ${liveMetrics.pitched} médias contactés, ${liveMetrics.total} retombées (${liveMetrics.posPct}% positives, ${liveMetrics.visualPct}% avec visuel officiel, ${liveMetrics.printCount} print, ${liveMetrics.spontaneous} spontanées), portée cumulée ${liveMetrics.totalReach.toLocaleString("fr-FR")}, interactions ${liveMetrics.totalInteractions.toLocaleString("fr-FR")}.`,
        reportDraft.keyMessage1 ? `Message clé M1 (${liveMetrics.m1.pct}%) : ${reportDraft.keyMessage1}` : "",
        reportDraft.keyMessage2 ? `Message clé M2 (${liveMetrics.m2.pct}%) : ${reportDraft.keyMessage2}` : "",
        reportDraft.referredClicks ? `Clics référés analytics : ${reportDraft.referredClicks}` : "",
        reportDraft.businessSignals ? `Signaux business : ${reportDraft.businessSignals}` : "",
        reportDraft.geoPresenceStatus !== "Non testé" ? `Visibilité IA (GEO) : ${reportDraft.geoPresenceStatus} (${reportDraft.geoAuthoritySources || "sources à préciser"})` : "",
        quotes ? `Citations clés :\n${quotes}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      "editorial"
    );
  }

  const uniqueCategories = Array.from(
    new Set(store.contacts.map((c) => c.category).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, "fr"));

  function normalizeExternalUrl(raw?: string): string {
    const s = String(raw || "").trim();
    if (!s || /^non communiqu/i.test(s)) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/^www\.|\.[a-z]{2,}/i.test(s)) return `https://${s}`;
    return "";
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportingCsv(true);
    try {
      const text = await file.text();
      const res = await importPressContactsCsvApi(text);
      setStore(res.store);
      onNotify(
        "Import CSV terminé",
        `${res.imported} ajouté(s), ${res.updated} mis à jour (${res.total} contacts au total).`,
        "success"
      );
    } catch (err) {
      onNotify("Erreur import CSV", err instanceof Error ? err.message : "Format CSV non reconnu.", "warning");
    } finally {
      setImportingCsv(false);
    }
  }

  const filteredContacts = store.contacts.filter((c) => {
    if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
    if (circleFilter !== "ALL" && c.circle !== circleFilter) return false;
    const q = contactSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.category, c.media, c.support, c.name, c.email, c.phone, c.address, c.website].some((v) =>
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
      "editorial"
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
              Charte Scène &amp; Lumière (5W+Combien, zéro superlatif, visuels JPEG Print/Web) · Base presse 21 catégories · Nétiquette/Crise · Tear Sheets &amp; Bilan Barcelone.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {currentCampaign && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    openExternalUrl(
                      `http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/export-html`
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90"
                >
                  <IconFileText size={13} />Aperçu / PDF
                </button>
                <a
                  href={`http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/export`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                >
                  <IconDownload size={13} />Bilan MD
                </a>
              </>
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
                    { id: "tracking", label: "Suivi Campagne" },
                    { id: "emailing", label: `Emailing (${currentCampaign?.emailLogs?.length ?? 0})` },
                    { id: "contacts", label: `Fichier Presse (${store.contacts.length})` },
                    { id: "deliverables", label: `Livrables (${currentCampaign?.deliverables.length ?? 0})` },
                    { id: "clippings", label: `Retombées (${currentCampaign?.clippings.length ?? 0})` },
                    { id: "report", label: "Bilan RP" },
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
              {/* ONGLET 1 : RÉTROPLANNING STRATÉGIQUE GANTT 100 % ÉDITABLE */}
              {tab === "retro" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Crée une campagne à gauche pour générer automatiquement son rétroplanning stratégique Gantt et ses livrables RP.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <PressRetroplanningBoard
                      campaign={currentCampaign}
                      onSaveBoard={handleSaveRetroBoard}
                      onNotify={onNotify}
                    />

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
                  </div>
                )
              )}

              {/* ONGLET 2 : DASHBOARD & SUIVI OPÉRATIONNEL DE CAMPAGNE RP (SUIVI_RELATION_PRESSE.xlsx) */}
              {tab === "tracking" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Sélectionne ou crée une campagne RP pour accéder au Dashboard KPI, à l'entonnoir et au tableau de suivi 16 colonnes.
                  </div>
                ) : (
                  <PressTrackingDashboard
                    campaign={currentCampaign}
                    contacts={store.contacts}
                    onUpdateTracking={handleUpdateContactTracking}
                    onSendSelectedToEmailing={(ids, stage) => {
                      setSelectedContactIds(ids.slice(0, 50));
                      setSendStage(stage);
                      if (stage !== "first") {
                        applyEmailPreset("followup");
                      }
                      setTab("emailing");
                      onNotify(
                        "Contacts transférés vers Emailing",
                        `${Math.min(ids.length, 50)} média(s) prêt(s) pour ${stage === "first" ? "le 1er envoi" : stage === "followup1" ? "la Relance 1" : "la Relance 2"}.`,
                        "info"
                      );
                    }}
                  />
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
                        <option value="ALL">Tous les cercles / catégories (21)</option>
                        {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                      </select>
                      {uniqueCategories.length > 0 && (
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className="text-xs px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text max-w-[220px]"
                        >
                          <option value="ALL">Toutes les catégories ({uniqueCategories.length})</option>
                          {uniqueCategories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      )}
                      <input
                        type="search"
                        value={contactSearch}
                        onChange={(e) => setContactSearch(e.target.value)}
                        placeholder="Rechercher média, support, contact, email, ville..."
                        className="text-xs px-3 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text min-w-[220px]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent font-medium hover:bg-alf-accent/20 cursor-pointer">
                        {importingCsv ? "Import..." : "Importer CSV"}
                        <input
                          type="file"
                          accept=".csv,.tsv,.txt"
                          onChange={handleCsvFileChange}
                          className="hidden"
                        />
                      </label>
                      <a
                        href="http://127.0.0.1:3001/press/contacts/export-csv"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                      >
                        <IconDownload size={12} />CSV
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setContactEmailErr(undefined);
                          setEditingContact({ circle: "Webzine Specialise", category: "Webzine Specialise", support: "" });
                        }}
                        className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90"
                      >
                        <IconPlus size={13} />Ajouter
                      </button>
                    </div>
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
                                {c.name && <span className="text-alf-muted">· {c.name}</span>}
                                <span className="px-2 py-0.5 rounded-full border border-alf-accent/40 bg-alf-accent/10 text-alf-accent text-[10px] font-semibold">
                                  {c.circle}
                                </span>
                                {c.category && (
                                  <span className="px-2 py-0.5 rounded-full border border-alf-border bg-alf-surface text-alf-muted text-[10px]">
                                    {c.category}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-alf-muted">
                                {c.support ? `${c.support} · ` : ""}
                                {c.email || "(sans email)"}
                                {c.phone && !/^non communiqu/i.test(c.phone) ? ` · ${c.phone}` : ""}
                              </div>
                              {(c.address || c.city) && (
                                <div className="text-[11px] text-alf-muted/80">
                                  {c.address || c.city}
                                </div>
                              )}
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {normalizeExternalUrl(c.website) && (
                                  <button
                                    type="button"
                                    onClick={() => openExternalUrl(normalizeExternalUrl(c.website))}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-alf-border bg-alf-surface text-[11px] text-alf-text hover:border-alf-accent"
                                  >
                                    <IconGlobe size={11} />{c.website}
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

              {/* ONGLET EMAILING RP (CIBLAGE, BROUILLONS IMAP THUNDERBIRD & ENVOI DIRECT SMTP) */}
              {tab === "emailing" && (
                !currentCampaign ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Sélectionne ou crée une campagne RP pour préparer tes envois personnalisés (Brouillons Thunderbird ou Envoi direct SMTP).
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                      {/* Colonne gauche : Sélection des destinataires */}
                      <div className="xl:col-span-5 flex flex-col rounded-xl border border-alf-border bg-alf-bg/60 overflow-hidden max-h-[680px]">
                        <div className="p-3 border-b border-alf-border space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-alf-text">
                              1. Destinataires ({selectedContactIds.length} / 50 max)
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const valid = emailFilteredContacts
                                    .filter((c) => Boolean(splitContactEmailsClient(c.email).primary))
                                    .slice(0, 50)
                                    .map((c) => c.id);
                                  setSelectedContactIds(valid);
                                }}
                                className="px-2 py-0.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20 text-[11px]"
                              >
                                Sélectionner filtrés
                              </button>
                              {selectedContactIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedContactIds([])}
                                  className="px-2 py-0.5 rounded border border-alf-border text-alf-muted hover:text-alf-text text-[11px]"
                                >
                                  Vider
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={emailCircleFilter}
                              onChange={(e) => setEmailCircleFilter(e.target.value)}
                              className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                            >
                              <option value="ALL">Tous les cercles (21)</option>
                              {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                            </select>
                            <select
                              value={emailStatusFilter}
                              onChange={(e) => setEmailStatusFilter(e.target.value)}
                              className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                            >
                              <option value="ALL">Tous statuts</option>
                              <option value="UNCONTACTED">Non encore contactés</option>
                              {PITCH_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </div>
                          <input
                            type="search"
                            value={emailSearch}
                            onChange={(e) => setEmailSearch(e.target.value)}
                            placeholder="Filtrer par média, rédacteur, email..."
                            className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                          />
                        </div>

                        <div className="flex-1 overflow-y-auto divide-y divide-alf-border/60">
                          {emailFilteredContacts.length === 0 ? (
                            <div className="p-4 text-center text-alf-muted">Aucun contact pour ce filtre.</div>
                          ) : (
                            emailFilteredContacts.map((c) => {
                              const parsed = splitContactEmailsClient(c.email);
                              const hasEmail = Boolean(parsed.primary);
                              const checked = selectedContactIds.includes(c.id);
                              const st: PitchStatus = currentCampaign.pitchStatuses[c.id] || "À cibler";
                              return (
                                <label
                                  key={c.id}
                                  className={`flex items-start gap-2.5 p-2.5 cursor-pointer transition-colors ${
                                    checked ? "bg-alf-accent/10" : "hover:bg-alf-surface/40"
                                  } ${!hasEmail ? "opacity-50" : ""}`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={!hasEmail}
                                    checked={checked}
                                    onChange={() => toggleEmailContact(c.id)}
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-alf-text truncate">{c.media}</span>
                                      <span className="px-1.5 py-0.5 rounded bg-alf-surface border border-alf-border text-[10px] text-alf-muted shrink-0">
                                        {st}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-alf-muted truncate">
                                      {hasEmail ? parsed.primary : "(pas d'email valide)"}
                                      {parsed.secondary.length > 0 ? ` (+${parsed.secondary.length} Cc)` : ""}
                                    </div>
                                    <div className="text-[10px] text-alf-muted/80 truncate">{c.circle}</div>
                                  </div>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Colonne droite : Paramètres d'envoi, rédaction & aperçu */}
                      <div className="xl:col-span-7 space-y-3">
                        <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                          <div className="font-semibold text-alf-text">2. Boîte expéditrice & mode d'envoi</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <label className="space-y-1 text-alf-muted">
                              Compte expéditeur
                              <select
                                value={emailAccount}
                                onChange={(e) => setEmailAccount(e.target.value as PressEmailAccount)}
                                className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                              >
                                {(emailAccounts.length > 0
                                  ? emailAccounts
                                  : [
                                      { id: "thefrenchmiller" as PressEmailAccount, label: "The French Miller", address: "", configured: true },
                                      { id: "wearerockmetal" as PressEmailAccount, label: "We Are Rock Metal", address: "", configured: true },
                                      { id: "yahoo" as PressEmailAccount, label: "Yahoo", address: "", configured: true },
                                    ]
                                ).map((acc) => (
                                  <option key={acc.id} value={acc.id}>
                                    {acc.label}{acc.address ? ` (${acc.address})` : ""}{!acc.configured ? " — non configuré" : ""}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="space-y-1 text-alf-muted">
                              <span>Mode d'exécution</span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => { setEmailMode("draft"); setConfirmSmtpReady(false); }}
                                  className={`px-2.5 py-1.5 rounded border font-medium transition-colors ${
                                    emailMode === "draft"
                                      ? "border-alf-accent bg-alf-accent/15 text-alf-accent"
                                      : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
                                  }`}
                                >
                                  Brouillon IMAP
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setEmailMode("smtp"); setConfirmSmtpReady(false); }}
                                  className={`px-2.5 py-1.5 rounded border font-medium transition-colors ${
                                    emailMode === "smtp"
                                      ? "border-alf-cta bg-alf-cta/15 text-alf-cta"
                                      : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
                                  }`}
                                >
                                  Envoi SMTP direct
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Format HTML Riche (Config_Campagne) vs Texte sobre + Étape Suivi */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 border-t border-alf-border/60">
                            <div className="space-y-1 text-alf-muted">
                              <span>Format de l'email</span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => emailCfg && setEmailCfg({ ...emailCfg, useHtmlMode: true })}
                                  className={`px-2 py-1 rounded border text-[11px] font-medium ${
                                    emailCfg?.useHtmlMode
                                      ? "border-alf-accent bg-alf-accent/15 text-alf-accent"
                                      : "border-alf-border bg-alf-panel text-alf-muted"
                                  }`}
                                >
                                  HTML Riche (Agence)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => emailCfg && setEmailCfg({ ...emailCfg, useHtmlMode: false })}
                                  className={`px-2 py-1 rounded border text-[11px] font-medium ${
                                    !emailCfg?.useHtmlMode
                                      ? "border-alf-accent bg-alf-accent/15 text-alf-accent"
                                      : "border-alf-border bg-alf-panel text-alf-muted"
                                  }`}
                                >
                                  Texte sobre
                                </button>
                              </div>
                            </div>
                            <label className="space-y-1 text-alf-muted">
                              Étape de suivi (maj auto Suivi Campagne)
                              <select
                                value={sendStage}
                                onChange={(e) => {
                                  const st = e.target.value as "first" | "followup1" | "followup2";
                                  setSendStage(st);
                                  setMarkAsFollowup(st !== "first");
                                }}
                                className="w-full px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                              >
                                <option value="first">1er Envoi (Date 1er Envoi)</option>
                                <option value="followup1">Relance 1 (Date Relance 1)</option>
                                <option value="followup2">Relance 2 (Date Relance 2)</option>
                              </select>
                            </label>
                          </div>

                          {/* Modèles rapides & variables */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-alf-muted">Pré-remplir :</span>
                            <button type="button" onClick={() => applyEmailPreset("pitch")} className="px-2 py-0.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent text-[11px]">
                              Pitch initial
                            </button>
                            <button type="button" onClick={() => applyEmailPreset("followup")} className="px-2 py-0.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent text-[11px]">
                              Relance J+7
                            </button>
                            <button type="button" onClick={() => applyEmailPreset("accred")} className="px-2 py-0.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent text-[11px]">
                              Accréditation / ITW
                            </button>
                            {currentCampaign.deliverables.length > 0 && (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  const d = currentCampaign.deliverables.find((x) => x.id === e.target.value);
                                  if (d) {
                                    setEmailSubject(d.title);
                                    setEmailBody(d.content);
                                  }
                                  e.target.value = "";
                                }}
                                className="px-2 py-0.5 rounded bg-alf-panel border border-alf-border text-alf-text text-[11px]"
                              >
                                <option value="">Charger un livrable…</option>
                                {currentCampaign.deliverables.map((d) => (
                                  <option key={d.id} value={d.id}>{d.title}</option>
                                ))}
                              </select>
                            )}
                          </div>

                          <input
                            value={emailSubject}
                            onChange={(e) => { setEmailSubject(e.target.value); setConfirmSmtpReady(false); }}
                            placeholder="Objet de l'email (supporte {media}, {projet}, {ville}, {date}...)"
                            className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text font-medium"
                          />

                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] text-alf-muted mr-1">Variables :</span>
                            {["{prenom}", "{media}", "{categorie}", "{projet}", "{client}", "{ville}", "{date}", "{epk}", "{ecoute}"].map((tok) => (
                              <button
                                key={tok}
                                type="button"
                                onClick={() => setEmailBody((prev) => `${prev}${prev.endsWith(" ") || prev.endsWith("\n") || !prev ? "" : " "}${tok}`)}
                                className="px-1.5 py-0.5 rounded bg-alf-surface border border-alf-border text-[10px] font-mono text-alf-muted hover:text-alf-text hover:border-alf-accent"
                              >
                                {tok}
                              </button>
                            ))}
                          </div>

                          <textarea
                            rows={6}
                            value={emailBody}
                            onChange={(e) => { setEmailBody(e.target.value); setConfirmSmtpReady(false); }}
                            placeholder="Pitch / corps de l'email personnalisé..."
                            className="w-full px-2.5 py-2 rounded bg-alf-panel border border-alf-border text-alf-text font-mono leading-relaxed"
                          />

                          {/* Bloc Config_Campagne complet (HTML Riche) */}
                          {emailCfg?.useHtmlMode && (
                            <div className="p-3 rounded-lg border border-alf-border bg-alf-panel/60 space-y-2 text-[11px]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-alf-text">Configuration Email HTML (Config_Campagne)</span>
                                <button
                                  type="button"
                                  disabled={savingEmailCfg}
                                  onClick={handleSaveEmailConfig}
                                  className="px-2.5 py-0.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20 font-medium"
                                >
                                  {savingEmailCfg ? "Sauvegarde..." : "Enregistrer la config"}
                                </button>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                <input value={emailCfg.typeCampagne} onChange={(e) => setEmailCfg({ ...emailCfg, typeCampagne: e.target.value })} placeholder="Type_Campagne (ex. RELATIONS PRESSE // SORTIE)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.tag} onChange={(e) => setEmailCfg({ ...emailCfg, tag: e.target.value })} placeholder="Tag (ex. // NOUVEAU SINGLE & CLIP)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.titrePrincipal} onChange={(e) => setEmailCfg({ ...emailCfg, titrePrincipal: e.target.value })} placeholder="Titre_Principal (ex. NOM ARTISTE — « TITRE »)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.imagePrincipaleUrl} onChange={(e) => setEmailCfg({ ...emailCfg, imagePrincipaleUrl: e.target.value })} placeholder="Image_Principale_URL (https://.../cover.jpg)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.bouton1Texte} onChange={(e) => setEmailCfg({ ...emailCfg, bouton1Texte: e.target.value })} placeholder="Bouton_1_Texte (ex. ▶ Écouter en avant-première)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.bouton1Url} onChange={(e) => setEmailCfg({ ...emailCfg, bouton1Url: e.target.value })} placeholder="Bouton_1_URL (https://disco.ac/...)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.bouton2Texte} onChange={(e) => setEmailCfg({ ...emailCfg, bouton2Texte: e.target.value })} placeholder="Bouton_2_Texte (ex. 📁 Kit Presse & Photos HD)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.bouton2Url} onChange={(e) => setEmailCfg({ ...emailCfg, bouton2Url: e.target.value })} placeholder="Bouton_2_URL (https://drive.google.com/...)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                <input value={emailCfg.encartTitre} onChange={(e) => setEmailCfg({ ...emailCfg, encartTitre: e.target.value })} placeholder="Encart_Titre (ex. Repères & Fiche technique)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                                <input value={emailCfg.galeriePhotosUrls} onChange={(e) => setEmailCfg({ ...emailCfg, galeriePhotosUrls: e.target.value })} placeholder="Galerie_Photos_URLs (séparées par virgules)" className="px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                              </div>
                              <textarea rows={3} value={emailCfg.encartLignes} onChange={(e) => setEmailCfg({ ...emailCfg, encartLignes: e.target.value })} placeholder="Encart_Lignes (une ligne par puce : • Sortie : ... • FFO : ...)" className="w-full px-2 py-1 rounded bg-alf-bg border border-alf-border text-alf-text" />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-alf-muted">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input type="checkbox" checked={ccSecondaryEmails} onChange={(e) => setCcSecondaryEmails(e.target.checked)} />
                                <span>Emails secondaires en Cc</span>
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input type="checkbox" checked={markAsFollowup} onChange={(e) => setMarkAsFollowup(e.target.checked)} />
                                <span>Statut « Relancé »</span>
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await auditPressTextApi(`${emailSubject}\n\n${emailBody}`, "pitch");
                                setEmailAudit(res);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent text-[11px] hover:bg-alf-accent/20"
                            >
                              <IconSparkles size={12} />Auditer le pitch
                            </button>
                          </div>

                          {emailAudit && (
                            <div className="p-2.5 rounded-lg border border-alf-border bg-alf-surface/50 space-y-1 text-[11px]">
                              <div className="font-semibold text-alf-text">
                                Score qualité RP : {emailAudit.score}/100 ({emailAudit.wordCount} mots · {emailAudit.lineCount} lignes)
                              </div>
                              {emailAudit.warnings.map((w, i) => <div key={i} className="text-alf-danger">• {w}</div>)}
                              {emailAudit.okChecks.map((ok, i) => <div key={i} className="text-alf-success">✓ {ok}</div>)}
                            </div>
                          )}

                          {/* Aperçu temps réel (HTML visuel ou Texte) sur le 1er destinataire sélectionné */}
                          {selectedContactIds.length > 0 && (() => {
                            const previewContact = store.contacts.find((c) => c.id === selectedContactIds[0]);
                            if (!previewContact) return null;
                            const parsed = splitContactEmailsClient(previewContact.email);
                            const gallery = (emailCfg?.galeriePhotosUrls || "")
                              .split(/[\n,;]+/)
                              .map((s) => s.trim())
                              .filter((u) => /^https?:\/\//i.test(u))
                              .slice(0, 3);
                            return (
                              <div className="p-3 rounded-lg border border-alf-border bg-alf-panel/80 space-y-2 text-[11px]">
                                <div className="text-[10px] uppercase tracking-wider font-semibold text-alf-accent">
                                  Aperçu {emailCfg?.useHtmlMode ? "HTML riche" : "texte"} ({previewContact.media})
                                </div>
                                <div className="text-alf-muted">
                                  <strong className="text-alf-text">À :</strong> {parsed.primary}
                                  {ccSecondaryEmails && parsed.secondary.length > 0 ? ` · Cc : ${parsed.secondary.join(", ")}` : ""}
                                </div>
                                <div className="text-alf-muted">
                                  <strong className="text-alf-text">Objet :</strong> {renderPreviewText(emailSubject, previewContact)}
                                </div>
                                {emailCfg?.useHtmlMode ? (
                                  <div className="rounded-lg border border-slate-700 bg-[#0b1120] text-slate-100 overflow-hidden">
                                    <div className="px-4 py-3 border-b-2 border-[#ea580c] bg-[#0f172a]">
                                      <div className="text-[9px] font-bold uppercase tracking-widest text-[#ea580c]">
                                        {renderPreviewText(emailCfg.typeCampagne, previewContact)}
                                      </div>
                                      {emailCfg.tag && (
                                        <div className="text-[10px] font-mono text-slate-400">{renderPreviewText(emailCfg.tag, previewContact)}</div>
                                      )}
                                      <div className="text-sm font-bold text-white mt-1">
                                        {renderPreviewText(emailCfg.titrePrincipal || emailSubject, previewContact)}
                                      </div>
                                    </div>
                                    <div className="p-4 space-y-3">
                                      <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">
                                        {renderPreviewText(emailBody, previewContact)}
                                      </div>
                                      {emailCfg.imagePrincipaleUrl && /^https?:\/\//i.test(emailCfg.imagePrincipaleUrl) && (
                                        <img src={emailCfg.imagePrincipaleUrl} alt="Visuel" className="w-full max-h-44 object-cover rounded border border-slate-700" />
                                      )}
                                      <div className="flex flex-wrap gap-2">
                                        {emailCfg.bouton1Url && (
                                          <span className="inline-block px-3 py-1.5 rounded bg-[#ea580c] text-white font-bold text-[11px]">
                                            {emailCfg.bouton1Texte || "Écouter"}
                                          </span>
                                        )}
                                        {emailCfg.bouton2Url && (
                                          <span className="inline-block px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-slate-100 font-semibold text-[11px]">
                                            {emailCfg.bouton2Texte || "Kit Presse & Photos HD"}
                                          </span>
                                        )}
                                      </div>
                                      {emailCfg.encartLignes.trim() && (
                                        <div className="p-2.5 rounded bg-[#0f172a] border border-slate-800 border-l-2 border-l-[#ea580c] space-y-1">
                                          {emailCfg.encartTitre && (
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400">{emailCfg.encartTitre}</div>
                                          )}
                                          <div className="whitespace-pre-wrap text-slate-300 text-[11px]">{renderPreviewText(emailCfg.encartLignes, previewContact)}</div>
                                        </div>
                                      )}
                                      {gallery.length > 0 && (
                                        <div className="grid grid-cols-3 gap-1.5">
                                          {gallery.map((u, idx) => (
                                            <img key={idx} src={u} alt={`Photo ${idx + 1}`} className="w-full h-16 object-cover rounded border border-slate-700" />
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <pre className="whitespace-pre-wrap font-sans text-alf-text/90 pt-1 border-t border-alf-border/60 max-h-36 overflow-y-auto">
                                    {renderPreviewText(emailBody, previewContact)}
                                  </pre>
                                )}
                              </div>
                            );
                          })()}

                          {/* Bouton d'exécution + garde-fou SMTP */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {confirmSmtpReady && emailMode === "smtp" ? (
                              <div className="flex flex-wrap items-center gap-2 w-full p-2.5 rounded-lg border border-alf-cta/60 bg-alf-cta/10">
                                <span className="text-alf-text font-medium flex-1">
                                  Confirmer l'envoi direct SMTP vers <strong>{selectedContactIds.length}</strong> média(s) (cadence 1,5 s entre chaque email) ?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmSmtpReady(false)}
                                  className="px-2.5 py-1 rounded border border-alf-border text-alf-muted"
                                >
                                  Annuler
                                </button>
                                <button
                                  type="button"
                                  disabled={sendingBatch}
                                  onClick={handleRunEmailBatch}
                                  className="px-3 py-1 rounded bg-alf-cta text-white font-semibold hover:opacity-90"
                                >
                                  {sendingBatch ? "Envoi en cours..." : "Oui, envoyer maintenant"}
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="text-[11px] text-alf-muted">
                                  {emailMode === "draft"
                                    ? "Mode Draft-First : génère les brouillons dans Thunderbird, aucun envoi immédiat."
                                    : "Mode SMTP direct : envoie avec pause anti-spam (1,5 s) et met à jour les statuts."}
                                </span>
                                <button
                                  type="button"
                                  disabled={sendingBatch || selectedContactIds.length === 0}
                                  onClick={handleRunEmailBatch}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-alf-cta text-white font-semibold hover:opacity-90 disabled:opacity-50"
                                >
                                  <IconMail size={14} />
                                  {sendingBatch
                                    ? "Traitement en cours..."
                                    : emailMode === "draft"
                                      ? `Créer ${selectedContactIds.length} brouillon(s) Thunderbird`
                                      : `Envoyer ${selectedContactIds.length} email(s) via SMTP`}
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Journal des envois de la campagne */}
                        {(currentCampaign.emailLogs || []).length > 0 && (
                          <div className="p-3.5 rounded-xl border border-alf-border bg-alf-bg/60 space-y-2">
                            <div className="font-semibold text-alf-text">
                              Journal des envois ({currentCampaign.emailLogs.length})
                            </div>
                            <div className="max-h-48 overflow-y-auto divide-y divide-alf-border/50 text-[11px]">
                              {currentCampaign.emailLogs.slice(0, 40).map((log) => (
                                <div key={log.id} className="py-1.5 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-semibold text-alf-text">{log.media}</span>
                                    <span className="text-alf-muted"> · {log.recipient}</span>
                                    <span className="text-alf-muted"> · {log.mode === "draft" ? "Brouillon" : "SMTP"} ({log.account})</span>
                                    {log.status === "error" && (
                                      <div className="text-alf-danger truncate">{log.detail}</div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${log.status === "ok" ? "bg-alf-success/15 text-alf-success" : "bg-alf-danger/15 text-alf-danger"}`}>
                                      {log.status === "ok" ? "OK" : "Erreur"}
                                    </span>
                                    <span className="text-[10px] text-alf-muted">{log.sentAt.slice(0, 16).replace("T", " ")}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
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
                      <button type="button" onClick={() => handleGenerateDeliverable("communique", "festival")} className="text-xs px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent">+ CP Festival</button>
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
                                <IconSparkles size={13} />Auditer (5W+Combien · superlatifs · JPEG)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openExternalUrl(
                                    `http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/deliverables/${encodeURIComponent(activeDeliverable.id)}/export-html`
                                  )
                                }
                                title="Aperçu imprimable A4 aux couleurs officielles Scène & Lumière (Enregistrer d'abord si modifié)"
                                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                              >
                                <IconFileText size={13} />Aperçu A4 / PDF
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onAskAlf(
                                    `Relis et peaufine ce document RP (${activeDeliverable.kind}) selon le protocole The French Miller (factuel, zéro superlatif, 5W, concis, 3e personne pour bio) :\n\n${draftContent}`,
                                    "editorial"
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
                    {/* Bandeau KPI temps réel */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Retombées</div>
                        <div className="text-lg font-bold text-alf-text mt-0.5">{liveMetrics.total}</div>
                        <div className="text-[10px] text-alf-muted">{liveMetrics.printCount} print · {liveMetrics.spontaneous} spont.</div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Tonalité pos.</div>
                        <div className="text-lg font-bold text-alf-success mt-0.5">{liveMetrics.posPct} %</div>
                        <div className="text-[10px] text-alf-muted">{liveMetrics.pos} pos · {liveMetrics.neu} neu · {liveMetrics.neg} nég</div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Visuels officiels</div>
                        <div className="text-lg font-bold text-alf-accent mt-0.5">{liveMetrics.visualPct} %</div>
                        <div className="text-[10px] text-alf-muted">{liveMetrics.withVisual}/{liveMetrics.total} illustrées</div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Portée cumulée</div>
                        <div className="text-lg font-bold text-alf-text mt-0.5">{liveMetrics.totalReach.toLocaleString("fr-FR")}</div>
                        <div className="text-[10px] text-alf-muted">audience estimée</div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-bg/60">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Interactions</div>
                        <div className="text-lg font-bold text-alf-text mt-0.5">{liveMetrics.totalInteractions.toLocaleString("fr-FR")}</div>
                        <div className="text-[10px] text-alf-muted">clics / vues / partages</div>
                      </div>
                    </div>

                    {/* Formulaire enrichi d'ajout / modification de publication */}
                    <form onSubmit={handleAddClipping} className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-alf-text">
                          {editingClipId ? "Modifier la retombée presse" : "Enregistrer une publication / retombée (Tear Sheet)"}
                        </span>
                        {editingClipId && (
                          <button
                            type="button"
                            onClick={() => { setEditingClipId(null); setClipForm(createEmptyClipForm()); }}
                            className="text-[11px] text-alf-muted hover:text-alf-text"
                          >
                            Annuler l'édition
                          </button>
                        )}
                      </div>

                      <datalist id="alf-press-media-list">
                        {store.contacts.map((c) => (
                          <option key={c.id} value={c.media} />
                        ))}
                      </datalist>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input
                          required
                          list="alf-press-media-list"
                          value={clipForm.media || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const match = store.contacts.find((c) => c.media.toLowerCase() === val.trim().toLowerCase());
                            setClipForm({
                              ...clipForm,
                              media: val,
                              ...(match ? { circle: match.circle } : {}),
                            });
                          }}
                          placeholder="Média / Radio / Créateur *"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <input
                          required
                          value={clipForm.title || ""}
                          onChange={(e) => setClipForm({ ...clipForm, title: e.target.value })}
                          placeholder="Titre de l'article / angle retenu *"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <input
                          value={clipForm.url || ""}
                          onChange={(e) => setClipForm({ ...clipForm, url: e.target.value })}
                          placeholder="URL publiée ou réf. PDF/scan print"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        <select value={clipForm.circle || "Webzine Specialise"} onChange={(e) => setClipForm({ ...clipForm, circle: e.target.value as PressCircle })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                        </select>
                        <select value={clipForm.format || "Article"} onChange={(e) => setClipForm({ ...clipForm, format: e.target.value as PressClippingFormat })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {CLIPPING_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                        <select value={clipForm.edition || "Online"} onChange={(e) => setClipForm({ ...clipForm, edition: e.target.value as PressEditionType })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {EDITION_TYPES.map((ed) => <option key={ed} value={ed}>{ed}</option>)}
                        </select>
                        <select value={clipForm.tone || "Positif"} onChange={(e) => setClipForm({ ...clipForm, tone: e.target.value as PressTone })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {TONE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <input type="date" value={clipForm.publishedAt || ""} onChange={(e) => setClipForm({ ...clipForm, publishedAt: e.target.value })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
                        <select value={clipForm.visualUsed || "Photo promo"} onChange={(e) => setClipForm({ ...clipForm, visualUsed: e.target.value as PressVisualUsed })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {VISUAL_OPTIONS.map((v) => <option key={v} value={v}>Visuel : {v}</option>)}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={clipForm.reach ?? ""}
                          onChange={(e) => setClipForm({ ...clipForm, reach: e.target.value === "" ? undefined : Number(e.target.value) })}
                          placeholder="Portée / audience estimée"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <input
                          type="number"
                          min={0}
                          value={clipForm.interactions ?? ""}
                          onChange={(e) => setClipForm({ ...clipForm, interactions: e.target.value === "" ? undefined : Number(e.target.value) })}
                          placeholder="Clics / vues / partages"
                          className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                        />
                        <label className="inline-flex items-center gap-2 text-alf-muted cursor-pointer px-1">
                          <input
                            type="checkbox"
                            checked={Boolean(clipForm.spontaneous)}
                            onChange={(e) => setClipForm({ ...clipForm, spontaneous: e.target.checked })}
                          />
                          <span>Reprise spontanée</span>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-alf-muted">Messages clés repris :</span>
                        {(["M1", "M2", "M3"] as const).map((code) => {
                          const active = (clipForm.keyMessages || []).includes(code);
                          const hint =
                            code === "M1"
                              ? reportDraft?.keyMessage1
                              : code === "M2"
                                ? reportDraft?.keyMessage2
                                : reportDraft?.keyMessage3;
                          return (
                            <button
                              key={code}
                              type="button"
                              onClick={() => toggleClipKeyMessage(code)}
                              title={hint || `Message clé ${code} (à définir dans Bilan RP)`}
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium transition-colors ${
                                active
                                  ? "border-alf-accent bg-alf-accent/20 text-alf-accent"
                                  : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
                              }`}
                            >
                              {code}{hint ? ` · ${hint.slice(0, 22)}${hint.length > 22 ? "…" : ""}` : ""}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        value={clipForm.quote || ""}
                        onChange={(e) => setClipForm({ ...clipForm, quote: e.target.value })}
                        placeholder="Citation clé sourcée (prête pour la section « Ce qu'en dit la presse » de l'EPK)"
                        className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                      />

                      <div className="flex items-center justify-between gap-2">
                        <button type="submit" className="px-3.5 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90">
                          {editingClipId ? "Mettre à jour la retombée" : "Ajouter aux Tear Sheets"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab("report")}
                          className="text-xs px-3 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent hover:bg-alf-accent/20"
                        >
                          Compléter le Bilan RP →
                        </button>
                      </div>
                    </form>

                    {/* Liste des retombées */}
                    {currentCampaign.clippings.length === 0 ? (
                      <div className="text-xs text-alf-muted text-center p-6 rounded-xl border border-dashed border-alf-border">
                        Aucune retombée enregistrée. Ajoute chaque parution (presse, web, radio, créateur) avec ses chiffres et visuels pour alimenter automatiquement le Bilan RP.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {currentCampaign.clippings.map((cl) => (
                          <div key={cl.id} className="p-3 rounded-xl border border-alf-border bg-alf-bg/60 text-xs flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-alf-text">{cl.media}</span>
                                <span className="px-2 py-0.5 rounded-full border border-alf-accent/40 bg-alf-accent/10 text-alf-accent text-[10px] font-semibold">
                                  {cl.circle}
                                </span>
                                <span className="px-2 py-0.5 rounded-full border border-alf-border bg-alf-surface text-alf-muted text-[10px]">
                                  {cl.format} · {cl.edition}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    cl.tone === "Positif"
                                      ? "bg-alf-success/15 text-alf-success"
                                      : cl.tone === "Négatif"
                                        ? "bg-alf-danger/15 text-alf-danger"
                                        : "bg-alf-surface text-alf-muted"
                                  }`}
                                >
                                  {cl.tone}
                                </span>
                                {cl.visualUsed && cl.visualUsed !== "Aucun" && (
                                  <span className="px-2 py-0.5 rounded-full border border-alf-border bg-alf-panel text-[10px] text-alf-text">
                                    Visuel : {cl.visualUsed}
                                  </span>
                                )}
                                {cl.spontaneous && (
                                  <span className="px-2 py-0.5 rounded-full bg-alf-cta/15 text-alf-cta text-[10px] font-medium">
                                    Spontanée
                                  </span>
                                )}
                                <span className="text-[11px] text-alf-muted">{cl.publishedAt}</span>
                              </div>
                              <div className="text-alf-text font-medium">{cl.title}</div>
                              <div className="flex flex-wrap gap-3 text-[11px] text-alf-muted">
                                {(cl.keyMessages || []).length > 0 && (
                                  <span>Messages : <strong className="text-alf-text">{cl.keyMessages.join(", ")}</strong></span>
                                )}
                                {cl.reach !== undefined && (
                                  <span>Portée : <strong className="text-alf-text">{cl.reach.toLocaleString("fr-FR")}</strong></span>
                                )}
                                {cl.interactions !== undefined && (
                                  <span>Interactions : <strong className="text-alf-text">{cl.interactions.toLocaleString("fr-FR")}</strong></span>
                                )}
                              </div>
                              {cl.quote && <div className="italic text-alf-muted">« {cl.quote} »</div>}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {cl.url && /^https?:\/\//i.test(cl.url) && (
                                <button
                                  type="button"
                                  onClick={() => openExternalUrl(cl.url)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent text-[11px]"
                                >
                                  <IconGlobe size={12} />Ouvrir
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingClipId(cl.id);
                                  setClipForm({ ...cl });
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent text-[11px]"
                              >
                                <IconEdit size={12} />Modifier
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteClipping(cl.id)}
                                className="px-2 py-1 rounded border border-alf-danger/40 text-alf-danger hover:bg-alf-danger/10 text-[11px]"
                              >
                                Suppr.
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}

              {/* ONGLET 5 : BILAN RP COMPLET (DÉCLARATION DE BARCELONE) */}
              {tab === "report" && (
                !currentCampaign || !reportDraft ? (
                  <div className="p-8 rounded-xl border border-dashed border-alf-border text-center text-xs text-alf-muted">
                    Sélectionne ou crée une campagne RP pour construire son bilan complet (Déclaration de Barcelone, chiffres digitaux, visuels & GEO).
                  </div>
                ) : (
                  <form onSubmit={handleSaveReport} className="space-y-4 text-xs">
                    {/* Barre d'actions Bilan */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-alf-border bg-alf-bg/70">
                      <div className="text-alf-muted">
                        <strong className="text-alf-text">Bilan de Campagne RP & Revue de Presse</strong> · Déclaration de Barcelone (sans EVP brute)
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={askAlfExecutiveSummary}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/10 text-alf-accent font-medium hover:bg-alf-accent/20"
                        >
                          <IconSparkles size={13} />Synthèse IA via Alf
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openExternalUrl(
                              `http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/export-html`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                        >
                          <IconFileText size={13} />Aperçu / PDF
                        </button>
                        <a
                          href={`http://127.0.0.1:3001/press/campaigns/${encodeURIComponent(currentCampaign.id)}/export`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                        >
                          <IconDownload size={13} />Markdown
                        </a>
                        <button
                          type="submit"
                          disabled={savingReport}
                          className="px-3.5 py-1.5 rounded bg-alf-cta text-white font-medium hover:opacity-90 disabled:opacity-60"
                        >
                          {savingReport ? "Sauvegarde..." : "Enregistrer le bilan"}
                        </button>
                      </div>
                    </div>

                    {/* Tableau de bord auto-calculé */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-surface/50">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Outputs · Ciblés</div>
                        <div className="text-lg font-bold text-alf-text mt-0.5">
                          {liveMetrics.pitched} <span className="text-xs font-normal text-alf-muted">/ {reportDraft.targetContacts || store.contacts.length}</span>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-surface/50">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Earned · Retombées</div>
                        <div className="text-lg font-bold text-alf-text mt-0.5">
                          {liveMetrics.total} {reportDraft.targetClippings ? <span className="text-xs font-normal text-alf-muted">/ obj. {reportDraft.targetClippings}</span> : null}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-surface/50">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Qualité & Visuels</div>
                        <div className="text-lg font-bold text-alf-success mt-0.5">
                          {liveMetrics.posPct} % pos. · <span className="text-alf-accent">{liveMetrics.visualPct} % visuels</span>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-alf-border bg-alf-surface/50">
                        <div className="text-[10px] uppercase tracking-wider text-alf-muted font-semibold">Messages repris</div>
                        <div className="text-xs font-semibold text-alf-text mt-1 space-x-2">
                          <span>M1 : {liveMetrics.m1.pct}%</span>
                          <span>M2 : {liveMetrics.m2.pct}%</span>
                          <span>M3 : {liveMetrics.m3.pct}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Section 1 : Cadre, Objectifs & Synthèse */}
                    <section className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                      <h3 className="font-bold text-alf-text text-xs uppercase tracking-wider">1. Cadre, objectifs & résumé exécutif</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <label className="space-y-1 text-alf-muted">
                          Période — Début
                          <input type="date" value={reportDraft.periodStart} onChange={(e) => setReportDraft({ ...reportDraft, periodStart: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Période — Fin
                          <input type="date" value={reportDraft.periodEnd} onChange={(e) => setReportDraft({ ...reportDraft, periodEnd: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Accompagnement
                          <select value={reportDraft.supportFormat} onChange={(e) => setReportDraft({ ...reportDraft, supportFormat: e.target.value as PressSupportFormat })} className="w-full px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                            {SUPPORT_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                          </select>
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Pôle The French Miller
                          <select value={reportDraft.pole} onChange={(e) => setReportDraft({ ...reportDraft, pole: e.target.value as PressPole })} className="w-full px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                            {POLES.map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input value={reportDraft.objective1} onChange={(e) => setReportDraft({ ...reportDraft, objective1: e.target.value })} placeholder="Objectif 1 : Notoriété / Cibles (Qui, Quoi, Combien)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.objective2} onChange={(e) => setReportDraft({ ...reportDraft, objective2: e.target.value })} placeholder="Objectif 2 : Messages clés à faire reprendre" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.objective3} onChange={(e) => setReportDraft({ ...reportDraft, objective3: e.target.value })} placeholder="Objectif 3 : Impact / Conversion (billets, leads, précommandes)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        <label className="space-y-1 text-alf-muted">
                          Obj. contactés
                          <input type="number" min={0} value={reportDraft.targetContacts || ""} onChange={(e) => setReportDraft({ ...reportDraft, targetContacts: Number(e.target.value) || 0 })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Obj. retombées
                          <input type="number" min={0} value={reportDraft.targetClippings || ""} onChange={(e) => setReportDraft({ ...reportDraft, targetClippings: Number(e.target.value) || 0 })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Obj. % pos./visuels
                          <input type="number" min={0} max={100} value={reportDraft.targetPositiveVisualPct || ""} onChange={(e) => setReportDraft({ ...reportDraft, targetPositiveVisualPct: Number(e.target.value) || 0 })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Obj. clics référés
                          <input type="number" min={0} value={reportDraft.targetClicks || ""} onChange={(e) => setReportDraft({ ...reportDraft, targetClicks: Number(e.target.value) || 0 })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Obj. business
                          <input value={reportDraft.targetBusinessGoal} onChange={(e) => setReportDraft({ ...reportDraft, targetBusinessGoal: e.target.value })} placeholder="Ex. 200 billets" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                      </div>

                      <textarea
                        rows={3}
                        value={reportDraft.executiveSummary}
                        onChange={(e) => setReportDraft({ ...reportDraft, executiveSummary: e.target.value })}
                        placeholder="Résumé exécutif des résultats (4 à 6 lignes : dynamique des retombées, qualité de l'accueil éditorial, temps forts et impact observé)..."
                        className="w-full px-2.5 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                      />
                    </section>

                    {/* Section 2 : Messages clés, Exposition visuelle & Archivage */}
                    <section className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                      <h3 className="font-bold text-alf-text text-xs uppercase tracking-wider">2. Messages clés, gestion des images & Tear Sheets</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <label className="space-y-1 text-alf-muted">
                          Message clé M1 ({liveMetrics.m1.count} retombées · {liveMetrics.m1.pct} %)
                          <input value={reportDraft.keyMessage1} onChange={(e) => setReportDraft({ ...reportDraft, keyMessage1: e.target.value })} placeholder="Angle principal n°1..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Message clé M2 ({liveMetrics.m2.count} retombées · {liveMetrics.m2.pct} %)
                          <input value={reportDraft.keyMessage2} onChange={(e) => setReportDraft({ ...reportDraft, keyMessage2: e.target.value })} placeholder="Angle principal n°2..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                        <label className="space-y-1 text-alf-muted">
                          Message clé M3 ({liveMetrics.m3.count} retombées · {liveMetrics.m3.pct} %)
                          <input value={reportDraft.keyMessage3} onChange={(e) => setReportDraft({ ...reportDraft, keyMessage3: e.target.value })} placeholder="Angle principal n°3..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        </label>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <input value={reportDraft.editorialLayoutNotes} onChange={(e) => setReportDraft({ ...reportDraft, editorialLayoutNotes: e.target.value })} placeholder="Mise en page éditoriale (photos en une/encadré, pochettes cliquables, clips intégrés)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.printCheckNotes} onChange={(e) => setReportDraft({ ...reportDraft, printCheckNotes: e.target.value })} placeholder="Contrôle Print vs Online (titres vérifiés en kiosque / papier local)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.spontaneousNotes} onChange={(e) => setReportDraft({ ...reportDraft, spontaneousNotes: e.target.value })} placeholder="Reprises spontanées sans réponse au pitch initial" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.tearSheetsArchiveUrl} onChange={(e) => setReportDraft({ ...reportDraft, tearSheetsArchiveUrl: e.target.value })} placeholder="URL dossier captures & scans HD (Drive / Newsroom)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.mediaLogosForEpk} onChange={(e) => setReportDraft({ ...reportDraft, mediaLogosForEpk: e.target.value })} placeholder="Logos médias récupérés pour l'EPK (ex. Rock Hard, FIP, Radio Metal...)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.socialReuseNotes} onChange={(e) => setReportDraft({ ...reportDraft, socialReuseNotes: e.target.value })} placeholder="Réutilisation sociale des visuels (Instagram, TikTok, Facebook, LinkedIn)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                    </section>

                    {/* Section 3 : Impact digital, Conversion & GEO */}
                    <section className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                      <h3 className="font-bold text-alf-text text-xs uppercase tracking-wider">3. Chiffres digitaux (Analytics), conversion & visibilité IA (GEO)</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <input value={reportDraft.uniqueVisitors} onChange={(e) => setReportDraft({ ...reportDraft, uniqueVisitors: e.target.value })} placeholder="Visiteurs uniques / Reach (ex. 14 200)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.visitorsTrend} onChange={(e) => setReportDraft({ ...reportDraft, visitorsTrend: e.target.value })} placeholder="Tendance (ex. +42 % vs M-1)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.referredClicks} onChange={(e) => setReportDraft({ ...reportDraft, referredClicks: e.target.value })} placeholder="Clics référés EPK / écoutes / billets" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.ctrPct} onChange={(e) => setReportDraft({ ...reportDraft, ctrPct: e.target.value })} placeholder="CTR % (ex. 4,8 %)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.bounceRatePct} onChange={(e) => setReportDraft({ ...reportDraft, bounceRatePct: e.target.value })} placeholder="Taux de rebond (ex. 38 %)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.conversionRatePct} onChange={(e) => setReportDraft({ ...reportDraft, conversionRatePct: e.target.value })} placeholder="Conversion CONV % (ex. 3,1 %)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.shortVideoEngagement} onChange={(e) => setReportDraft({ ...reportDraft, shortVideoEngagement: e.target.value })} placeholder="Engagement Reels / TikTok / Shorts" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.businessSignals} onChange={(e) => setReportDraft({ ...reportDraft, businessSignals: e.target.value })} placeholder="Signaux business (billets, précommandes, leads)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <select value={reportDraft.geoPresenceStatus} onChange={(e) => setReportDraft({ ...reportDraft, geoPresenceStatus: e.target.value as GeoPresenceStatus })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          {GEO_STATUSES.map((g) => <option key={g} value={g}>GEO IA : {g}</option>)}
                        </select>
                        <input value={reportDraft.geoQueries} onChange={(e) => setReportDraft({ ...reportDraft, geoQueries: e.target.value })} placeholder="Requêtes IA testées (ex. meilleur groupe rock...)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.geoAuthoritySources} onChange={(e) => setReportDraft({ ...reportDraft, geoAuthoritySources: e.target.value })} placeholder="Sources prescriptrices citées par les IA" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.geoPresenceNotes} onChange={(e) => setReportDraft({ ...reportDraft, geoPresenceNotes: e.target.value })} placeholder="Observations GEO" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                    </section>

                    {/* Section 4 : Veille, Méthodologie & Suite */}
                    <section className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                      <h3 className="font-bold text-alf-text text-xs uppercase tracking-wider">4. Veille, transparence méthodologique (Principe 7) & suite</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input value={reportDraft.communityToneNotes} onChange={(e) => setReportDraft({ ...reportDraft, communityToneNotes: e.target.value })} placeholder="Tonalité communauté réseaux sociaux" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.moderationSlaNotes} onChange={(e) => setReportDraft({ ...reportDraft, moderationSlaNotes: e.target.value })} placeholder="Respect SLA modération (<48h / <12h / <1h)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.weakSignalsNotes} onChange={(e) => setReportDraft({ ...reportDraft, weakSignalsNotes: e.target.value })} placeholder="Signaux faibles / sujets sensibles" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <input value={reportDraft.methodologyScope} onChange={(e) => setReportDraft({ ...reportDraft, methodologyScope: e.target.value })} placeholder="Périmètre & méthode de collecte des données" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.measurementLimits} onChange={(e) => setReportDraft({ ...reportDraft, measurementLimits: e.target.value })} placeholder="Limites éventuelles (tirages papier, mensuels à paraître...)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                      <textarea rows={2} value={reportDraft.whatWorkedBest} onChange={(e) => setReportDraft({ ...reportDraft, whatWorkedBest: e.target.value })} placeholder="Ce qui a le mieux fonctionné (à capitaliser)..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input value={reportDraft.nextStepsFollowup} onChange={(e) => setReportDraft({ ...reportDraft, nextStepsFollowup: e.target.value })} placeholder="Relances J+15 / J+30 (médias à cycle long)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.nextStepsEpk} onChange={(e) => setReportDraft({ ...reportDraft, nextStepsEpk: e.target.value })} placeholder="Mise à jour EPK (citations, logos, photo promo)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={reportDraft.nextStepsRecycle} onChange={(e) => setReportDraft({ ...reportDraft, nextStepsRecycle: e.target.value })} placeholder="Recyclage contenus & visuels (Reels, TikTok, Shorts)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>
                    </section>
                  </form>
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
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1 text-alf-muted">
                  Catégorie
                  <input value={editingContact.category || ""} onChange={(e) => setEditingContact({ ...editingContact, category: e.target.value })} placeholder="Presse Papier Specialisee..." className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
                </label>
                <label className="block space-y-1 text-alf-muted">
                  Cercle média
                  <select value={editingContact.circle || "Webzine Specialise"} onChange={(e) => setEditingContact({ ...editingContact, circle: e.target.value as PressCircle })} className="w-full px-2 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text">
                    {CIRCLES.map((ci) => <option key={ci} value={ci}>{ci}</option>)}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-alf-muted">
                Nom du Média *
                <input required value={editingContact.media || ""} onChange={(e) => setEditingContact({ ...editingContact, media: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Support
                <input value={editingContact.support || ""} onChange={(e) => setEditingContact({ ...editingContact, support: e.target.value })} placeholder="Magazine kiosque, Webzine, Radio FM..." className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <label className="block space-y-1 text-alf-muted">
                Contact / Rédacteur
                <input value={editingContact.name || ""} onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1 text-alf-muted">
                  Téléphone
                  <input value={editingContact.phone || ""} onChange={(e) => setEditingContact({ ...editingContact, phone: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
                </label>
                <label className="block space-y-1 text-alf-muted">
                  Adresse Postale
                  <input value={editingContact.address || ""} onChange={(e) => setEditingContact({ ...editingContact, address: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-bg border border-alf-border text-alf-text" />
                </label>
              </div>
              <label className="block space-y-1 text-alf-muted">
                Email
                <input
                  value={editingContact.email || ""}
                  onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    const parts = v ? v.split(/[/;,]+/).map((s) => s.trim()).filter(Boolean) : [];
                    setContactEmailErr(parts.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) ? "Format d'email invalide." : undefined);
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
