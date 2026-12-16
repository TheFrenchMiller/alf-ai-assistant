import { useEffect, useState } from "react";
import {
  createSubProfileApi,
  deleteSubProfileApi,
  initOwnerProfileApi,
  switchProfileApi,
  updateOrganizationBrandApi,
  updateOwnPersonalizationApi,
  updateSubProfilePermissionsApi,
  type AlfModuleId,
  type OrganizationBrand,
  type ProfileAiPersona,
  type ProfilesState,
  type PublicProfile,
} from "../api";
import { IconPlus, IconShield, IconUsers } from "./Icons";

interface TeamProfilesPanelProps {
  profilesState: ProfilesState;
  onStateChange: (next: ProfilesState) => void;
  onProfileSwitched: (profile: PublicProfile) => void;
  onClose: () => void;
  onNotify: (title: string, msg: string, kind: "success" | "warning" | "info") => void;
}

const ASSIGNABLE_MODULES: Array<{ id: AlfModuleId; label: string; desc: string }> = [
  { id: "reporting", label: "Client & Communication", desc: "Hub clients, reporting & Planning Social" },
  { id: "crm", label: "Pilotage Prospection", desc: "Pipeline prospects, dossiers & radar" },
  { id: "press", label: "Relations Presse", desc: "Campagnes RP, CSV, Bilan RP & Emailing" },
  { id: "colab", label: "Offload GPU Colab", desc: "Notebooks & GPU distant Colab" },
];

const SENSITIVE_TOOLS_OPT: Array<{ id: string; label: string }> = [
  { id: "envoyer_email", label: "Envoi email SMTP direct (hors brouillons Thunderbird)" },
  { id: "ecrire_fichier", label: "Écriture directe de fichiers sur le disque" },
];

