import { IconEdit, IconFacebook, IconGlobe, IconInstagram, IconPlus, IconRefresh, IconSettings, IconSparkles, IconTarget } from "./Icons";
import { useEffect, useState } from "react";
import {
  dismissRadarSignal,
  getCrmOverview,
  getRadarSignals,
  getRadarStatus,
  analyzeProspectionTargetsApi,
  getProspectionConfigApi,
  getProspectLinksApi,
  openExternalUrl,
  deleteProspectionProfileApi,
  saveProspectionConfigApi,
  selectActiveProspectionProfileApi,
  saveProspectLinksApi,
  type ProspectionConfig,
  type ProspectSocialLinks,
  runRadarNow,
  syncCrmImap,
  upsertCrmDossier,
  upsertCrmProspect,
} from "../api";
import type {
  AlfMode,
  CrmOverview,
  DossierRecord,
  ProspectRecord,
  RadarStatus,
  SocialSignalRecord,
} from "../types";

interface CrmPanelProps {
  onClose: () => void;
  onAskAlf: (prompt: string, mode: AlfMode) => void;
  onNotify: (title: string, message: string, variant?: "success" | "info" | "warning") => void;
}

const PROSPECT_STATUSES: ProspectRecord["status"][] = [
  "NEW",
  "DRAFTED",
  "SENT",
  "REPLIED",
  "MEETING",
  "CLIENT",
  "ARCHIVED",
  "OPT_OUT",
];

const DOSSIER_STATUSES: DossierRecord["status"][] = [
  "DECOUVERTE",
  "DEVIS_ENVOYE",
  "EN_COURS",
  "ATTENTE_CLIENT",
  "LIVRE",
  "FACTURE",
  "CLOS",
];

