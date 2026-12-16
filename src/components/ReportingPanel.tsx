import { IconBuilding, IconRefresh } from "./Icons";
import SocialPlannerTab from "./SocialPlannerTab";
import { useEffect, useState } from "react";
import {
  getReportingClients,
  saveReportingClient,
  setReportingClientArchivedApi,
  saveAgencyBilling,
  generateClientInvoice,
  openLocalFolder,
  openExternalUrl,
  type AgencyBillingProfile,
  type ClientTemplateItem,
  type ReportingClientItem,
} from "../api";
import type { AlfMode } from "../types";

interface ReportingPanelProps {
  onClose: () => void;
  onLaunchReporting: (prompt: string, mode: AlfMode) => void;
  onNotify: (
    title: string,
    message: string,
    variant?: "success" | "info" | "warning"
  ) => void;
}

const MONTHS_FR = [
  { num: "01", label: "Janvier" },
  { num: "02", label: "Février" },
  { num: "03", label: "Mars" },
  { num: "04", label: "Avril" },
  { num: "05", label: "Mai" },
  { num: "06", label: "Juin" },
  { num: "07", label: "Juillet" },
  { num: "08", label: "Août" },
  { num: "09", label: "Septembre" },
  { num: "10", label: "Octobre" },
  { num: "11", label: "Novembre" },
  { num: "12", label: "Décembre" },
];

const PLATFORM_OPTIONS = [
  { id: "instagram", label: "Instagram", short: "IG", color: "text-pink-300 border-pink-500/40 bg-pink-950/30" },
  { id: "facebook", label: "Facebook", short: "FB", color: "text-blue-300 border-blue-500/40 bg-blue-950/30" },
  { id: "tiktok", label: "TikTok", short: "TT", color: "text-cyan-300 border-cyan-500/40 bg-cyan-950/30" },
  { id: "youtube", label: "YouTube", short: "YT", color: "text-red-300 border-red-500/40 bg-red-950/30" },
];

const COMM_CHANNELS = ["Email", "WhatsApp", "Discord", "Téléphone", "Visio", "Slack"];
const TEMPLATE_CHANNELS = [
  { id: "instagram", label: "Instagram (Post / Reel)" },
  { id: "facebook", label: "Facebook" },
  { id: "email", label: "Email Client / Bilan" },
  { id: "newsletter", label: "Newsletter" },
  { id: "press", label: "Communiqué / Presse" },
  { id: "other", label: "Autre outil de com" },
];

function defaultPreviousMonth(): { year: string; month: string } {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return {
    year: String(prev.getFullYear()),
    month: String(prev.getMonth() + 1).padStart(2, "0"),
  };
}

function defaultCurrentMonth(): { year: string; month: string } {
  const now = new Date();
  return {
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1).padStart(2, "0"),
  };
}