export default function TeamProfilesPanel({
  profilesState,
  onStateChange,
  onProfileSwitched,
  onClose,
  onNotify,
}: TeamProfilesPanelProps) {
  const active = profilesState.active_profile;
  const isAdmin = active?.role === "admin";
  const [tab, setTab] = useState<"switch" | "me" | "team" | "brand">("switch");

  // Onboarding dirigeant (si non initialisé)
  const [ownerForm, setOwnerForm] = useState({
    display_name: "",
    organization: "",
    job_title: "Dirigeant",
    pin: "",
    pinConfirm: "",
  });
  const [busy, setBusy] = useState(false);

  // Switch de profil (saisie PIN)
  const [switchTargetId, setSwitchTargetId] = useState<string | null>(null);
  const [switchPin, setSwitchPin] = useState("");

  // Mon profil & style IA
  const [meName, setMeName] = useState(active?.display_name || "");
  const [meJob, setMeJob] = useState(active?.job_title || "");
  const [meCurrentPin, setMeCurrentPin] = useState("");
  const [meNewPin, setMeNewPin] = useState("");
  const [mePersona, setMePersona] = useState<ProfileAiPersona>(
    active?.ai_persona || {
      writing_style: "direct et professionnel",
      formality: "adaptatif",
      detail_level: "equilibre",
      custom_instructions: "",
      signature: "",
    }
  );

  // Admin PIN de confirmation (saisi pour créer/éditer collaborateurs ou charte)
  const [adminPin, setAdminPin] = useState("");

  // Création collaborateur
  const [showNewMember, setShowNewMember] = useState(false);
  const [memberForm, setMemberForm] = useState({
    display_name: "",
    job_title: "",
    role: "member" as "manager" | "member",
    pin: "",
    allowed_modules: ["reporting", "press"] as string[],
    granted_sensitive_tools: [] as string[],
  });

  // Édition rapide permissions d'un membre existant
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editPatch, setEditPatch] = useState<{
    role: "manager" | "member";
    active: boolean;
    allowed_modules: string[];
    granted_sensitive_tools: string[];
    pin: string;
  } | null>(null);

  // Charte entreprise
  const [brandDraft, setBrandDraft] = useState<OrganizationBrand>(profilesState.organization_brand);
  const [valuesText, setValuesText] = useState((profilesState.organization_brand.values || []).join(", "));
  const [forbiddenText, setForbiddenText] = useState((profilesState.organization_brand.forbidden_words || []).join(", "));

  useEffect(() => {
    if (active) {
      setMeName(active.display_name);
      setMeJob(active.job_title);
      setMePersona(active.ai_persona);
    }
    setBrandDraft(profilesState.organization_brand);
    setValuesText((profilesState.organization_brand.values || []).join(", "));
    setForbiddenText((profilesState.organization_brand.forbidden_words || []).join(", "));
  }, [active?.id, profilesState.organization_brand.updated_at]);

  async function handleInitOwner(e: React.FormEvent) {
    e.preventDefault();
    if (ownerForm.pin.length < 4) {
      onNotify("PIN trop court", "Le code PIN doit contenir au moins 4 caractères.", "warning");
      return;
    }
    if (ownerForm.pin !== ownerForm.pinConfirm) {
      onNotify("PIN différent", "La confirmation du code PIN ne correspond pas.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await initOwnerProfileApi({
        display_name: ownerForm.display_name.trim(),
        organization: ownerForm.organization.trim(),
        job_title: ownerForm.job_title.trim() || "Dirigeant",
        pin: ownerForm.pin,
      });
      onStateChange(res.state);
      onProfileSwitched(res.profile);
      setAdminPin(ownerForm.pin);
      onNotify("Mode multi-comptes activé", `Compte Dirigeant "${res.profile.display_name}" créé et sécurisé par PIN.`, "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Initialisation impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchProfile(profile: PublicProfile) {
    if (profile.id === active?.id) return;
    if (profile.has_pin && switchTargetId !== profile.id) {
      setSwitchTargetId(profile.id);
      setSwitchPin("");
      return;
    }
    setBusy(true);
    try {
      const res = await switchProfileApi(profile.id, profile.has_pin ? switchPin : "");
      onStateChange(res.state);
      onProfileSwitched(res.profile);
      setSwitchTargetId(null);
      setSwitchPin("");
      setAdminPin("");
      onNotify("Compte activé", `Connecté en tant que ${res.profile.display_name} (${res.profile.role_label}).`, "success");
    } catch (err) {
      onNotify("Accès refusé", err instanceof Error ? err.message : "Code PIN incorrect.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMe(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setBusy(true);
    try {
      const res = await updateOwnPersonalizationApi({
        profileId: active.id,
        pin: meCurrentPin || undefined,
        patch: {
          display_name: meName.trim(),
          job_title: meJob.trim(),
          ...(meNewPin.trim() ? { new_pin: meNewPin.trim() } : {}),
          ai_persona: mePersona,
        },
      });
      onStateChange(res.state);
      setMeCurrentPin("");
      setMeNewPin("");
      onNotify("Profil sauvegardé", "Ton profil et ton style d'écriture IA ont été mis à jour.", "success");
    } catch (err) {
      onNotify("Erreur", err instanceof Error ? err.message : "Mise à jour impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !isAdmin) return;
    if (!adminPin.trim()) {
      onNotify("PIN Dirigeant requis", "Saisis ton code PIN Dirigeant pour créer un collaborateur.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await createSubProfileApi({
        actorProfileId: active.id,
        actorPin: adminPin,
        profile: {
          display_name: memberForm.display_name.trim(),
          job_title: memberForm.job_title.trim() || undefined,
          role: memberForm.role,
          pin: memberForm.pin.trim() || undefined,
          allowed_modules: memberForm.allowed_modules,
          granted_sensitive_tools: memberForm.granted_sensitive_tools,
        },
      });
      onStateChange(res.state);
      setShowNewMember(false);
      setMemberForm({
        display_name: "",
        job_title: "",
        role: "member",
        pin: "",
        allowed_modules: ["reporting", "press"],
        granted_sensitive_tools: [],
      });
      onNotify("Compte créé", `${res.profile.display_name} (${res.profile.role_label}) a été ajouté à l'équipe.`, "success");
    } catch (err) {
      onNotify("Refusé", err instanceof Error ? err.message : "Création impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMemberPermissions(targetId: string) {
    if (!active || !isAdmin || !editPatch) return;
    if (!adminPin.trim()) {
      onNotify("PIN Dirigeant requis", "Saisis ton code PIN Dirigeant en haut de l'onglet Équipe.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await updateSubProfilePermissionsApi(targetId, {
        actorProfileId: active.id,
        actorPin: adminPin,
        patch: {
          role: editPatch.role,
          active: editPatch.active,
          allowed_modules: editPatch.allowed_modules,
          granted_sensitive_tools: editPatch.granted_sensitive_tools,
          ...(editPatch.pin.trim() ? { pin: editPatch.pin.trim() } : {}),
        },
      });
      onStateChange(res.state);
      setEditingMemberId(null);
      setEditPatch(null);
      onNotify("Permissions mises à jour", `Droits de ${res.profile.display_name} sauvegardés.`, "success");
    } catch (err) {
      onNotify("Refusé", err instanceof Error ? err.message : "Mise à jour impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMember(target: PublicProfile) {
    if (!active || !isAdmin) return;
    if (!adminPin.trim()) {
      onNotify("PIN Dirigeant requis", "Saisis ton code PIN Dirigeant pour supprimer un compte.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await deleteSubProfileApi(target.id, active.id, adminPin);
      onStateChange(res.state);
      onNotify("Compte supprimé", `${target.display_name} a été retiré de l'équipe.`, "info");
    } catch (err) {
      onNotify("Refusé", err instanceof Error ? err.message : "Suppression impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBrand(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !isAdmin) return;
    if (!adminPin.trim()) {
      onNotify("PIN Dirigeant requis", "Saisis ton code PIN Dirigeant pour modifier la charte.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await updateOrganizationBrandApi({
        actorProfileId: active.id,
        actorPin: adminPin,
        brand: {
          name: brandDraft.name,
          tagline: brandDraft.tagline,
          mission: brandDraft.mission,
          editorial_guidelines: brandDraft.editorial_guidelines,
          values: valuesText.split(",").map((s) => s.trim()).filter(Boolean),
          forbidden_words: forbiddenText.split(",").map((s) => s.trim()).filter(Boolean),
        },
      });
      onStateChange(res.state);
      onNotify("Charte enregistrée", "L'identité entreprise est injectée dans toutes les réponses d'Alf.", "success");
    } catch (err) {
      onNotify("Refusé", err instanceof Error ? err.message : "Enregistrement impossible.", "warning");
    } finally {
      setBusy(false);
    }
  }

  function toggleInList(list: string[], val: string): string[] {
    return list.includes(val) ? list.filter((x) => x !== val) : [...list, val];
  }

  return (
    <div className="h-full w-full flex flex-col bg-alf-bg overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col bg-alf-panel overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-alf-border bg-alf-panel">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 text-base font-bold font-heading text-alf-text">
                <IconUsers size={17} className="text-alf-accent" />
                Comptes, Équipe & Permissions (RBAC)
              </span>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-alf-accent/15 text-alf-accent border border-alf-accent/30 font-semibold">
                v2.3 · 100 % Hors-ligne
              </span>
            </div>
            <p className="text-xs text-alf-muted mt-0.5">
              Hiérarchie Dirigeant / Responsable / Collaborateur · Verrouillage PIN local (scrypt) · Mémoire IA isolée par utilisateur.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2.5 py-1.5 rounded border border-alf-border text-alf-muted hover:text-alf-text hover:border-alf-accent transition-colors"
          >
            ← Chat
          </button>
        </div>

        {/* Cas 1 : Mode mono-utilisateur -> Onboarding Dirigeant */}
        {!profilesState.initialized ? (
          <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
            <form
              onSubmit={handleInitOwner}
              className="w-full max-w-lg p-6 rounded-2xl border border-alf-border bg-alf-bg/70 space-y-4 text-xs shadow-lg"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-alf-accent/15 border border-alf-accent/40 flex items-center justify-center text-alf-accent">
                  <IconShield size={18} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-alf-text">Activer les comptes multi-utilisateurs</h2>
                  <p className="text-[11px] text-alf-muted">
                    Crée d'abord ton compte <strong>Dirigeant / Administrateur</strong> protégé par un code PIN local.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <label className="space-y-1 text-alf-muted">
                  Ton nom complet *
                  <input
                    required
                    value={ownerForm.display_name}
                    onChange={(e) => setOwnerForm({ ...ownerForm, display_name: e.target.value })}
                    placeholder="Ex. Erwan Meunier"
                    className="w-full px-3 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
                <label className="space-y-1 text-alf-muted">
                  Entreprise / Agence
                  <input
                    value={ownerForm.organization}
                    onChange={(e) => setOwnerForm({ ...ownerForm, organization: e.target.value })}
                    placeholder="Ex. The French Miller"
                    className="w-full px-3 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-alf-muted">
                Poste / Fonction
                <input
                  value={ownerForm.job_title}
                  onChange={(e) => setOwnerForm({ ...ownerForm, job_title: e.target.value })}
                  placeholder="Dirigeant / Fondateur"
                  className="w-full px-3 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-alf-muted">
                  Code PIN Dirigeant (4+ car.) *
                  <input
                    required
                    type="password"
                    minLength={4}
                    value={ownerForm.pin}
                    onChange={(e) => setOwnerForm({ ...ownerForm, pin: e.target.value })}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
                <label className="space-y-1 text-alf-muted">
                  Confirmer le PIN *
                  <input
                    required
                    type="password"
                    minLength={4}
                    value={ownerForm.pinConfirm}
                    onChange={(e) => setOwnerForm({ ...ownerForm, pinConfirm: e.target.value })}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded bg-alf-panel border border-alf-border text-alf-text"
                  />
                </label>
              </div>

              <div className="p-3 rounded-lg border border-alf-border bg-alf-surface/50 text-[11px] text-alf-muted space-y-1">
                <div>• Ta mémoire existante (<code className="font-mono">MEMOIRE_ALF.md</code>) reste rattachée à ton compte Dirigeant.</div>
                <div>• Tes collaborateurs auront chacun leur mémoire isolée et uniquement accès aux modules que tu coches.</div>
                <div>• Le code PIN est haché localement en <code className="font-mono">scrypt</code> (jamais stocké en clair).</div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-alf-cta text-white font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Initialisation..." : "Créer mon compte Dirigeant & activer le RBAC"}
              </button>
            </form>
          </div>
        ) : (
          /* Cas 2 : Multi-comptes actif */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Barre d'onglets */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-alf-border bg-alf-panel/60">
              <div className="flex items-center gap-2.5 text-xs">
                <div className="w-8 h-8 rounded-full bg-alf-accent/20 border border-alf-accent/40 flex items-center justify-center font-bold text-alf-accent">
                  {active?.initials || "A"}
                </div>
                <div>
                  <div className="font-bold text-alf-text">{active?.display_name}</div>
                  <div className="text-[11px] text-alf-muted">
                    {active?.role_label} {active?.job_title ? `· ${active.job_title}` : ""}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 bg-alf-bg p-1 rounded-lg border border-alf-border">
                {(
                  [
                    { id: "switch", label: `Changer de compte (${profilesState.profiles.length})` },
                    { id: "me", label: "Mon Profil & Style IA" },
                    ...(isAdmin
                      ? [
                          { id: "team", label: "Équipe & Permissions" },
                          { id: "brand", label: "Charte Entreprise" },
                        ]
                      : []),
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as typeof tab)}
                    className={`text-xs px-3 py-1 rounded-md font-medium transition-colors ${
                      tab === t.id ? "bg-alf-accent text-white" : "text-alf-muted hover:text-alf-text"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* ONGLET 1 : CHANGER DE COMPTE */}
              {tab === "switch" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {profilesState.profiles.map((p) => {
                    const isCurrent = p.id === active?.id;
                    const needsPinPrompt = switchTargetId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`p-4 rounded-xl border space-y-3 transition-colors ${
                          isCurrent
                            ? "border-alf-accent bg-alf-accent/10"
                            : p.active
                              ? "border-alf-border bg-alf-bg/60"
                              : "border-alf-border/50 bg-alf-bg/30 opacity-60"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-full bg-alf-surface border border-alf-border flex items-center justify-center font-bold text-alf-text">
                              {p.initials}
                            </div>
                            <div>
                              <div className="font-bold text-alf-text">{p.display_name}</div>
                              <div className="text-[11px] text-alf-muted">{p.job_title || p.role_label}</div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              p.role === "admin"
                                ? "bg-alf-cta/20 text-alf-cta"
                                : p.role === "manager"
                                  ? "bg-alf-accent/20 text-alf-accent"
                                  : "bg-alf-surface text-alf-muted"
                            }`}
                          >
                            {p.role === "admin" ? "Dirigeant" : p.role === "manager" ? "Manager" : "Employé"}
                          </span>
                        </div>

                        <div className="text-[11px] text-alf-muted">
                          {p.role === "admin"
                            ? "Accès complet (facturation, clés API, équipe, tous modules)"
                            : `Modules : ${p.permissions.allowed_modules.join(", ") || "Chat uniquement"}`}
                        </div>

                        {needsPinPrompt ? (
                          <div className="flex gap-1.5">
                            <input
                              type="password"
                              autoFocus
                              value={switchPin}
                              onChange={(e) => setSwitchPin(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void handleSwitchProfile(p);
                              }}
                              placeholder="Code PIN..."
                              className="flex-1 px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSwitchProfile(p)}
                              className="px-3 py-1.5 rounded bg-alf-cta text-white font-semibold"
                            >
                              OK
                            </button>
                            <button
                              type="button"
                              onClick={() => setSwitchTargetId(null)}
                              className="px-2 py-1.5 rounded border border-alf-border text-alf-muted"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isCurrent || !p.active || busy}
                            onClick={() => handleSwitchProfile(p)}
                            className={`w-full py-1.5 rounded font-medium transition-colors ${
                              isCurrent
                                ? "bg-alf-success/15 text-alf-success border border-alf-success/30 cursor-default"
                                : "bg-alf-surface border border-alf-border text-alf-text hover:border-alf-accent disabled:opacity-50"
                            }`}
                          >
                            {isCurrent
                              ? "Compte actif"
                              : !p.active
                                ? "Compte désactivé"
                                : p.has_pin
                                  ? "Se connecter (PIN requis)"
                                  : "Basculer sur ce compte"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ONGLET 2 : MON PROFIL & STYLE IA */}
              {tab === "me" && active && (
                <form onSubmit={handleSaveMe} className="max-w-2xl space-y-4">
                  <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                    <h3 className="font-bold text-alf-text uppercase tracking-wider text-[11px]">Identité & Style d'écriture IA</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-alf-muted">
                        Nom d'affichage
                        <input value={meName} onChange={(e) => setMeName(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </label>
                      <label className="space-y-1 text-alf-muted">
                        Poste / Fonction
                        <input value={meJob} onChange={(e) => setMeJob(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <label className="space-y-1 text-alf-muted">
                        Style d'écriture
                        <input value={mePersona.writing_style} onChange={(e) => setMePersona({ ...mePersona, writing_style: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </label>
                      <label className="space-y-1 text-alf-muted">
                        Registre
                        <select value={mePersona.formality} onChange={(e) => setMePersona({ ...mePersona, formality: e.target.value as ProfileAiPersona["formality"] })} className="w-full px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          <option value="adaptatif">Adaptatif</option>
                          <option value="tutoiement">Tutoiement</option>
                          <option value="vouvoiement">Vouvoiement</option>
                        </select>
                      </label>
                      <label className="space-y-1 text-alf-muted">
                        Niveau de détail
                        <select value={mePersona.detail_level} onChange={(e) => setMePersona({ ...mePersona, detail_level: e.target.value as ProfileAiPersona["detail_level"] })} className="w-full px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          <option value="concis">Concis</option>
                          <option value="equilibre">Équilibré</option>
                          <option value="detaille">Détaillé</option>
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1 text-alf-muted">
                      Signature par défaut
                      <input value={mePersona.signature} onChange={(e) => setMePersona({ ...mePersona, signature: e.target.value })} placeholder="Ex. Erwan Meunier — The French Miller" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                    <label className="block space-y-1 text-alf-muted">
                      Consignes IA personnelles
                      <textarea rows={3} value={mePersona.custom_instructions} onChange={(e) => setMePersona({ ...mePersona, custom_instructions: e.target.value })} placeholder="Ex. Toujours proposer des angles factuels, jamais de superlatifs..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                  </div>

                  <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-2.5">
                    <h3 className="font-bold text-alf-text uppercase tracking-wider text-[11px]">Modifier mon code PIN (optionnel)</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input type="password" value={meCurrentPin} onChange={(e) => setMeCurrentPin(e.target.value)} placeholder="PIN actuel" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      <input type="password" value={meNewPin} onChange={(e) => setMeNewPin(e.target.value)} placeholder="Nouveau PIN (4+ car.)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </div>
                  </div>

                  <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-alf-cta text-white font-semibold hover:opacity-90">
                    Enregistrer mon profil
                  </button>
                </form>
              )}

              {/* ONGLET 3 : GESTION ÉQUIPE & PERMISSIONS (ADMIN UNIQUEMENT) */}
              {tab === "team" && isAdmin && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-alf-accent/40 bg-alf-accent/10">
                    <div className="flex flex-wrap items-center gap-2">
                      <IconShield size={15} className="text-alf-accent" />
                      <span className="font-semibold text-alf-text">Validation Dirigeant :</span>
                      <input
                        type="password"
                        value={adminPin}
                        onChange={(e) => setAdminPin(e.target.value)}
                        placeholder="Saisis ton PIN Dirigeant"
                        className="px-2.5 py-1 rounded bg-alf-panel border border-alf-border text-alf-text w-48"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewMember((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-alf-cta text-white font-semibold hover:opacity-90"
                    >
                      <IconPlus size={13} />Ajouter un collaborateur
                    </button>
                  </div>

                  {showNewMember && (
                    <form onSubmit={handleCreateMember} className="p-4 rounded-xl border border-alf-border bg-alf-bg/70 space-y-3">
                      <div className="font-bold text-alf-text">Nouveau compte collaborateur</div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <input required value={memberForm.display_name} onChange={(e) => setMemberForm({ ...memberForm, display_name: e.target.value })} placeholder="Nom complet *" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <input value={memberForm.job_title} onChange={(e) => setMemberForm({ ...memberForm, job_title: e.target.value })} placeholder="Poste (ex. Chargé RP)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                        <select value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value as "manager" | "member" })} className="px-2 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text">
                          <option value="member">Collaborateur / Employé</option>
                          <option value="manager">Responsable / Manager</option>
                        </select>
                        <input type="password" value={memberForm.pin} onChange={(e) => setMemberForm({ ...memberForm, pin: e.target.value })} placeholder="Code PIN (optionnel, 4+ car.)" className="px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-alf-muted">Modules autorisés :</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                          {ASSIGNABLE_MODULES.map((m) => (
                            <label key={m.id} className="flex items-start gap-2 p-2 rounded border border-alf-border bg-alf-panel/60 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={memberForm.allowed_modules.includes(m.id)}
                                onChange={() => setMemberForm({ ...memberForm, allowed_modules: toggleInList(memberForm.allowed_modules, m.id) })}
                                className="mt-0.5"
                              />
                              <div>
                                <div className="font-semibold text-alf-text">{m.label}</div>
                                <div className="text-[10px] text-alf-muted">{m.desc}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-alf-muted">Dérogations sensibles (bloquées par défaut) :</div>
                        <div className="flex flex-wrap gap-3">
                          {SENSITIVE_TOOLS_OPT.map((t) => (
                            <label key={t.id} className="inline-flex items-center gap-1.5 text-alf-muted cursor-pointer">
                              <input
                                type="checkbox"
                                checked={memberForm.granted_sensitive_tools.includes(t.id)}
                                onChange={() => setMemberForm({ ...memberForm, granted_sensitive_tools: toggleInList(memberForm.granted_sensitive_tools, t.id) })}
                              />
                              <span>{t.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button type="submit" disabled={busy} className="px-3.5 py-1.5 rounded bg-alf-cta text-white font-semibold">
                          Créer ce compte
                        </button>
                        <button type="button" onClick={() => setShowNewMember(false)} className="px-3 py-1.5 rounded border border-alf-border text-alf-muted">
                          Annuler
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2">
                    {profilesState.profiles.map((p) => {
                      const isEditing = editingMemberId === p.id && editPatch;
                      return (
                        <div key={p.id} className="p-3.5 rounded-xl border border-alf-border bg-alf-bg/60 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-alf-surface border border-alf-border flex items-center justify-center font-bold text-alf-text">
                                {p.initials}
                              </div>
                              <div>
                                <div className="font-semibold text-alf-text">
                                  {p.display_name}{" "}
                                  <span className="text-[10px] font-normal text-alf-muted">({p.role_label})</span>
                                </div>
                                <div className="text-[11px] text-alf-muted">
                                  Mémoire : <code className="font-mono">{p.memory_file}</code> · {p.has_pin ? "PIN actif" : "Sans PIN"} · {p.active ? "Actif" : "Désactivé"}
                                </div>
                              </div>
                            </div>
                            {p.role !== "admin" && (
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMemberId(p.id);
                                    setEditPatch({
                                      role: p.role === "manager" ? "manager" : "member",
                                      active: p.active,
                                      allowed_modules: [...p.permissions.allowed_modules],
                                      granted_sensitive_tools: [...p.permissions.granted_sensitive_tools],
                                      pin: "",
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded border border-alf-border bg-alf-surface text-alf-text hover:border-alf-accent"
                                >
                                  Permissions
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMember(p)}
                                  className="px-2.5 py-1 rounded border border-alf-danger/40 text-alf-danger hover:bg-alf-danger/10"
                                >
                                  Supprimer
                                </button>
                              </div>
                            )}
                          </div>

                          {isEditing && (
                            <div className="pt-2.5 border-t border-alf-border space-y-2.5">
                              <div className="flex flex-wrap items-center gap-3">
                                <select value={editPatch.role} onChange={(e) => setEditPatch({ ...editPatch, role: e.target.value as "manager" | "member" })} className="px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text">
                                  <option value="member">Collaborateur / Employé</option>
                                  <option value="manager">Responsable / Manager</option>
                                </select>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer text-alf-muted">
                                  <input type="checkbox" checked={editPatch.active} onChange={(e) => setEditPatch({ ...editPatch, active: e.target.checked })} />
                                  <span>Compte actif</span>
                                </label>
                                <input type="password" value={editPatch.pin} onChange={(e) => setEditPatch({ ...editPatch, pin: e.target.value })} placeholder="Nouveau PIN (optionnel)" className="px-2 py-1 rounded bg-alf-panel border border-alf-border text-alf-text" />
                              </div>

                              <div className="flex flex-wrap gap-3">
                                {ASSIGNABLE_MODULES.map((m) => (
                                  <label key={m.id} className="inline-flex items-center gap-1.5 cursor-pointer text-alf-text">
                                    <input
                                      type="checkbox"
                                      checked={editPatch.allowed_modules.includes(m.id)}
                                      onChange={() => setEditPatch({ ...editPatch, allowed_modules: toggleInList(editPatch.allowed_modules, m.id) })}
                                    />
                                    <span>{m.label}</span>
                                  </label>
                                ))}
                              </div>

                              <div className="flex flex-wrap gap-3">
                                {SENSITIVE_TOOLS_OPT.map((t) => (
                                  <label key={t.id} className="inline-flex items-center gap-1.5 cursor-pointer text-alf-muted">
                                    <input
                                      type="checkbox"
                                      checked={editPatch.granted_sensitive_tools.includes(t.id)}
                                      onChange={() => setEditPatch({ ...editPatch, granted_sensitive_tools: toggleInList(editPatch.granted_sensitive_tools, t.id) })}
                                    />
                                    <span>{t.label}</span>
                                  </label>
                                ))}
                              </div>

                              <div className="flex gap-2">
                                <button type="button" disabled={busy} onClick={() => handleSaveMemberPermissions(p.id)} className="px-3 py-1 rounded bg-alf-cta text-white font-semibold">
                                  Appliquer
                                </button>
                                <button type="button" onClick={() => { setEditingMemberId(null); setEditPatch(null); }} className="px-3 py-1 rounded border border-alf-border text-alf-muted">
                                  Annuler
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ONGLET 4 : CHARTE ENTREPRISE (ADMIN UNIQUEMENT) */}
              {tab === "brand" && isAdmin && (
                <form onSubmit={handleSaveBrand} className="max-w-2xl space-y-3">
                  <div className="flex items-center gap-2 p-3 rounded-xl border border-alf-accent/40 bg-alf-accent/10">
                    <IconShield size={15} className="text-alf-accent" />
                    <span className="font-semibold text-alf-text">PIN Dirigeant :</span>
                    <input
                      type="password"
                      value={adminPin}
                      onChange={(e) => setAdminPin(e.target.value)}
                      placeholder="Requis pour modifier la charte"
                      className="px-2.5 py-1 rounded bg-alf-panel border border-alf-border text-alf-text w-52"
                    />
                  </div>

                  <div className="p-4 rounded-xl border border-alf-border bg-alf-bg/60 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-alf-muted">
                        Nom de l'entreprise / agence
                        <input value={brandDraft.name} onChange={(e) => setBrandDraft({ ...brandDraft, name: e.target.value })} placeholder="The French Miller" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </label>
                      <label className="space-y-1 text-alf-muted">
                        Slogan / Signature de marque
                        <input value={brandDraft.tagline} onChange={(e) => setBrandDraft({ ...brandDraft, tagline: e.target.value })} placeholder="À Chacun sa Lumière !" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                      </label>
                    </div>
                    <label className="block space-y-1 text-alf-muted">
                      Mission
                      <textarea rows={2} value={brandDraft.mission} onChange={(e) => setBrandDraft({ ...brandDraft, mission: e.target.value })} className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                    <label className="block space-y-1 text-alf-muted">
                      Valeurs (séparées par des virgules)
                      <input value={valuesText} onChange={(e) => setValuesText(e.target.value)} placeholder="Authenticité, Exigence, Indépendance" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                    <label className="block space-y-1 text-alf-muted">
                      Consignes éditoriales globales
                      <textarea rows={2} value={brandDraft.editorial_guidelines} onChange={(e) => setBrandDraft({ ...brandDraft, editorial_guidelines: e.target.value })} placeholder="Ton factuel, 5W, zéro pièce jointe lourde..." className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                    <label className="block space-y-1 text-alf-muted">
                      Mots interdits (séparés par des virgules)
                      <input value={forbiddenText} onChange={(e) => setForbiddenText(e.target.value)} placeholder="révolutionnaire, disruptif, incroyable, incontournable" className="w-full px-2.5 py-1.5 rounded bg-alf-panel border border-alf-border text-alf-text" />
                    </label>
                    <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-alf-cta text-white font-semibold hover:opacity-90">
                      Enregistrer la charte entreprise
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