export default function CrmPanel({
  onClose,
  onAskAlf,
  onNotify,
}: CrmPanelProps) {
  const [tab, setTab] = useState<"briefing" | "veille" | "prospects" | "dossiers" | "settings">("briefing");
  const [data, setData] = useState<CrmOverview | null>(null);
  const [signals, setSignals] = useState<SocialSignalRecord[]>([]);
  const [radarStatus, setRadarStatus] = useState<RadarStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [runningRadar, setRunningRadar] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [prospectLinks, setProspectLinks] = useState<Record<string, ProspectSocialLinks>>({});
  const [epInstagram, setEpInstagram] = useState("");
  const [epFacebook, setEpFacebook] = useState("");
  const [epErrors, setEpErrors] = useState<{ name?: string; email?: string; website?: string }>({});

  function validateProspectField(field: "name" | "email" | "website", val: string) {
    const v = val.trim();
    let msg: string | undefined;
    if (field === "name" && !v) {
      msg = "Le nom du contact est requis.";
    } else if (field === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      msg = "Format d'email invalide.";
    } else if (field === "website" && v && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}/i.test(v)) {
      msg = "URL de site invalide (ex: https://exemple.fr).";
    }
    setEpErrors((prev) => ({ ...prev, [field]: msg }));
    return !msg;
  }
  const [pProfiles, setPProfiles] = useState<ProspectionConfig[]>([]);
  const [pConfig, setPConfig] = useState<ProspectionConfig>({
    id: "default",
    name: "Profil principal",
    mainSector: "",
    geoZone: "",
    targetAudience: "",
    mainOffer: "",
    approachAngle: "Direct, concret, orienté valeur sans jargon commercial.",
    keywords: "",
    updatedAt: "",
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [analyzingTargets, setAnalyzingTargets] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{ text?: string; meta?: string; error?: string } | null>(null);

  // Formulaire rapide prospect
  const [showNewProspect, setShowNewProspect] = useState(false);
  const [pName, setPName] = useState("");
  const [pCompany, setPCompany] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pWebsite, setPWebsite] = useState("");
  const [pSegment, setPSegment] = useState<"tpe_artisan" | "musique" | "autre">("tpe_artisan");

  // Formulaire rapide dossier
  const [showNewDossier, setShowNewDossier] = useState(false);
  const [dClient, setDClient] = useState("");
  const [dTitle, setDTitle] = useState("");
  const [dAmount, setDAmount] = useState("");
  const [dDeadline, setDDeadline] = useState("");
  const [dNextAction, setDNextAction] = useState("");
  const [dPriority, setDPriority] = useState<"basse" | "normale" | "haute" | "urgente">("normale");

  // Édition inline d'un prospect existant
  const [editingProspectId, setEditingProspectId] = useState<number | null>(null);
  const [epName, setEpName] = useState("");
  const [epCompany, setEpCompany] = useState("");
  const [epEmail, setEpEmail] = useState("");
  const [epPhone, setEpPhone] = useState("");
  const [epWebsite, setEpWebsite] = useState("");
  const [epCity, setEpCity] = useState("");
  const [epSegment, setEpSegment] = useState<"tpe_artisan" | "musique" | "autre">("tpe_artisan");
  const [epNotes, setEpNotes] = useState("");
  const [savingProspect, setSavingProspect] = useState(false);

  // Édition inline d'un dossier existant
  const [editingDossierId, setEditingDossierId] = useState<number | null>(null);
  const [edClient, setEdClient] = useState("");
  const [edTitle, setEdTitle] = useState("");
  const [edAmount, setEdAmount] = useState("");
  const [edDeadline, setEdDeadline] = useState("");
  const [edNextAction, setEdNextAction] = useState("");
  const [edPriority, setEdPriority] = useState<"basse" | "normale" | "haute" | "urgente">("normale");
  const [edNotes, setEdNotes] = useState("");
  const [savingDossier, setSavingDossier] = useState(false);

  async function loadOverview() {
    setLoading(true);
    setErr(null);
    try {
      const [crmRes, sigRes, statusRes] = await Promise.all([
        getCrmOverview(),
        getRadarSignals("NEW").catch(() => ({ signals: [] })),
        getRadarStatus().catch(() => null),
      ]);
      setData(crmRes);
      setSignals(sigRes.signals || []);
      setRadarStatus(statusRes);
      getProspectionConfigApi().then((r) => { setPConfig(r.config); setPProfiles(r.profiles || [r.config]); }).catch(() => {});
      getProspectLinksApi().then((r) => setProspectLinks(r.links || {})).catch(() => {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function handleRunRadar() {
    setRunningRadar(true);
    setErr(null);
    try {
      const res = await runRadarNow("ALL");
      if (res.skipped) {
        onNotify("Radar Veille", res.reason || "Déjà en cours.", "info");
      } else {
        onNotify(
          "📡 Veille réseaux terminée",
          `${res.new_signals || 0} signal(s) qualifié(s), ${res.new_prospects || 0} nouveau(x) prospect(s) ajouté(s).`,
          (res.new_signals || 0) > 0 ? "success" : "info"
        );
      }
      setTab("veille");
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setRunningRadar(false);
    }
  }

  async function handleDismissSignal(id: number) {
    try {
      await dismissRadarSignal(id);
      setSignals((prev) => prev.filter((s) => s.id !== id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadOverview();
      if (cancelled) return;
      try {
        const res = await syncCrmImap("thefrenchmiller", 30);
        if (cancelled) return;
        const sentCount = res.sent_detected?.length || 0;
        const replyCount = res.replies_detected?.length || 0;
        if (sentCount > 0 || replyCount > 0) {
          await loadOverview();
          onNotify(
            "Statuts prospects mis à jour",
            `${sentCount} envoi(s) et ${replyCount} réponse(s) détecté(s) automatiquement.`,
            "success"
          );
        }
      } catch {
        // Silencieux si IMAP non configuré ou hors-ligne
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSyncImap() {
    setSyncing(true);
    setErr(null);
    try {
      const res = await syncCrmImap("thefrenchmiller", 30);
      const sentCount = res.sent_detected?.length || 0;
      const replyCount = res.replies_detected?.length || 0;
      onNotify(
        "Synchronisation IMAP terminée",
        `${sentCount} envoi(s) détecté(s), ${replyCount} réponse(s) prospect détectée(s).`,
        replyCount > 0 ? "success" : "info"
      );
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateProspect(e: React.FormEvent) {
    e.preventDefault();
    if (!pName.trim()) return;
    try {
      await upsertCrmProspect({
        name: pName.trim(),
        company: pCompany.trim() || undefined,
        email: pEmail.trim() || undefined,
        website: pWebsite.trim() || undefined,
        segment: pSegment,
        source: "ui_alf",
      });
      setPName("");
      setPCompany("");
      setPEmail("");
      setPWebsite("");
      setShowNewProspect(false);
      onNotify("Prospect enregistré", "Ajouté dans pipeline.db.", "success");
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleCreateDossier(e: React.FormEvent) {
    e.preventDefault();
    if (!dClient.trim() || !dTitle.trim()) return;
    try {
      await upsertCrmDossier({
        client_name: dClient.trim(),
        title: dTitle.trim(),
        amount_eur: dAmount ? Number(dAmount) : undefined,
        deadline: dDeadline || undefined,
        next_action: dNextAction.trim() || undefined,
        priority: dPriority,
      });
      setDClient("");
      setDTitle("");
      setDAmount("");
      setDDeadline("");
      setDNextAction("");
      setShowNewDossier(false);
      onNotify("Dossier créé", "Enregistré dans pipeline.db.", "success");
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleProspectStatusChange(id: number, status: ProspectRecord["status"]) {
    try {
      await upsertCrmProspect({ id, status });
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleDossierStatusChange(id: number, status: DossierRecord["status"]) {
    try {
      await upsertCrmDossier({ id, status });
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  function startEditProspect(p: ProspectRecord) {
    setEditingProspectId(p.id);
    setEpName(p.name || "");
    setEpCompany(p.company || "");
    setEpEmail(p.email || "");
    setEpPhone(p.phone || "");
    setEpWebsite(p.website || "");
    const pl = prospectLinks[String(p.id)] || {};
    setEpInstagram(p.instagram_url || pl.instagramUrl || "");
    setEpFacebook(p.facebook_url || pl.facebookUrl || "");
    setEpErrors({});
    setEpCity(p.city || "");
    setEpSegment(p.segment || "tpe_artisan");
    setEpNotes(p.angle_notes || "");
  }

  async function handleSaveEditProspect(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProspectId) return;
    const okName = validateProspectField("name", epName);
    const okEmail = validateProspectField("email", epEmail);
    const okWeb = validateProspectField("website", epWebsite);
    if (!okName || !okEmail || !okWeb) return;
    setSavingProspect(true);
    setErr(null);
    try {
      await upsertCrmProspect({
        id: editingProspectId,
        name: epName.trim(),
        company: epCompany.trim(),
        email: epEmail.trim(),
        phone: epPhone.trim(),
        website: epWebsite.trim(),
        instagram_url: epInstagram.trim(),
        facebook_url: epFacebook.trim(),
        city: epCity.trim(),
        segment: epSegment,
        angle_notes: epNotes.trim(),
      });
      const lr = await saveProspectLinksApi(editingProspectId, {
        instagramUrl: epInstagram.trim(),
        facebookUrl: epFacebook.trim(),
      }).catch(() => null);
      if (lr?.links) setProspectLinks(lr.links);
      setEditingProspectId(null);
      onNotify("Prospect mis à jour", "Modifications enregistrées dans pipeline.db.", "success");
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingProspect(false);
    }
  }

  function startEditDossier(d: DossierRecord) {
    setEditingDossierId(d.id);
    setEdClient(d.client_name || "");
    setEdTitle(d.title || "");
    setEdAmount(d.amount_eur !== null && d.amount_eur !== undefined ? String(d.amount_eur) : "");
    setEdDeadline(d.deadline ? d.deadline.slice(0, 10) : "");
    setEdNextAction(d.next_action || "");
    setEdPriority(d.priority || "normale");
    setEdNotes(d.notes || "");
  }

  async function handleSaveEditDossier(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDossierId || !edClient.trim() || !edTitle.trim()) return;
    setSavingDossier(true);
    setErr(null);
    try {
      await upsertCrmDossier({
        id: editingDossierId,
        client_name: edClient.trim(),
        title: edTitle.trim(),
        amount_eur: edAmount.trim() === "" ? "" : Number(edAmount),
        deadline: edDeadline.trim(),
        next_action: edNextAction.trim(),
        priority: edPriority,
        notes: edNotes.trim(),
      });
      setEditingDossierId(null);
      onNotify("Dossier mis à jour", "Modifications enregistrées dans pipeline.db.", "success");
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingDossier(false);
    }
  }

  function normalizeUrl(raw: string | undefined, kind: "web" | "instagram" | "facebook"): string {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    const clean = s.replace(/^@+/, "");
    if (kind === "instagram") return `https://www.instagram.com/${clean}`;
    if (kind === "facebook") return `https://www.facebook.com/${clean}`;
    return `https://${clean}`;
  }

  async function handleSaveProspectionConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await saveProspectionConfigApi(pConfig);
      setPConfig(res.config);
      if (Array.isArray(res.profiles)) setPProfiles(res.profiles);
      onNotify("Profil enregistré", `"${res.config.name}" sauvegardé et activé.`, "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Sauvegarde impossible.", "warning");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSelectProspectionProfile(id: string) {
    try {
      const res = await selectActiveProspectionProfileApi(id);
      setPConfig(res.config);
      setPProfiles(res.profiles);
      setAiAnalysis(null);
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Changement impossible.", "warning");
    }
  }

  function handleNewProspectionProfile() {
    setPConfig({
      id: "",
      name: `Profil ${pProfiles.length + 1}`,
      mainSector: "",
      geoZone: "",
      targetAudience: "",
      mainOffer: "",
      approachAngle: "Direct, concret, orienté valeur sans jargon commercial.",
      keywords: "",
      updatedAt: "",
    });
    setAiAnalysis(null);
  }

  async function handleDeleteProspectionProfile() {
    if (!pConfig.id || pProfiles.length <= 1) return;
    try {
      const res = await deleteProspectionProfileApi(pConfig.id);
      setPConfig(res.config);
      setPProfiles(res.profiles);
      setAiAnalysis(null);
      onNotify("Profil supprimé", `Retour sur "${res.config.name}".`, "info");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Suppression impossible.", "warning");
    }
  }

  async function handleAnalyzeTargetsLocal() {
    setAnalyzingTargets(true);
    setAiAnalysis(null);
    try {
      await saveProspectionConfigApi(pConfig).catch(() => {});
      const res = await analyzeProspectionTargetsApi(pConfig);
      if (res.ok && res.analysis) {
        setAiAnalysis({
          text: res.analysis,
          meta: `${res.provider || "local"} · ${res.model || ""}`,
        });
      } else {
        setAiAnalysis({ error: res.error || "Analyse impossible." });
      }
    } catch (err) {
      setAiAnalysis({ error: err instanceof Error ? err.message : "Erreur analyse IA locale." });
    } finally {
      setAnalyzingTargets(false);
    }
  }

  const filteredProspects = (data?.prospects || []).filter((p) =>
    statusFilter === "ALL" ? true : p.status === statusFilter
  );

  return (
    <div className="h-full w-full flex flex-col bg-alf-bg overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col bg-alf-panel overflow-hidden">
        {/* En-tête */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-alf-border">
          <div>
            <h3 className="text-base font-semibold text-alf-text">
              <span className="inline-flex items-center gap-2 font-heading"><IconTarget size={17} className="text-alf-accent" />Pilotage Prospection & Dossiers</span>
            </h3>
            <p className="text-xs text-alf-muted">
              Base SQLite locale (pipeline.db) · Workflow Draft-First Thunderbird
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunRadar}
              disabled={runningRadar || radarStatus?.is_running}
              className="px-3 py-1.5 text-xs rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent disabled:opacity-50"
            >
              {runningRadar || radarStatus?.is_running
                ? "📡 Veille en cours..."
                : "📡 Lancer la veille"}
            </button>
            <button
              type="button"
              onClick={handleSyncImap}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent disabled:opacity-50 transition-colors"
            >
              {syncing ? "Sync IMAP..." : <><IconRefresh size={13} />Sync IMAP</>}
            </button>
            <button
              type="button"
              onClick={loadOverview}
              disabled={loading}
              className="px-2.5 py-1.5 text-xs rounded border border-alf-border text-alf-muted hover:text-alf-text"
            >
              Actualiser
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 text-sm text-alf-muted hover:text-alf-text"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Onglets */}
        <div className="flex items-center gap-2 px-6 py-2 border-b border-alf-border bg-alf-bg/40">
          <button
            type="button"
            onClick={() => setTab("briefing")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
              tab === "briefing"
                ? "bg-alf-accent text-white font-medium"
                : "text-alf-muted hover:text-alf-text"
            }`}
          >
            Briefing du jour
          </button>
          <button
            type="button"
            onClick={() => setTab("veille")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
              tab === "veille"
                ? "bg-alf-accent text-white font-medium"
                : "text-alf-muted hover:text-alf-text"
            }`}
          >
            Veille & Signaux ({signals.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("prospects")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
              tab === "prospects"
                ? "bg-alf-accent text-white font-medium"
                : "text-alf-muted hover:text-alf-text"
            }`}
          >
            Prospects ({data?.prospects.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab("dossiers")}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
              tab === "dossiers"
                ? "bg-alf-accent text-white font-medium"
                : "text-alf-muted hover:text-alf-text"
            }`}
          >
            Dossiers actifs ({data?.dossiers.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
              tab === "settings"
                ? "bg-alf-accent text-white font-medium"
                : "text-alf-muted hover:text-alf-text"
            }`}
          >
            <IconSettings size={13} />Paramètres & Cibles
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onAskAlf(
                "Fais-moi mon briefing prospection et suivi de dossiers du jour en croisant pipeline.db.",
                "prospection"
              );
            }}
            className="ml-auto px-3 py-1.5 text-xs rounded border border-alf-accent/50 text-alf-accent hover:bg-alf-accent/10"
          >
            💬 Demander le briefing à Alf
          </button>
        </div>

        {err && (
          <div className="px-6 py-2 text-xs text-red-300 bg-red-950/40 border-b border-red-800">
            {err}
          </div>
        )}

        {/* Contenu */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && !data ? (
            <div className="text-xs text-alf-muted text-center py-12">
              Chargement de pipeline.db...
            </div>
          ) : tab === "briefing" && data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Réponses reçues */}
              <div className="p-4 rounded-lg border border-emerald-800/60 bg-emerald-950/15">
                <div className="text-xs font-semibold text-emerald-300 mb-2">
                  Réponses prospects à traiter ({data.briefing.replied_prospects.length})
                </div>
                {data.briefing.replied_prospects.length === 0 ? (
                  <p className="text-xs text-alf-muted">Aucune réponse en attente.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.briefing.replied_prospects.map((p) => (
                      <li key={p.id} className="text-xs flex items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-alf-text">{p.name}</span>
                          {p.company && <span className="text-alf-muted"> ({p.company})</span>}
                          <div className="text-[11px] text-alf-muted">{p.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onAskAlf(
                              `Retrouve la dernière réponse de ${p.name} (${p.email || p.company}) et prépare un brouillon de réponse adapté.`,
                              "prospection"
                            );
                          }}
                          className="px-2 py-1 text-[11px] rounded bg-emerald-700/40 text-emerald-200 hover:bg-emerald-700/60"
                        >
                          Traiter
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Relances dues */}
              <div className="p-4 rounded-lg border border-amber-800/60 bg-amber-950/15">
                <div className="text-xs font-semibold text-amber-300 mb-2">
                  Relances dues J+5+ ({data.briefing.due_followups.length})
                </div>
                {data.briefing.due_followups.length === 0 ? (
                  <p className="text-xs text-alf-muted">Aucune relance échue aujourd'hui.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.briefing.due_followups.map((p) => (
                      <li key={p.id} className="text-xs flex items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-alf-text">{p.name}</span>
                          <div className="text-[11px] text-alf-muted">{p.reason}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onAskAlf(
                              `Prépare un brouillon IMAP de relance courte et courtoise pour ${p.name} (${p.email}) basé sur ses notes : ${p.angle_notes || "aucune note"}.`,
                              "prospection"
                            );
                          }}
                          className="px-2 py-1 text-[11px] rounded bg-amber-700/40 text-amber-200 hover:bg-amber-700/60"
                        >
                          Relancer
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Brouillons en attente dans Thunderbird */}
              <div className="p-4 rounded-lg border border-alf-border bg-alf-bg/50">
                <div className="text-xs font-semibold text-alf-text mb-2">
                  Brouillons en attente dans Thunderbird ({data.briefing.drafts_waiting_in_thunderbird.length})
                </div>
                {data.briefing.drafts_waiting_in_thunderbird.length === 0 ? (
                  <p className="text-xs text-alf-muted">Aucun brouillon en attente d'envoi.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.briefing.drafts_waiting_in_thunderbird.map((p) => (
                      <li key={p.id} className="text-xs text-alf-text">
                        {p.name}{" "}
                        <span className="text-alf-muted">
                          — {p.email || "(sans email)"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Dossiers prioritaires / échéances */}
              <div className="p-4 rounded-lg border border-blue-800/60 bg-blue-950/15">
                <div className="text-xs font-semibold text-blue-300 mb-2">
                  Dossiers prioritaires ou échéances proches ({data.briefing.priority_or_due_dossiers.length})
                </div>
                {data.briefing.priority_or_due_dossiers.length === 0 ? (
                  <p className="text-xs text-alf-muted">Aucun dossier urgent ou échu.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.briefing.priority_or_due_dossiers.map((d) => (
                      <li key={d.id} className="text-xs flex items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-alf-text">
                            {d.client_name} — {d.title}
                          </span>
                          <div className="text-[11px] text-alf-muted">
                            {d.status} · {d.next_action || "Aucune action définie"}
                            {d.deadline ? ` · Échéance ${d.deadline}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setTab("dossiers");
                              startEditDossier(d);
                            }}
                            title="Modifier le nom, le titre ou les notes du dossier"
                            className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onAskAlf(
                                `Fais-moi le point complet sur le dossier #${d.id} (${d.client_name} - ${d.title}).`,
                                "dossiers"
                              );
                            }}
                            className="px-2 py-1 text-[11px] rounded bg-blue-700/40 text-blue-200 hover:bg-blue-700/60"
                          >
                            Point 360°
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === "veille" ? (
            <div className="space-y-4">
              {radarStatus?.last_run && (
                <div className="p-3 rounded-lg border border-purple-800/50 bg-purple-950/20 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-purple-200">
                      Dernière veille ({radarStatus.last_run.trigger}) :
                    </span>{" "}
                    <span className="text-alf-muted">
                      {new Date(radarStatus.last_run.started_at).toLocaleString("fr-FR")} ·{" "}
                      {radarStatus.last_run.radars_scanned} radars ·{" "}
                      {radarStatus.last_run.new_signals} signal(s) ·{" "}
                      {radarStatus.last_run.new_prospects} nouveau(x) prospect(s)
                    </span>
                    {radarStatus.last_run.summary && (
                      <div className="text-alf-text/90 mt-1">
                        {radarStatus.last_run.summary}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {signals.length === 0 ? (
                <div className="text-xs text-alf-muted text-center py-10 space-y-2">
                  <div>Aucun nouveau signal social en attente.</div>
                  <div>
                    Clique sur <strong>📡 Lancer la veille</strong> ci-dessus pour scanner Instagram, LinkedIn, Facebook, Ulule, Bandcamp, YouTube et les flux RSS (Essonne / Île-de-France / France / International).
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {signals.map((sig) => (
                    <div
                      key={sig.id}
                      className="p-3.5 rounded-lg border border-alf-border bg-alf-bg/70 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded uppercase text-[10px] font-semibold bg-purple-500/20 text-purple-200 border border-purple-500/40">
                            {sig.platform}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] bg-alf-panel border border-alf-border text-alf-muted">
                            {sig.segment}
                          </span>
                          {sig.region && (
                            <span className="text-[11px] text-alf-muted">
                              📍 {sig.region}
                            </span>
                          )}
                          <span className="font-semibold text-alf-text">
                            {sig.title}
                          </span>
                          {sig.detected_handle && (
                            <span className="text-alf-accent font-mono text-[11px]">
                              {sig.detected_handle}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openExternalUrl(sig.url)}
                            className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text"
                          >
                            Source ↗
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onAskAlf(
                                `À partir du signal détecté sur ${sig.platform} pour "${sig.title}" (${sig.url}${
                                  sig.detected_handle
                                    ? `, handle ${sig.detected_handle} : audite-le avec instagram_inspect_business_account si possible`
                                    : ""
                                }), analyse son site/contact si disponible et prépare un brouillon IMAP personnalisé (offre suggérée : ${
                                  sig.recommended_offer || "à adapter"
                                }).`,
                                "prospection"
                              );
                            }}
                            className="px-2.5 py-1 text-[11px] rounded bg-alf-accent text-white hover:opacity-90"
                          >
                            Brouillon
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDismissSignal(sig.id)}
                            className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-red-300"
                            title="Ignorer ce signal"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      {sig.signal_reason && (
                        <div className="text-alf-text/90">
                          <span className="text-alf-muted">Signal : </span>
                          {sig.signal_reason}
                        </div>
                      )}
                      {sig.recommended_offer && (
                        <div className="text-emerald-300/90">
                          <span className="text-alf-muted">Offre conseillée : </span>
                          {sig.recommended_offer}
                        </div>
                      )}
                      {sig.angle_suggestion && (
                        <div className="text-alf-text/75 italic">
                          « {sig.angle_suggestion} »
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === "prospects" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {["ALL", ...PROSPECT_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2 py-1 text-[11px] rounded border ${
                        statusFilter === st
                          ? "border-alf-accent bg-alf-accent/20 text-alf-text"
                          : "border-alf-border text-alf-muted hover:text-alf-text"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewProspect(!showNewProspect)}
                  className="px-3 py-1.5 text-xs rounded bg-alf-accent text-white font-medium hover:opacity-90"
                >
                  + Nouveau prospect
                </button>
              </div>

              {showNewProspect && (
                <form
                  onSubmit={handleCreateProspect}
                  className="p-4 rounded-lg border border-alf-border bg-alf-bg grid grid-cols-1 md:grid-cols-3 gap-2"
                >
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Nom du contact *"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    value={pCompany}
                    onChange={(e) => setPCompany(e.target.value)}
                    placeholder="Entreprise / Groupe"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                    placeholder="Email"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    value={pWebsite}
                    onChange={(e) => setPWebsite(e.target.value)}
                    placeholder="Site web (https://...)"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <select
                    value={pSegment}
                    onChange={(e) =>
                      setPSegment(e.target.value as "tpe_artisan" | "musique" | "autre")
                    }
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  >
                    <option value="tpe_artisan">Segment : TPE / Artisan</option>
                    <option value="musique">Segment : Musique</option>
                    <option value="autre">Segment : Autre</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs rounded bg-emerald-600 text-white font-medium hover:bg-emerald-500"
                  >
                    Enregistrer
                  </button>
                </form>
              )}

              {filteredProspects.length === 0 ? (
                <div className="text-xs text-alf-muted text-center py-8">
                  Aucun prospect trouvé. Demande à Alf d'analyser une URL ou ajoute un prospect ci-dessus.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredProspects.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 text-xs space-y-2"
                    >
                      {editingProspectId === p.id ? (
                        <form onSubmit={handleSaveEditProspect} className="space-y-2">
                          <div className="text-[11px] font-semibold text-alf-accent">
                            <span className="inline-flex items-center gap-1"><IconEdit size={12} />Modifier</span> le prospect #{p.id}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            <input
                              required
                              value={epName}
                              onChange={(e) => setEpName(e.target.value)}
                              onBlur={(e) => validateProspectField("name", e.target.value)}
                              aria-invalid={Boolean(epErrors.name)}
                              placeholder="Nom du contact *"
                              aria-label="Nom du prospect"
                              className={`px-2.5 py-1.5 text-xs rounded bg-alf-panel border text-alf-text ${epErrors.name ? "border-alf-danger" : "border-alf-border"}`}
                            />
                            <input
                              value={epCompany}
                              onChange={(e) => setEpCompany(e.target.value)}
                              placeholder="Entreprise / Groupe"
                              aria-label="Entreprise du prospect"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              value={epEmail}
                              onChange={(e) => setEpEmail(e.target.value)}
                              onBlur={(e) => validateProspectField("email", e.target.value)}
                              aria-invalid={Boolean(epErrors.email)}
                              placeholder="Email"
                              aria-label="Email du prospect"
                              className={`px-2.5 py-1.5 text-xs rounded bg-alf-panel border text-alf-text ${epErrors.email ? "border-alf-danger" : "border-alf-border"}`}
                            />
                            <input
                              value={epPhone}
                              onChange={(e) => setEpPhone(e.target.value)}
                              placeholder="Téléphone"
                              aria-label="Téléphone du prospect"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              value={epWebsite}
                              onChange={(e) => setEpWebsite(e.target.value)}
                              onBlur={(e) => validateProspectField("website", e.target.value)}
                              aria-invalid={Boolean(epErrors.website)}
                              placeholder="Site web (https://...)"
                              aria-label="Site web du prospect"
                              className={`px-2.5 py-1.5 text-xs rounded bg-alf-panel border text-alf-text ${epErrors.website ? "border-alf-danger" : "border-alf-border"}`}
                            />
                            <input
                              value={epInstagram}
                              onChange={(e) => setEpInstagram(e.target.value)}
                              placeholder="Instagram (@handle ou https://...)"
                              aria-label="Instagram du prospect"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              value={epFacebook}
                              onChange={(e) => setEpFacebook(e.target.value)}
                              placeholder="Facebook (page ou https://...)"
                              aria-label="Facebook du prospect"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            {(epErrors.name || epErrors.email || epErrors.website) && (
                              <div className="md:col-span-3 text-[11px] text-alf-danger">
                                {[epErrors.name, epErrors.email, epErrors.website].filter(Boolean).join(" · ")}
                              </div>
                            )}
                            <div className="flex gap-2">
                              <input
                                value={epCity}
                                onChange={(e) => setEpCity(e.target.value)}
                                placeholder="Ville"
                                aria-label="Ville du prospect"
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              />
                              <select
                                value={epSegment}
                                onChange={(e) =>
                                  setEpSegment(e.target.value as "tpe_artisan" | "musique" | "autre")
                                }
                                aria-label="Segment du prospect"
                                className="px-2 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                              >
                                <option value="tpe_artisan">TPE / Artisan</option>
                                <option value="musique">Musique</option>
                                <option value="autre">Autre</option>
                              </select>
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={epNotes}
                            onChange={(e) => setEpNotes(e.target.value)}
                            placeholder="Notes / angle de prospection..."
                            aria-label="Notes du prospect"
                            className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingProspectId(null)}
                              className="px-3 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text"
                            >
                              Annuler
                            </button>
                            <button
                              type="submit"
                              disabled={savingProspect}
                              className="px-3 py-1 text-[11px] rounded bg-emerald-600 text-white font-medium hover:bg-emerald-500 disabled:opacity-50"
                            >
                              {savingProspect ? "Enregistrement..." : "💾 Enregistrer"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-alf-text">
                              {p.name}
                              {p.company && (
                                <span className="text-alf-muted font-normal"> · {p.company}</span>
                              )}
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-alf-panel border border-alf-border text-alf-muted">
                                {p.segment}
                              </span>
                            </div>
                            <div className="text-[11px] text-alf-muted mt-0.5 flex flex-wrap items-center gap-x-1.5">
                              <span>{p.email || "(pas d'email)"}</span>
                              <span>·</span>
                              <span
                                className={
                                  p.phone && !/^indisponible$/i.test(p.phone.trim())
                                    ? "text-alf-text/90"
                                    : "text-amber-400/90"
                                }
                              >
                                {p.phone && !/^indisponible$/i.test(p.phone.trim())
                                  ? `Tél : ${p.phone}`
                                  : "Tél : Indisponible"}
                              </span>
                              {p.city ? <span>{`· ${p.city}`}</span> : null}
                              {p.website ? <span>{`· ${p.website}`}</span> : null}
                            </div>
                            {p.angle_notes && (
                              <div className="text-[11px] text-alf-text/75 mt-1 line-clamp-2">
                                {p.angle_notes}
                              </div>
                            )}
                            {(() => {
                              const webUrl = normalizeUrl(p.website || undefined, "web");
                              const igUrl = normalizeUrl(
                                p.instagram_url || prospectLinks[String(p.id)]?.instagramUrl,
                                "instagram"
                              );
                              const fbUrl = normalizeUrl(
                                p.facebook_url || prospectLinks[String(p.id)]?.facebookUrl,
                                "facebook"
                              );
                              return (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <button
                                    type="button"
                                    disabled={!webUrl}
                                    onClick={() => webUrl && openExternalUrl(webUrl)}
                                    title={webUrl || "Aucun site renseigné (clic Modifier)"}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full border border-alf-border bg-alf-surface/70 text-alf-text hover:border-alf-accent disabled:opacity-35 transition-colors"
                                  >
                                    <IconGlobe size={11} />Site
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!igUrl}
                                    onClick={() => igUrl && openExternalUrl(igUrl)}
                                    title={igUrl || "Aucun Instagram renseigné (clic Modifier)"}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full border border-alf-border bg-alf-surface/70 text-alf-text hover:border-alf-accent disabled:opacity-35 transition-colors"
                                  >
                                    <IconInstagram size={11} />Instagram
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!fbUrl}
                                    onClick={() => fbUrl && openExternalUrl(fbUrl)}
                                    title={fbUrl || "Aucun Facebook renseigné (clic Modifier)"}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full border border-alf-border bg-alf-surface/70 text-alf-text hover:border-alf-accent disabled:opacity-35 transition-colors"
                                  >
                                    <IconFacebook size={11} />Facebook
                                  </button>
                                </div>
                              );
                            })()}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {p.website && (
                              <button
                                type="button"
                                onClick={() => {
                                  const igKnown = p.instagram_url || prospectLinks[String(p.id)]?.instagramUrl || "inconnu";
                                  const fbKnown = p.facebook_url || prospectLinks[String(p.id)]?.facebookUrl || "inconnu";
                                  onClose();
                                  onAskAlf(
                                    `Audite la fiche incomplète du prospect #${p.id} "${p.name}" (${p.company || p.segment}) via analyze_prospect sur ${p.website}, puis mets à jour la fiche via upsert_prospect avec l'email, le téléphone exact (ou "Indisponible" si absent), les URLs exactes instagram_url (${igKnown}) et facebook_url (${fbKnown}), et un angle d'attaque réévalué.`,
                                    "prospection"
                                  );
                                }}
                                title="Ré-auditer le site et compléter téléphone / réseaux sociaux via Alf"
                                className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent/60"
                              >
                                Enrichir
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditProspect(p)}
                              title="Modifier ce prospect (nom, entreprise, email, notes...)"
                              className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent/60"
                            >
                              <span className="inline-flex items-center gap-1"><IconEdit size={12} />Modifier</span>
                            </button>
                            <select
                              value={p.status}
                              onChange={(e) =>
                                handleProspectStatusChange(
                                  p.id,
                                  e.target.value as ProspectRecord["status"]
                                )
                              }
                              className="px-2 py-1 text-[11px] rounded bg-alf-panel border border-alf-border text-alf-text"
                            >
                              {PROSPECT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            {p.status !== "OPT_OUT" && (
                              <button
                                type="button"
                                onClick={() => {
                                  const igKnown = p.instagram_url || prospectLinks[String(p.id)]?.instagramUrl || "non renseigné";
                                  const fbKnown = p.facebook_url || prospectLinks[String(p.id)]?.facebookUrl || "non renseigné";
                                  const phoneKnown = p.phone && !/^indisponible$/i.test(p.phone.trim()) ? p.phone : "Indisponible";
                                  onClose();
                                  onAskAlf(
                                    `Charge mon contexte de prospection (${p.segment}). Fiche actuelle : nom="${p.name}", entreprise="${p.company || ""}", email="${p.email || "à trouver"}", tél="${phoneKnown}", ville="${p.city || "non précisée"}", site="${p.website || "aucun"}", instagram="${igKnown}", facebook="${fbKnown}", notes="${p.angle_notes || ""}". ${
                                      p.website
                                        ? `Si le téléphone ou les URLs sociales manquent ou sont anciens, lance analyze_prospect sur ${p.website} et mets d'abord la fiche à jour via upsert_prospect (sans jamais mentionner un réseau social sans son URL exacte ni omettre "Indisponible" si aucun téléphone). `
                                        : ""
                                    }Crée ensuite un brouillon IMAP personnalisé : choisis intelligemment le CTA le plus pertinent entre une visio de 30 minutes gratuite et un simple coup de téléphone informel dans la semaine (évite de proposer un appel si le téléphone est Indisponible).`,
                                    "prospection"
                                  );
                                }}
                                className="px-2.5 py-1 text-[11px] rounded bg-alf-cta text-white font-medium hover:opacity-90 transition-opacity"
                              >
                                Brouillon
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowNewDossier(!showNewDossier)}
                  className="px-3 py-1.5 text-xs rounded bg-alf-accent text-white font-medium hover:opacity-90"
                >
                  + Nouveau dossier client
                </button>
              </div>

              {showNewDossier && (
                <form
                  onSubmit={handleCreateDossier}
                  className="p-4 rounded-lg border border-alf-border bg-alf-bg grid grid-cols-1 md:grid-cols-3 gap-2"
                >
                  <input
                    required
                    value={dClient}
                    onChange={(e) => setDClient(e.target.value)}
                    placeholder="Client / Entreprise *"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    required
                    value={dTitle}
                    onChange={(e) => setDTitle(e.target.value)}
                    placeholder="Intitulé du dossier *"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    type="number"
                    value={dAmount}
                    onChange={(e) => setDAmount(e.target.value)}
                    placeholder="Montant HT (€)"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    type="date"
                    value={dDeadline}
                    onChange={(e) => setDDeadline(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <input
                    value={dNextAction}
                    onChange={(e) => setDNextAction(e.target.value)}
                    placeholder="Prochaine action"
                    className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                  <div className="flex gap-2">
                    <select
                      value={dPriority}
                      onChange={(e) =>
                        setDPriority(
                          e.target.value as "basse" | "normale" | "haute" | "urgente"
                        )
                      }
                      className="flex-1 px-2 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                    >
                      <option value="basse">Basse</option>
                      <option value="normale">Normale</option>
                      <option value="haute">Haute</option>
                      <option value="urgente">Urgente</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs rounded bg-emerald-600 text-white font-medium hover:bg-emerald-500"
                    >
                      Créer
                    </button>
                  </div>
                </form>
              )}

              {(data?.dossiers || []).length === 0 ? (
                <div className="text-xs text-alf-muted text-center py-8">
                  Aucun dossier actif pour le moment.
                </div>
              ) : (
                <div className="space-y-2">
                  {(data?.dossiers || []).map((d) => (
                    <div
                      key={d.id}
                      className="p-3 rounded-lg border border-alf-border bg-alf-bg/60 text-xs space-y-2"
                    >
                      {editingDossierId === d.id ? (
                        <form onSubmit={handleSaveEditDossier} className="space-y-2">
                          <div className="text-[11px] font-semibold text-alf-accent">
                            <span className="inline-flex items-center gap-1"><IconEdit size={12} />Modifier</span> le dossier #{d.id}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            <input
                              required
                              value={edClient}
                              onChange={(e) => setEdClient(e.target.value)}
                              placeholder="Client / Entreprise *"
                              aria-label="Nom du client"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              required
                              value={edTitle}
                              onChange={(e) => setEdTitle(e.target.value)}
                              placeholder="Intitulé du dossier *"
                              aria-label="Intitulé du dossier"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              type="number"
                              value={edAmount}
                              onChange={(e) => setEdAmount(e.target.value)}
                              placeholder="Montant HT (€)"
                              aria-label="Montant HT"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              type="date"
                              value={edDeadline}
                              onChange={(e) => setEdDeadline(e.target.value)}
                              aria-label="Échéance"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <input
                              value={edNextAction}
                              onChange={(e) => setEdNextAction(e.target.value)}
                              placeholder="Prochaine action"
                              aria-label="Prochaine action"
                              className="px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <select
                              value={edPriority}
                              onChange={(e) =>
                                setEdPriority(
                                  e.target.value as "basse" | "normale" | "haute" | "urgente"
                                )
                              }
                              aria-label="Priorité"
                              className="px-2 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                            >
                              <option value="basse">Priorité : Basse</option>
                              <option value="normale">Priorité : Normale</option>
                              <option value="haute">Priorité : Haute</option>
                              <option value="urgente">Priorité : Urgente</option>
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={edNotes}
                            onChange={(e) => setEdNotes(e.target.value)}
                            placeholder="Notes du dossier..."
                            aria-label="Notes du dossier"
                            className="w-full px-2.5 py-1.5 text-xs rounded bg-alf-panel border border-alf-border text-alf-text"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingDossierId(null)}
                              className="px-3 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text"
                            >
                              Annuler
                            </button>
                            <button
                              type="submit"
                              disabled={savingDossier}
                              className="px-3 py-1 text-[11px] rounded bg-emerald-600 text-white font-medium hover:bg-emerald-500 disabled:opacity-50"
                            >
                              {savingDossier ? "Enregistrement..." : "💾 Enregistrer"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-alf-text">
                              #{d.id} · {d.client_name} — {d.title}
                              {d.amount_eur ? (
                                <span className="ml-2 text-emerald-300 font-mono">
                                  {d.amount_eur} € HT
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[11px] text-alf-muted mt-0.5">
                              Priorité : {d.priority}
                              {d.deadline ? ` · Échéance : ${d.deadline}` : ""}
                              {d.next_action ? ` · Suivant : ${d.next_action}` : ""}
                            </div>
                            {d.notes && (
                              <div className="text-[11px] text-alf-text/75 mt-1 line-clamp-2">
                                {d.notes}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditDossier(d)}
                              title="Modifier ce dossier (client, titre, montant, échéance, notes...)"
                              className="px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent/60"
                            >
                              <span className="inline-flex items-center gap-1"><IconEdit size={12} />Modifier</span>
                            </button>
                            <select
                              value={d.status}
                              onChange={(e) =>
                                handleDossierStatusChange(
                                  d.id,
                                  e.target.value as DossierRecord["status"]
                                )
                              }
                              className="px-2 py-1 text-[11px] rounded bg-alf-panel border border-alf-border text-alf-text"
                            >
                              {DOSSIER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onAskAlf(
                                  `Fais-moi un point complet 360° sur le dossier #${d.id} (${d.client_name} - ${d.title}) et propose la prochaine action.`,
                                  "dossiers"
                                );
                              }}
                              className="px-2.5 py-1 text-[11px] rounded border border-alf-accent/50 text-alf-accent hover:bg-alf-accent/10"
                            >
                              Point 360°
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* === ONGLET PARAMÈTRES & CIBLES + ANALYSE IA LOCALE === */}
          {tab === "settings" && (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveProspectionConfig}
                className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3 text-xs"
              >
                <div>
                  <h3 className="text-sm font-bold text-alf-text">
                    Paramètres de prospection & secteur d'activité
                  </h3>
                  <p className="text-[11px] text-alf-muted mt-0.5">
                    Enregistre plusieurs profils selon tes offres ou activités. Le profil actif guide l'analyse IA locale et tes brouillons.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-alf-border bg-alf-surface/50">
                  <select
                    value={pConfig.id || ""}
                    onChange={(e) => e.target.value && handleSelectProspectionProfile(e.target.value)}
                    aria-label="Profil de prospection actif"
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  >
                    {!pConfig.id && <option value="">Nouveau profil (non enregistré)</option>}
                    {pProfiles.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name}{pr.mainSector ? ` — ${pr.mainSector}` : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleNewProspectionProfile}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-alf-border bg-alf-panel text-alf-text hover:border-alf-accent"
                  >
                    <IconPlus size={12} />Nouveau profil
                  </button>
                  {pConfig.id && pProfiles.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDeleteProspectionProfile}
                      className="px-2.5 py-1.5 rounded border border-alf-danger/50 text-alf-danger hover:bg-alf-danger/10"
                    >
                      Supprimer
                    </button>
                  )}
                </div>
                <label className="block space-y-1 text-alf-muted">
                  Nom du profil
                  <input
                    type="text"
                    required
                    value={pConfig.name}
                    onChange={(e) => setPConfig({ ...pConfig, name: e.target.value })}
                    placeholder="Ex: Agence Web / TPE locales, Musique & Labels..."
                    className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="space-y-1 text-alf-muted">
                    Secteur d'activité principal
                    <input
                      type="text"
                      value={pConfig.mainSector}
                      onChange={(e) => setPConfig({ ...pConfig, mainSector: e.target.value })}
                      placeholder="Ex: Communication digitale, Musique, Artisanat, Immobilier..."
                      className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                    />
                  </label>
                  <label className="space-y-1 text-alf-muted">
                    Zone géographique
                    <input
                      type="text"
                      value={pConfig.geoZone}
                      onChange={(e) => setPConfig({ ...pConfig, geoZone: e.target.value })}
                      placeholder="Ex: Île-de-France, Lyon, France entière..."
                      className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                    />
                  </label>
                  <label className="space-y-1 text-alf-muted">
                    Cible idéale / Persona prospect
                    <input
                      type="text"
                      value={pConfig.targetAudience}
                      onChange={(e) => setPConfig({ ...pConfig, targetAudience: e.target.value })}
                      placeholder="Ex: Gérants TPE, salles de concert, labels indépendants..."
                      className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                    />
                  </label>
                  <label className="space-y-1 text-alf-muted">
                    Offre / Proposition de valeur
                    <input
                      type="text"
                      value={pConfig.mainOffer}
                      onChange={(e) => setPConfig({ ...pConfig, mainOffer: e.target.value })}
                      placeholder="Ex: Gestion réseaux sociaux + refonte visibilité locale"
                      className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-alf-muted">
                  Angle & ton d'approche
                  <input
                    type="text"
                    value={pConfig.approachAngle}
                    onChange={(e) => setPConfig({ ...pConfig, approachAngle: e.target.value })}
                    className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
                <label className="block space-y-1 text-alf-muted">
                  Mots-clés / signaux à surveiller
                  <input
                    type="text"
                    value={pConfig.keywords}
                    onChange={(e) => setPConfig({ ...pConfig, keywords: e.target.value })}
                    placeholder="Ex: ouverture, lancement, nouveau site, recrutement, concert..."
                    className="w-full px-3 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="px-3 py-1.5 rounded bg-alf-accent text-white font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {savingConfig ? "Enregistrement..." : "Enregistrer les paramètres"}
                  </button>
                  <button
                    type="button"
                    disabled={analyzingTargets}
                    onClick={handleAnalyzeTargetsLocal}
                    className="px-3 py-1.5 rounded border border-alf-accent/50 bg-alf-accent/15 text-alf-accent hover:bg-alf-accent/25 font-medium disabled:opacity-50"
                  >
                    {analyzingTargets ? "Analyse IA locale en cours..." : <span className="inline-flex items-center gap-1.5"><IconSparkles size={13} />Analyser mes cibles (IA locale)</span>}
                  </button>
                </div>
              </form>

              {aiAnalysis && (
                <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 text-xs space-y-2">
                  {aiAnalysis.error ? (
                    <div className="space-y-2">
                      <div className="text-amber-300">{aiAnalysis.error}</div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAskAlf(
                            `Analyse mes cibles de prospection pour le secteur "${pConfig.mainSector || "non précisé"}" (zone : ${pConfig.geoZone || "France"}, cible : ${pConfig.targetAudience || "à définir"}, offre : ${pConfig.mainOffer || "à préciser"}). Propose le top 3 segments prioritaires, signaux d'opportunité, 3 angles d'accroche et erreurs à éviter.`,
                            "prospection"
                          );
                        }}
                        className="px-3 py-1.5 rounded border border-alf-accent/50 text-alf-accent hover:bg-alf-accent/10"
                      >
                        Lancer l'analyse dans le chat Alf
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] font-semibold text-alf-accent">
                        Analyse IA locale ({aiAnalysis.meta})
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs text-alf-text leading-relaxed">
                        {aiAnalysis.text}
                      </pre>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