export default function ReportingPanel({
  onClose,
  onLaunchReporting,
  onNotify,
}: ReportingPanelProps) {
  const [clients, setClients] = useState<ReportingClientItem[]>([]);
  const [clientsRoot, setClientsRoot] = useState("");
  const [agencyBilling, setAgencyBilling] = useState<AgencyBillingProfile | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"launch" | "com" | "social" | "billing" | "settings">("launch");
  const [showNewClientForm, setShowNewClientForm] = useState(false);

  // Sélecteur de période pour le lancement reporting
  const defPeriod = defaultPreviousMonth();
  const [selectedYear, setSelectedYear] = useState(defPeriod.year);
  const [selectedMonth, setSelectedMonth] = useState(defPeriod.month);
  const [customNote, setCustomNote] = useState("");

  // Sélecteur de période pour la facturation
  const currMonth = defaultCurrentMonth();
  const [invoiceYear, setInvoiceYear] = useState(currMonth.year);
  const [invoiceMonth, setInvoiceMonth] = useState(currMonth.month);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);
  const [showAgencyModal, setShowAgencyModal] = useState(false);

  // État d'édition du client sélectionné
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editSector, setEditSector] = useState("");
  const [editPlatforms, setEditPlatforms] = useState<string[]>(["instagram", "facebook"]);
  const [editFollowers, setEditFollowers] = useState<Record<string, string>>({
    facebook: "",
    instagram: "",
    tiktok: "",
    youtube: "",
  });
  const [editNotes, setEditNotes] = useState("");

  // Sémantique & Communication & Templates
  const [editTone, setEditTone] = useState("");
  const [editKeywords, setEditKeywords] = useState("");
  const [editAvoid, setEditAvoid] = useState("");
  const [editContactName, setEditContactName] = useState("");
  const [editContactEmail, setEditContactEmail] = useState("");
  const [editContactPhone, setEditContactPhone] = useState("");
  const [editPreferredChannel, setEditPreferredChannel] = useState("Email");
  const [editCadence, setEditCadence] = useState("Mensuel (début de mois)");
  const [editTemplates, setEditTemplates] = useState<ClientTemplateItem[]>([]);
  const [newTplName, setNewTplName] = useState("");
  const [newTplChannel, setNewTplChannel] = useState("instagram");
  const [newTplStructure, setNewTplStructure] = useState("");

  // Facturation client
  const [editAmountHt, setEditAmountHt] = useState("");
  const [editVatRate, setEditVatRate] = useState("0");
  const [editServiceLabel, setEditServiceLabel] = useState("");
  const [editIssueDay, setEditIssueDay] = useState("1");
  const [editPaymentTerms, setEditPaymentTerms] = useState("30 jours");
  const [editBillingEmail, setEditBillingEmail] = useState("");
  const [editLegalName, setEditLegalName] = useState("");
  const [editClientAddress, setEditClientAddress] = useState("");
  const [editClientSiret, setEditClientSiret] = useState("");
  const [editClientNumber, setEditClientNumber] = useState("");
  const [editPaymentLink, setEditPaymentLink] = useState("");
  const [editAutoBilling, setEditAutoBilling] = useState(false);

  // Émetteur agence
  const [agencyForm, setAgencyForm] = useState<Partial<AgencyBillingProfile>>({});
  const [savingAgency, setSavingAgency] = useState(false);

  const [saving, setSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [confirmArchiveFolder, setConfirmArchiveFolder] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newSector, setNewSector] = useState("");
  const [creatingClient, setCreatingClient] = useState(false);

  async function refreshClients(preserveSelection?: string) {
    setLoading(true);
    try {
      const data = await getReportingClients();
      const allClients = data.clients || [];
      setClients(allClients);
      setClientsRoot(data.clients_root || "");
      if (data.agency_billing) {
        setAgencyBilling(data.agency_billing);
        setAgencyForm(data.agency_billing);
      }

      const activeOnly = allClients.filter((c) => !c.archived);
      const pool = showArchived ? allClients : activeOnly;
      const target =
        (preserveSelection && pool.some((c) => c.folder_name === preserveSelection) ? preserveSelection : "") ||
        (selectedFolder && pool.some((c) => c.folder_name === selectedFolder) ? selectedFolder : "") ||
        pool.find((c) => c.pending_csv_count > 0)?.folder_name ||
        pool[0]?.folder_name ||
        "";
      setSelectedFolder(target);
    } catch (err) {
      onNotify(
        "Erreur chargement clients",
        err instanceof Error ? err.message : "Impossible de lire le dossier clients.",
        "warning"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshClients();
  }, []);

  const currentClient =
    clients.find((c) => c.folder_name === selectedFolder) || clients[0] || null;

  useEffect(() => {
    if (!currentClient) return;
    setEditDisplayName(currentClient.display_name || currentClient.folder_name);
    setEditSector(currentClient.sector || "");
    setEditPlatforms(
      currentClient.platforms?.length ? currentClient.platforms : ["instagram", "facebook"]
    );
    setEditFollowers({
      facebook:
        currentClient.followers?.facebook != null ? String(currentClient.followers.facebook) : "",
      instagram:
        currentClient.followers?.instagram != null ? String(currentClient.followers.instagram) : "",
      tiktok:
        currentClient.followers?.tiktok != null ? String(currentClient.followers.tiktok) : "",
      youtube:
        currentClient.followers?.youtube != null ? String(currentClient.followers.youtube) : "",
    });
    setEditNotes(currentClient.notes || "");

    setEditTone(currentClient.semantic_field?.tone || "");
    setEditKeywords(currentClient.semantic_field?.keywords || "");
    setEditAvoid(currentClient.semantic_field?.avoid || "");

    setEditContactName(currentClient.communication?.contact_name || "");
    setEditContactEmail(currentClient.communication?.contact_email || "");
    setEditContactPhone(currentClient.communication?.contact_phone || "");
    setEditPreferredChannel(currentClient.communication?.preferred_channel || "Email");
    setEditCadence(currentClient.communication?.cadence || "Mensuel (début de mois)");

    setEditTemplates(currentClient.templates || []);

    setEditAmountHt(
      currentClient.billing?.monthly_amount_ht != null
        ? String(currentClient.billing.monthly_amount_ht)
        : ""
    );
    setEditVatRate(String(currentClient.billing?.vat_rate ?? 0));
    setEditServiceLabel(currentClient.billing?.service_label || "");
    setEditIssueDay(String(currentClient.billing?.issue_day ?? 1));
    setEditPaymentTerms(currentClient.billing?.payment_terms || "30 jours");
    setEditBillingEmail(currentClient.billing?.billing_email || "");
    setEditLegalName(currentClient.billing?.client_legal_name || currentClient.display_name);
    setEditClientAddress(currentClient.billing?.client_address || "");
    setEditClientSiret(currentClient.billing?.client_siret || "");
    setEditClientNumber(currentClient.billing?.client_number || "");
    setEditPaymentLink(currentClient.billing?.payment_link || "");
    setEditAutoBilling(Boolean(currentClient.billing?.auto_billing_enabled));
  }, [currentClient?.folder_name, clients]);

  function togglePlatform(pid: string) {
    setEditPlatforms((prev) =>
      prev.includes(pid)
        ? prev.length > 1
          ? prev.filter((p) => p !== pid)
          : prev
        : [...prev, pid]
    );
  }

  function buildFullClientPayload(overrideTemplates?: ClientTemplateItem[]) {
    if (!currentClient) return null;
    const followersPayload: Record<string, number | null> = {};
    for (const k of ["facebook", "instagram", "tiktok", "youtube"]) {
      const v = editFollowers[k]?.trim();
      followersPayload[k] = v !== "" && !Number.isNaN(Number(v)) ? Number(v) : null;
    }

    return {
      folder_name: currentClient.folder_name,
      display_name: editDisplayName.trim() || currentClient.folder_name,
      sector: editSector.trim(),
      platforms: editPlatforms,
      followers: followersPayload,
      notes: editNotes.trim(),
      semantic_field: {
        tone: editTone.trim(),
        keywords: editKeywords.trim(),
        avoid: editAvoid.trim(),
      },
      communication: {
        contact_name: editContactName.trim(),
        contact_email: editContactEmail.trim(),
        contact_phone: editContactPhone.trim(),
        preferred_channel: editPreferredChannel,
        cadence: editCadence.trim(),
      },
      templates: overrideTemplates ?? editTemplates,
      billing: {
        monthly_amount_ht:
          editAmountHt.trim() !== "" && !Number.isNaN(Number(editAmountHt))
            ? Number(editAmountHt)
            : null,
        vat_rate: Number(editVatRate) || 0,
        service_label: editServiceLabel.trim(),
        issue_day: Math.min(28, Math.max(1, Number(editIssueDay) || 1)),
        payment_terms: editPaymentTerms.trim() || "30 jours",
        billing_email: editBillingEmail.trim(),
        client_legal_name: editLegalName.trim() || editDisplayName.trim(),
        client_address: editClientAddress.trim(),
        client_siret: editClientSiret.trim(),
        client_number: editClientNumber.trim(),
        payment_link: editPaymentLink.trim(),
        auto_billing_enabled: editAutoBilling,
        last_invoiced_period: currentClient.billing?.last_invoiced_period || "",
      },
    };
  }

  async function handleSaveAll(overrideTemplates?: ClientTemplateItem[], silent = false) {
    const payload = buildFullClientPayload(overrideTemplates);
    if (!payload || !currentClient) return;
    setSaving(true);
    try {
      await saveReportingClient(payload);
      if (!silent) {
        onNotify(
          "⚙ Paramètres enregistrés",
          `Fiche, champ sémantique, templates et facturation de ${payload.display_name} sauvegardés.`,
          "success"
        );
      }
      await refreshClients(currentClient.folder_name);
    } catch (err) {
      onNotify(
        "Erreur sauvegarde",
        err instanceof Error ? err.message : "Impossible de sauvegarder.",
        "warning"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTemplate() {
    if (!newTplName.trim() || !newTplStructure.trim()) return;
    const updated: ClientTemplateItem[] = [
      ...editTemplates,
      {
        id: `tpl-${Date.now()}`,
        name: newTplName.trim(),
        channel: newTplChannel,
        structure: newTplStructure.trim(),
      },
    ];
    setEditTemplates(updated);
    setNewTplName("");
    setNewTplStructure("");
    await handleSaveAll(updated);
  }

  async function handleDeleteTemplate(id: string) {
    const updated = editTemplates.filter((t) => t.id !== id);
    setEditTemplates(updated);
    await handleSaveAll(updated);
  }

  function handleUseTemplateWithAlf(tpl: ClientTemplateItem) {
    if (!currentClient) return;
    const promptLines = [
      `Rédige un contenu pour le client "${editDisplayName || currentClient.display_name}" en utilisant son template récurrent "${tpl.name}" (canal : ${tpl.channel}).`,
      editSector ? `Secteur : ${editSector}.` : "",
      editTone ? `Ton éditorial obligatoire : ${editTone}.` : "",
      editKeywords ? `Champ sémantique / mots-clés à privilégier : ${editKeywords}.` : "",
      editAvoid ? `À éviter absolument : ${editAvoid}.` : "",
      editNotes ? `Contexte client : ${editNotes}.` : "",
      `Structure du template à suivre :\n${tpl.structure}`,
      `Demande-moi juste si tu as besoin d'un sujet précis ou propose directement une première version prête à l'emploi.`,
    ].filter(Boolean);

    onClose();
    onLaunchReporting(promptLines.join("\n"), "general");
  }

  function handleDraftBillingEmail(invoiceFilename?: string, periodStr?: string) {
    if (!currentClient) return;
    const toEmail = editBillingEmail.trim() || editContactEmail.trim();
    const p = periodStr || `${invoiceYear}-${invoiceMonth}`;
    const factureTpl = editTemplates.find(
      (t) => t.id === "tpl-facture-email" || t.name.toLowerCase().includes("factur")
    );
    const promptLines = [
      `Prépare un brouillon d'email dans Thunderbird (via create_imap_draft, sans l'envoyer automatiquement) pour transmettre la facture mensuelle de ${p} au client "${editDisplayName || currentClient.display_name}".`,
      toEmail ? `Destinataire : ${toEmail}` : "Destinataire : (demande-moi ou laisse à compléter)",
      editContactName ? `Interlocuteur : ${editContactName}` : "",
      editAmountHt ? `Montant HT : ${editAmountHt} € (TVA ${editVatRate} %, échéance ${editPaymentTerms})` : "",
      invoiceFilename ? `Facture générée dans 00_AGENCE_&_ADMIN / 02_Factures : ${invoiceFilename}` : "",
      editPaymentLink.trim() ? `Lien de paiement direct Stripe à inclure : ${editPaymentLink.trim()}` : "",
      factureTpl ? `Respecte le mail type facturation The French Miller :\n${factureTpl.structure}` : "",
    ].filter(Boolean);

    onClose();
    onLaunchReporting(promptLines.join("\n"), "dossiers");
  }

  function handleDraftReportingEmail(periodStr: string) {
    if (!currentClient) return;
    const toEmail = editContactEmail.trim();
    const bilanTpl = editTemplates.find((t) => t.channel === "email");
    const promptLines = [
      `Prépare un brouillon d'email dans Thunderbird (via create_imap_draft) pour envoyer le bilan Social Media ${periodStr} au client "${editDisplayName || currentClient.display_name}".`,
      toEmail ? `Destinataire : ${toEmail}` : "",
      editContactName ? `Interlocuteur : ${editContactName}` : "",
      `Canal préféré habituel : ${editPreferredChannel}.`,
      editTone ? `Ton éditorial : ${editTone}.` : "",
      editKeywords ? `Champ sémantique : ${editKeywords}.` : "",
      bilanTpl ? `Suis ce template client :\n${bilanTpl.structure}` : "",
      `Appuie-toi sur analytics_get_client_summary pour ${currentClient.display_name} (${periodStr}) afin de citer les vrais chiffres clés sans jargon.`,
    ].filter(Boolean);

    onClose();
    onLaunchReporting(promptLines.join("\n"), "reporting");
  }

  async function handleGenerateInvoice() {
    if (!currentClient) return;
    // Sauvegarde d'abord les paramètres de facturation saisis
    await handleSaveAll(undefined, true);

    setGeneratingInvoice(true);
    try {
      const period = `${invoiceYear}-${invoiceMonth}`;
      const res = await generateClientInvoice({
        folder_name: currentClient.folder_name,
        period,
      });
      onNotify(
        "🧾 Facture générée",
        `${res.invoice_number} (${res.amount_ttc.toFixed(2)} € TTC) enregistrée dans 00_AGENCE_&_ADMIN / 02_Factures.`,
        "success"
      );
      await refreshClients(currentClient.folder_name);
      await openExternalUrl(res.preview_url);
    } catch (err) {
      onNotify(
        "Erreur facturation",
        err instanceof Error ? err.message : "Impossible de générer la facture.",
        "warning"
      );
    } finally {
      setGeneratingInvoice(false);
    }
  }

  async function handleSaveAgencyBilling() {
    setSavingAgency(true);
    try {
      const res = await saveAgencyBilling(agencyForm);
      setAgencyBilling(res.agency_billing);
      setShowAgencyModal(false);
      onNotify(
        "🏢 Coordonnées The French Miller enregistrées",
        "Elles seront utilisées sur toutes les prochaines factures.",
        "success"
      );
    } catch (err) {
      onNotify(
        "Erreur",
        err instanceof Error ? err.message : "Impossible d'enregistrer l'émetteur.",
        "warning"
      );
    } finally {
      setSavingAgency(false);
    }
  }

  async function handleToggleArchiveClient(client: ReportingClientItem, archived: boolean) {
    try {
      await setReportingClientArchivedApi(client.folder_name, archived);
      setConfirmArchiveFolder(null);
      onNotify(
        archived ? "Client retiré des actifs" : "Client réactivé",
        archived
          ? `"${client.display_name}" a été retiré de tes clients actifs (ses dossiers sur Google Drive sont intacts et tu peux le retrouver dans « Archivés »).`
          : `"${client.display_name}" est de nouveau dans tes clients actifs.`,
        archived ? "info" : "success"
      );
      await refreshClients(archived ? undefined : client.folder_name);
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Action impossible.", "warning");
    }
  }

  async function handleCreateClient() {
    const clean = newName.trim();
    if (!clean) return;
    setCreatingClient(true);
    try {
      const res = await saveReportingClient({
        display_name: clean,
        sector: newSector.trim(),
        platforms: ["instagram", "facebook"],
        create_folder: true,
      });
      setNewName("");
      setNewSector("");
      setShowNewClientForm(false);
      onNotify(
        "📁 Nouveau client configuré",
        `Dossier ${res.client.folder_name} (Admin, Contenu, Reporting) créé.`,
        "success"
      );
      await refreshClients(res.client.folder_name);
    } catch (err) {
      onNotify(
        "Erreur création client",
        err instanceof Error ? err.message : "Impossible de créer le client.",
        "warning"
      );
    } finally {
      setCreatingClient(false);
    }
  }

  async function handleLaunchMonthlyReporting() {
    if (!currentClient) return;
    const period = `${selectedYear}-${selectedMonth}`;
    const monthLabel =
      MONTHS_FR.find((m) => m.num === selectedMonth)?.label || selectedMonth;

    // Sauvegarde discrètement les compteurs d'abonnés éventuellement mis à jour
    const payload = buildFullClientPayload();
    if (payload) {
      saveReportingClient(payload).catch(() => {});
    }

    const followersLines: string[] = [];
    for (const plat of editPlatforms) {
      const v = editFollowers[plat]?.trim();
      if (v && !Number.isNaN(Number(v))) {
        followersLines.push(`${plat}: ${Number(v)} abonnés`);
      }
    }

    const lines = [
      `Lance le reporting mensuel complet pour le client "${editDisplayName.trim() || currentClient.display_name}" sur la période ${period} (${monthLabel} ${selectedYear}).`,
      `Dossier exact des CSV à importer en 1 seul appel via analytics_import_folder : ${currentClient.reporting_dir}`,
      `Réseaux suivis : ${editPlatforms.join(", ")}.`,
    ];

    if (editSector.trim()) lines.push(`Secteur : ${editSector.trim()}.`);
    if (followersLines.length > 0) {
      lines.push(
        `Compteurs d'abonnés actuels à enregistrer si absents des CSV : ${followersLines.join(", ")}.`
      );
    }
    if (editTone.trim()) lines.push(`Ton éditorial du client : ${editTone.trim()}.`);
    if (editKeywords.trim()) lines.push(`Champ sémantique à privilégier : ${editKeywords.trim()}.`);
    if (editAvoid.trim()) lines.push(`Termes/styles à éviter : ${editAvoid.trim()}.`);
    if (editNotes.trim()) lines.push(`Contexte & objectifs client : ${editNotes.trim()}`);
    if (customNote.trim()) lines.push(`Événement clé / focus ce mois-ci : ${customNote.trim()}`);

    lines.push(
      `Enchaîne directement avec analytics_generate_dashboard (pack tout-en-un : Dashboard HTML dans ${period} - ${monthLabel} ${selectedYear}, nettoyage des CSV du mois, mise à jour du Google Sheet KPI cumulatif dans 03_REPORTING_ANALYTICS et création du Google Doc Bilan_Social_Media avec graphiques intégrés).`
    );

    onClose();
    onLaunchReporting(lines.join("\n"), "reporting");
  }

  return (
    <div className="h-full w-full flex flex-col bg-alf-bg overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col bg-alf-panel overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-alf-border bg-alf-panel">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-alf-text">
                <span className="inline-flex items-center gap-2 font-heading"><IconBuilding size={17} className="text-alf-accent" />Client & Communication</span>
              </span>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-alf-accent/15 text-alf-accent border border-alf-accent/30 font-semibold">
                Pilotage Digital
              </span>
            </div>
            <p className="text-xs text-alf-muted mt-0.5">
              Pilote chaque client : reporting mensuel, planning social (Instagram, Facebook, LinkedIn, TikTok), champ sémantique, templates et facturation.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshClients(currentClient?.folder_name)}
              className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent transition-colors"
            >
              <span className="inline-flex items-center gap-1.5"><IconRefresh size={13} />Actualiser</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-white hover:bg-alf-border transition-colors"
            >
              ← Chat
            </button>
          </div>
        </div>

        {/* Body 2 colonnes */}
        <div className="flex-1 flex min-h-0">
          {/* Colonne gauche : Liste des clients */}
          <aside className="w-72 border-r border-alf-border flex flex-col bg-alf-bg/40">
            <div className="p-3 border-b border-alf-border flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alf-muted">
                Clients actifs ({clients.length})
              </span>
              <button
                type="button"
                onClick={() => setShowNewClientForm((v) => !v)}
                className="text-[11px] px-2 py-1 rounded bg-alf-cta hover:opacity-90 text-white font-medium transition-colors"
              >
                + Nouveau
              </button>
            </div>

            {showNewClientForm && (
              <div className="p-3 border-b border-alf-border bg-alf-surface/70 space-y-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nom du client (ex: NOUVEAU GROUPE)"
                  className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                />
                <input
                  type="text"
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  placeholder="Secteur (ex: Musique, Restauration...)"
                  className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={creatingClient || !newName.trim()}
                    onClick={handleCreateClient}
                    className="flex-1 text-xs py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium disabled:opacity-50"
                  >
                    {creatingClient ? "Création..." : "Créer + Dossiers"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewClientForm(false)}
                    className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {loading && clients.length === 0 ? (
                <div className="p-4 text-xs text-alf-muted text-center">
                  Scan des dossiers clients...
                </div>
              ) : (
                clients
                  .filter((c) => (showArchived ? Boolean(c.archived) : !c.archived))
                  .map((c) => {
                  const isSelected = currentClient?.folder_name === c.folder_name;
                  return (
                    <button
                      key={c.folder_name}
                      type="button"
                      onClick={() => setSelectedFolder(c.folder_name)}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        isSelected
                          ? "border-purple-500/80 bg-purple-950/50 shadow-md"
                          : "border-alf-border/60 bg-alf-panel/60 hover:border-purple-500/40 hover:bg-alf-panel"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="font-semibold text-xs text-alf-text truncate">
                          {c.display_name}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {c.pending_csv_count > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              {c.pending_csv_count} CSV
                            </span>
                          )}
                          {c.billing_due && (
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40"
                              title="Facturation mensuelle à émettre"
                            >
                              €
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-[10px] text-alf-muted mt-0.5 truncate">
                        {c.sector || c.folder_name}
                      </div>
                      <div className="flex items-center gap-1 mt-2 flex-wrap">
                        {(c.platforms || []).map((pid) => {
                          const meta = PLATFORM_OPTIONS.find((p) => p.id === pid);
                          return (
                            <span
                              key={pid}
                              className={`text-[9px] px-1.5 py-0.5 rounded border ${
                                meta?.color || "text-alf-muted border-alf-border"
                              }`}
                            >
                              {meta?.short || pid.toUpperCase()}
                            </span>
                          );
                        })}
                        {c.billing?.monthly_amount_ht ? (
                          <span className="ml-auto text-[10px] text-emerald-300/90 font-medium">
                            {c.billing.monthly_amount_ht}€ HT/m
                          </span>
                        ) : c.reports.length > 0 ? (
                          <span className="ml-auto text-[10px] text-amber-300/90">
                            {c.reports.length} bilan{c.reports.length > 1 ? "s" : ""}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-2.5 border-t border-alf-border space-y-1.5">
              {clients.some((c) => c.archived) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !showArchived;
                    setShowArchived(next);
                    const pool = clients.filter((c) => (next ? Boolean(c.archived) : !c.archived));
                    setSelectedFolder(pool[0]?.folder_name || "");
                  }}
                  className={`w-full text-[11px] py-1.5 px-2 rounded border transition-colors ${
                    showArchived
                      ? "border-alf-accent bg-alf-accent/15 text-alf-accent font-medium"
                      : "border-alf-border text-alf-muted hover:text-alf-text"
                  }`}
                >
                  {showArchived
                    ? `← Retour clients actifs (${clients.filter((c) => !c.archived).length})`
                    : `Clients archivés (${clients.filter((c) => c.archived).length})`}
                </button>
              )}
              {clientsRoot && (
                <button
                  type="button"
                  onClick={() =>
                    openLocalFolder(clientsRoot).catch((e) =>
                      onNotify("Dossier", e.message, "warning")
                    )
                  }
                  className="w-full text-[11px] py-1.5 px-2 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-purple-400/50 transition-colors"
                >
                  📁 Ouvrir 01_CLIENTS EN COURS
                </button>
              )}
            </div>
          </aside>

          {/* Colonne droite */}
          <main className="flex-1 flex flex-col min-w-0">
            {!currentClient ? (
              <div className="flex-1 flex items-center justify-center text-sm text-alf-muted">
                Sélectionne un client à gauche pour commencer.
              </div>
            ) : (
              <>
                {/* Sous-onglets client */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-alf-border bg-alf-panel/60">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-alf-text truncate">
                      {currentClient.display_name}
                    </h2>
                    <div className="text-[11px] text-alf-muted truncate">
                      {editPreferredChannel} · {editCadence || "Mensuel"}
                      {editContactEmail ? ` · ${editContactEmail}` : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 bg-alf-bg p-1 rounded-lg border border-alf-border">
                    {(
                      [
                        { id: "launch", label: "Reporting" },
                        { id: "com", label: "Com & Templates" },
                        { id: "social", label: "Planning Social" },
                        { id: "billing", label: currentClient.billing_due ? "Facturation ●" : "Facturation" },
                        { id: "settings", label: "Fiche Client" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`text-xs px-3 py-1 rounded-md font-medium transition-colors ${
                          activeTab === t.id
                            ? "bg-alf-accent text-white"
                            : "text-alf-muted hover:text-alf-text"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                  {/* === ONGLET 1 : REPORTING MENSUEL === */}
                  {activeTab === "launch" && (
                    <>
                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-xs font-semibold text-alf-text">
                              1. Fichiers CSV dans 03_REPORTING_ANALYTICS
                            </div>
                            <div className="text-[11px] text-alf-muted mt-0.5">
                              {currentClient.pending_csv_count > 0 ? (
                                <span className="text-emerald-300 font-medium">
                                  🟢 {currentClient.pending_csv_count} fichier(s) CSV détecté(s) et prêt(s) !
                                </span>
                              ) : (
                                <span>
                                  ⚪ Aucun CSV en attente. Dépose tes exports Meta Business Suite (Vue d'ensemble + Contenu).
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openLocalFolder(currentClient.reporting_dir).catch((e) =>
                                onNotify("Dossier", e.message, "warning")
                              )
                            }
                            className="shrink-0 text-xs px-3 py-1.5 rounded-md border border-purple-500/50 bg-purple-950/40 text-alf-accent hover:bg-purple-900/50 transition-colors"
                          >
                            📁 Ouvrir dossier CSV
                          </button>
                        </div>

                        {currentClient.pending_csv_files.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {currentClient.pending_csv_files.slice(0, 14).map((f) => (
                              <span
                                key={f}
                                className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-200 border border-emerald-700/40"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-4">
                        <div className="text-xs font-semibold text-alf-text">
                          2. Période & Contexte du mois (champ sémantique client appliqué automatiquement)
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Mois analysé
                            </label>
                            <select
                              value={selectedMonth}
                              onChange={(e) => setSelectedMonth(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            >
                              {MONTHS_FR.map((m) => (
                                <option key={m.num} value={m.num}>
                                  {m.num} — {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Année
                            </label>
                            <select
                              value={selectedYear}
                              onChange={(e) => setSelectedYear(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            >
                              {["2025", "2026", "2027"].map((y) => (
                                <option key={y} value={y}>
                                  {y}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1.5">
                            Abonnés actuels (optionnel — report automatique ensuite)
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {editPlatforms.map((pid) => {
                              const meta = PLATFORM_OPTIONS.find((p) => p.id === pid);
                              return (
                                <div key={pid}>
                                  <span className="block text-[10px] text-alf-muted mb-0.5">
                                    {meta?.label || pid}
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editFollowers[pid] || ""}
                                    onChange={(e) =>
                                      setEditFollowers((prev) => ({
                                        ...prev,
                                        [pid]: e.target.value,
                                      }))
                                    }
                                    placeholder="Auto"
                                    className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Événement clé ou focus ce mois-ci (optionnel)
                          </label>
                          <input
                            type="text"
                            value={customNote}
                            onChange={(e) => setCustomNote(e.target.value)}
                            placeholder="Ex: Sortie du clip le 14, concert le 22, lancement précommandes..."
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleLaunchMonthlyReporting}
                          className="w-full py-3 px-4 rounded-lg font-bold text-sm text-white bg-gradient-to-r from-purple-700 via-fuchsia-600 to-amber-500 hover:opacity-95 shadow-lg transition-opacity cursor-pointer"
                        >
                          🚀 Lancer le reporting {MONTHS_FR.find((m) => m.num === selectedMonth)?.label}{" "}
                          {selectedYear} — {currentClient.display_name}
                        </button>
                      </div>

                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/40 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold text-alf-text">
                            Bilans mensuels enregistrés ({currentClient.reports.length})
                          </div>
                          {currentClient.monthly_folders.length > 0 && (
                            <span className="text-[10px] text-alf-muted">
                              {currentClient.monthly_folders.length} dossier(s) sur Drive
                            </span>
                          )}
                        </div>

                        {currentClient.reports.length === 0 ? (
                          <div className="text-xs text-alf-muted py-2">
                            Aucun dashboard encore généré pour ce client.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {currentClient.reports.slice(0, 8).map((r) => (
                              <div
                                key={r.id}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-alf-border/70 bg-alf-panel/70"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-alf-text truncate">
                                    {r.period}
                                  </div>
                                  <div className="text-[10px] text-alf-muted truncate">
                                    {r.title}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openExternalUrl(r.preview_url)}
                                    className="text-[11px] px-2 py-1 rounded bg-alf-cta hover:opacity-90 text-white font-medium cursor-pointer"
                                    title="Ouvrir le Dashboard HTML/PDF"
                                  >
                                    🎨 Ouvrir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDraftReportingEmail(r.period)}
                                    className="text-[11px] px-2 py-1 rounded border border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/50 text-sky-200 cursor-pointer"
                                    title="Préparer l'email d'envoi du bilan dans Thunderbird"
                                  >
                                    ✉
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* === ONGLET 2 : COM, SÉMANTIQUE & TEMPLATES === */}
                  {activeTab === "com" && (
                    <>
                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                        <div className="text-xs font-semibold text-alf-accent">
                          🎯 Champ sémantique & Ton éditorial
                        </div>
                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Ton & posture éditoriale
                          </label>
                          <input
                            type="text"
                            value={editTone}
                            onChange={(e) => setEditTone(e.target.value)}
                            placeholder="Ex: Sombre et cinématographique, chaleureux et artisanal, pro B2B sans jargon..."
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Lexique & mots-clés à privilégier
                          </label>
                          <textarea
                            rows={2}
                            value={editKeywords}
                            onChange={(e) => setEditKeywords(e.target.value)}
                            placeholder="Ex: black metal atmosphérique, références ciné/philo, 2nd album, savoir-faire local, coulisses..."
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Mots, clichés ou tonalités à éviter
                          </label>
                          <input
                            type="text"
                            value={editAvoid}
                            onChange={(e) => setEditAvoid(e.target.value)}
                            placeholder="Ex: jargon corporate, superlatifs creux, emojis excessifs..."
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>
                      </div>

                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                        <div className="text-xs font-semibold text-sky-200">
                          📞 Moyens de communication préférés
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Contact principal
                            </label>
                            <input
                              type="text"
                              value={editContactName}
                              onChange={(e) => setEditContactName(e.target.value)}
                              placeholder="Prénom & Nom"
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Email du client
                            </label>
                            <input
                              type="email"
                              value={editContactEmail}
                              onChange={(e) => setEditContactEmail(e.target.value)}
                              placeholder="contact@client.fr"
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Téléphone / WhatsApp
                            </label>
                            <input
                              type="text"
                              value={editContactPhone}
                              onChange={(e) => setEditContactPhone(e.target.value)}
                              placeholder="06 ..."
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Canal préféré
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {COMM_CHANNELS.map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => setEditPreferredChannel(ch)}
                                  className={`text-[11px] px-2.5 py-1 rounded border transition-colors ${
                                    editPreferredChannel === ch
                                      ? "border-sky-400 bg-sky-900/50 text-sky-100 font-semibold"
                                      : "border-alf-border bg-alf-panel text-alf-muted hover:text-alf-text"
                                  }`}
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Rythme d'échange / d'envoi des bilans
                            </label>
                            <input
                              type="text"
                              value={editCadence}
                              onChange={(e) => setEditCadence(e.target.value)}
                              placeholder="Ex: Mensuel (1er lundi), Visio bi-mensuelle..."
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveAll()}
                            className="px-4 py-1.5 rounded-md text-xs font-semibold text-white bg-alf-accent hover:bg-purple-600 disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? "Enregistrement..." : "💾 Enregistrer sémantique & com"}
                          </button>
                        </div>
                      </div>

                      {/* Templates récurrents */}
                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                        <div className="text-xs font-semibold text-amber-200">
                          🧩 Templates récurrents pour ce client ({editTemplates.length})
                        </div>

                        <div className="space-y-2">
                          {editTemplates.map((tpl) => (
                            <div
                              key={tpl.id}
                              className="p-3 rounded-lg border border-alf-border/80 bg-alf-panel/70 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-semibold text-alf-text truncate">
                                    {tpl.name}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-950/60 text-alf-accent border border-purple-500/30">
                                    {tpl.channel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleUseTemplateWithAlf(tpl)}
                                    className="text-[11px] px-2.5 py-1 rounded bg-amber-600/90 hover:bg-amber-500 text-white font-medium cursor-pointer"
                                  >
                                    ⚡ Utiliser avec Alf
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTemplate(tpl.id)}
                                    className="text-[11px] px-2 py-1 rounded border border-red-800/60 text-red-300 hover:bg-red-950/50 cursor-pointer"
                                    title="Supprimer ce template"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                              <pre className="text-[11px] text-alf-muted whitespace-pre-wrap font-sans leading-relaxed">
                                {tpl.structure}
                              </pre>
                            </div>
                          ))}
                        </div>

                        <div className="p-3 rounded-lg border border-dashed border-purple-500/40 bg-purple-950/15 space-y-2">
                          <div className="text-[11px] font-semibold text-alf-accent">
                            + Ajouter un template récurrent
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={newTplName}
                              onChange={(e) => setNewTplName(e.target.value)}
                              placeholder="Nom du template (ex: Newsletter mensuelle)"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            />
                            <select
                              value={newTplChannel}
                              onChange={(e) => setNewTplChannel(e.target.value)}
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                            >
                              {TEMPLATE_CHANNELS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={3}
                            value={newTplStructure}
                            onChange={(e) => setNewTplStructure(e.target.value)}
                            placeholder="Structure / trame à suivre (ex: Hook, 3 paragraphes clés, CTA, hashtags...)"
                            className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                          <button
                            type="button"
                            disabled={!newTplName.trim() || !newTplStructure.trim() || saving}
                            onClick={handleAddTemplate}
                            className="text-xs px-3 py-1.5 rounded bg-alf-accent hover:bg-purple-600 text-white font-medium disabled:opacity-40 cursor-pointer"
                          >
                            + Enregistrer ce template
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* === ONGLET SOCIAL PLANNER === */}
                  {activeTab === "social" && (
                    <SocialPlannerTab
                      clientFolderName={currentClient.folder_name}
                      clientDisplayName={editDisplayName || currentClient.display_name}
                      clientSector={editSector}
                      clientTone={editTone}
                      onLaunchPrompt={(prompt) => {
                        onLaunchReporting(prompt, "general");
                        onClose();
                      }}
                      onNotify={onNotify}
                    />
                  )}

                  {/* === ONGLET 3 : FACTURATION MENSUELLE & ADMIN === */}
                  {activeTab === "billing" && (
                    <>
                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-emerald-200">
                              🧾 Paramètres de facturation mensuelle — {currentClient.display_name}
                            </div>
                            <div className="text-[11px] text-alf-muted mt-0.5">
                              Factures rangées automatiquement dans <span className="font-mono">00_AGENCE_&amp;_ADMIN / 02_Factures</span>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowAgencyModal((v) => !v)}
                              className="text-[11px] px-2.5 py-1.5 rounded border border-amber-500/40 bg-amber-950/30 text-amber-200 hover:bg-amber-900/40"
                            >
                              🏢 Infos The French Miller (SIRET/IBAN)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openLocalFolder(currentClient.admin_dir).catch((e) =>
                                  onNotify("Dossier", e.message, "warning")
                                )
                              }
                              className="text-[11px] px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-alf-text"
                            >
                              📁 02_Factures (Admin)
                            </button>
                          </div>
                        </div>

                        {showAgencyModal && (
                          <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/20 space-y-2.5">
                            <div className="text-xs font-semibold text-amber-200">
                              Coordonnées émetteur (The French Miller — réutilisées sur toutes tes factures)
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={agencyForm.siret || ""}
                                onChange={(e) => setAgencyForm((p) => ({ ...p, siret: e.target.value }))}
                                placeholder="SIRET The French Miller"
                                className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                              <input
                                type="text"
                                value={agencyForm.iban || ""}
                                onChange={(e) => setAgencyForm((p) => ({ ...p, iban: e.target.value }))}
                                placeholder="IBAN (FR76 ...)"
                                className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                              <input
                                type="text"
                                value={agencyForm.bic || ""}
                                onChange={(e) => setAgencyForm((p) => ({ ...p, bic: e.target.value }))}
                                placeholder="BIC"
                                className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={agencyForm.address || ""}
                                onChange={(e) => setAgencyForm((p) => ({ ...p, address: e.target.value }))}
                                placeholder="Adresse complète The French Miller"
                                className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                              <input
                                type="text"
                                value={agencyForm.vat_exemption_notice || ""}
                                onChange={(e) =>
                                  setAgencyForm((p) => ({ ...p, vat_exemption_notice: e.target.value }))
                                }
                                placeholder="Mention TVA (ex: TVA non applicable, art. 293 B du CGI)"
                                className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setShowAgencyModal(false)}
                                className="text-xs px-3 py-1 rounded border border-alf-border text-alf-muted"
                              >
                                Fermer
                              </button>
                              <button
                                type="button"
                                disabled={savingAgency}
                                onClick={handleSaveAgencyBilling}
                                className="text-xs px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold"
                              >
                                {savingAgency ? "Sauvegarde..." : "💾 Enregistrer émetteur"}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Forfait mensuel HT (€)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={editAmountHt}
                              onChange={(e) => setEditAmountHt(e.target.value)}
                              placeholder="Ex: 450"
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              TVA (%)
                            </label>
                            <select
                              value={editVatRate}
                              onChange={(e) => setEditVatRate(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            >
                              <option value="0">0 % (Franchise art. 293 B)</option>
                              <option value="20">20 % (TVA standard)</option>
                              <option value="10">10 %</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Jour d'émission (1-28)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={28}
                              value={editIssueDay}
                              onChange={(e) => setEditIssueDay(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Échéance règlement
                            </label>
                            <select
                              value={editPaymentTerms}
                              onChange={(e) => setEditPaymentTerms(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            >
                              <option value="À réception">À réception</option>
                              <option value="15 jours">15 jours</option>
                              <option value="30 jours">30 jours</option>
                              <option value="30 jours fin de mois">30 jours fin de mois</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Intitulé de la prestation mensuelle
                          </label>
                          <input
                            type="text"
                            value={editServiceLabel}
                            onChange={(e) => setEditServiceLabel(e.target.value)}
                            placeholder="Ex: Accompagnement Community Management, création de contenus & reporting mensuel"
                            className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Raison sociale client
                            </label>
                            <input
                              type="text"
                              value={editLegalName}
                              onChange={(e) => setEditLegalName(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Email facturation
                            </label>
                            <input
                              type="email"
                              value={editBillingEmail}
                              onChange={(e) => setEditBillingEmail(e.target.value)}
                              placeholder={editContactEmail || "compta@client.fr"}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              SIRET client
                            </label>
                            <input
                              type="text"
                              value={editClientSiret}
                              onChange={(e) => setEditClientSiret(e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              N° client
                            </label>
                            <input
                              type="text"
                              value={editClientNumber}
                              onChange={(e) => setEditClientNumber(e.target.value)}
                              placeholder="Ex: 6"
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Adresse de facturation du client
                            </label>
                            <input
                              type="text"
                              value={editClientAddress}
                              onChange={(e) => setEditClientAddress(e.target.value)}
                              placeholder="Rue, Code postal, Ville"
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-alf-muted mb-1">
                              Lien de paiement direct Stripe (optionnel — affiché sous Total à payer)
                            </label>
                            <input
                              type="url"
                              value={editPaymentLink}
                              onChange={(e) => setEditPaymentLink(e.target.value)}
                              placeholder="https://buy.stripe.com/..."
                              className="w-full px-3 py-1.5 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-alf-border/60">
                          <label className="flex items-center gap-2 text-xs text-alf-text cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editAutoBilling}
                              onChange={(e) => setEditAutoBilling(e.target.checked)}
                              className="accent-purple-500"
                            />
                            <span>
                              Activer l'alerte de facturation mensuelle (pastille{" "}
                              <strong className="text-amber-300">€</strong> dès le {editIssueDay} du mois)
                            </span>
                          </label>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveAll()}
                            className="px-4 py-1.5 rounded-md text-xs font-semibold text-white bg-alf-accent hover:bg-purple-600 disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? "Enregistrement..." : "💾 Enregistrer"}
                          </button>
                        </div>
                      </div>

                      {/* Générateur de facture 1 clic */}
                      <div className="p-4 rounded-xl border border-emerald-600/40 bg-emerald-950/20 space-y-3">
                        <div className="text-xs font-semibold text-emerald-200">
                          ⚡ Générer la facture mensuelle (HTML / PDF prêt à envoyer)
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          <div>
                            <label className="block text-[10px] text-alf-muted mb-1">Mois</label>
                            <select
                              value={invoiceMonth}
                              onChange={(e) => setInvoiceMonth(e.target.value)}
                              className="px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            >
                              {MONTHS_FR.map((m) => (
                                <option key={m.num} value={m.num}>
                                  {m.num} — {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-alf-muted mb-1">Année</label>
                            <select
                              value={invoiceYear}
                              onChange={(e) => setInvoiceYear(e.target.value)}
                              className="px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text"
                            >
                              {["2025", "2026", "2027"].map((y) => (
                                <option key={y} value={y}>
                                  {y}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            disabled={generatingInvoice || !editAmountHt}
                            onClick={handleGenerateInvoice}
                            className="px-4 py-2 rounded-md text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
                          >
                            {generatingInvoice
                              ? "Génération..."
                              : `🧾 Générer la facture ${invoiceYear}-${invoiceMonth}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDraftBillingEmail()}
                            className="px-3 py-2 rounded-md text-xs font-medium text-sky-200 border border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/50 cursor-pointer"
                          >
                            ✉ Brouillon d'envoi Thunderbird
                          </button>
                        </div>
                        {!agencyBilling?.siret && (
                          <div className="text-[11px] text-amber-300/90">
                            💡 Pense à cliquer sur <strong>🏢 Infos The French Miller</strong> ci-dessus une première fois pour enregistrer ton SIRET et ton IBAN.
                          </div>
                        )}
                      </div>

                      {/* Historique des factures du client */}
                      <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/40 space-y-2">
                        <div className="text-xs font-semibold text-alf-text">
                          Factures archivées dans 00_AGENCE_&amp;_ADMIN / 02_Factures ({currentClient.invoices.length})
                        </div>
                        {currentClient.invoices.length === 0 ? (
                          <div className="text-xs text-alf-muted">
                            Aucune facture générée pour ce client pour le moment.
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {currentClient.invoices.map((inv) => (
                              <div
                                key={inv.file_path}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-alf-border/70 bg-alf-panel/70"
                              >
                                <span className="text-xs font-mono text-alf-text truncate">
                                  {inv.filename}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openExternalUrl(inv.preview_url)}
                                    className="text-[11px] px-2.5 py-1 rounded bg-alf-cta hover:opacity-90 text-white font-medium cursor-pointer"
                                  >
                                    👁 Ouvrir / PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDraftBillingEmail(inv.filename, inv.created_at)
                                    }
                                    className="text-[11px] px-2 py-1 rounded border border-sky-500/40 bg-sky-950/40 text-sky-200 cursor-pointer"
                                  >
                                    ✉
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* === ONGLET 4 : FICHE CLIENT GÉNÉRALE === */}
                  {activeTab === "settings" && (
                    <div className="p-5 rounded-xl border border-alf-border bg-alf-bg/60 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Nom affiché dans les rapports
                          </label>
                          <input
                            type="text"
                            value={editDisplayName}
                            onChange={(e) => setEditDisplayName(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-alf-muted mb-1">
                            Secteur d'activité
                          </label>
                          <input
                            type="text"
                            value={editSector}
                            onChange={(e) => setEditSector(e.target.value)}
                            placeholder="Ex: Musique / Metal, Restauration, Événementiel..."
                            className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-alf-muted mb-1.5">
                          Réseaux sociaux suivis
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {PLATFORM_OPTIONS.map((p) => {
                            const active = editPlatforms.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => togglePlatform(p.id)}
                                className={`text-xs px-3 py-1.5 rounded-md border transition-colors ${
                                  active
                                    ? `${p.color} font-semibold`
                                    : "border-alf-border text-alf-muted bg-alf-panel hover:text-alf-text"
                                }`}
                              >
                                {active ? "✓ " : ""}
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-alf-muted mb-1.5">
                          Compteurs d'abonnés de référence
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {PLATFORM_OPTIONS.map((p) => (
                            <div key={p.id}>
                              <span className="block text-[10px] text-alf-muted mb-0.5">
                                {p.label}
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={editFollowers[p.id] || ""}
                                onChange={(e) =>
                                  setEditFollowers((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                placeholder="—"
                                className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-alf-muted mb-1">
                          Notes & objectifs globaux du client
                        </label>
                        <textarea
                          rows={4}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Contexte global, cibles, objectifs trimestriels..."
                          className="w-full px-3 py-2 text-xs rounded-md bg-alf-panel border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-alf-border">
                        {currentClient.archived ? (
                          <button
                            type="button"
                            onClick={() => handleToggleArchiveClient(currentClient, false)}
                            className="px-3 py-1.5 rounded-md text-xs font-medium border border-alf-success/50 bg-alf-success/10 text-alf-success hover:bg-alf-success/20 cursor-pointer"
                          >
                            Réactiver ce client
                          </button>
                        ) : confirmArchiveFolder === currentClient.folder_name ? (
                          <div className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-alf-danger/50 bg-alf-danger/10 text-xs">
                            <span className="text-alf-text">
                              Retirer <strong>{currentClient.display_name}</strong> des clients actifs ? (Les dossiers Google Drive restent intacts.)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleArchiveClient(currentClient, true)}
                              className="px-2.5 py-1 rounded bg-alf-danger text-white font-semibold"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmArchiveFolder(null)}
                              className="px-2 py-1 rounded border border-alf-border text-alf-muted"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmArchiveFolder(currentClient.folder_name)}
                            className="px-3 py-1.5 rounded-md text-xs border border-alf-danger/40 text-alf-danger hover:bg-alf-danger/10 cursor-pointer"
                          >
                            Retirer des clients actifs
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveAll()}
                          className="px-4 py-2 rounded-md text-xs font-semibold text-white bg-alf-accent hover:bg-purple-600 disabled:opacity-50 cursor-pointer"
                        >
                          {saving ? "Enregistrement..." : "💾 Enregistrer la fiche client"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
