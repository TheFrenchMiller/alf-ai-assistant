import { randomUUID } from "crypto";
import { TFM_GOLD_LOGO_DATA_URL } from "./assets/logo-gold.js";
import type { PressCampaign, PressCampaignType, PressContact } from "./press-relations.js";

// ============================================================================
// 1. RÉTROPLANNING STRATÉGIQUE GANTT (100 % ÉDITABLE + EXPORT HTML/PDF PAYSAGE)
// ============================================================================

export interface RetroplanningPhase {
  id: string;
  title: string;
  color: string; // Hex accent de la phase (ex. #0ea5e9, #6366f1, #e11d48, #d97706, #10b981)
  actions: string[];
  startCol: number; // Index 0-based dans columns
  endCol: number; // Index 0-based inclusif dans columns
  milestoneLabel: string;
  milestoneCol: number; // Index 0-based où afficher le losange ◆
  done?: boolean;
}

export interface RetroplanningLegendItem {
  id: string;
  label: string;
  color: string;
}

export interface RetroplanningBoard {
  title: string;
  subtitle: string;
  agencyName: string;
  agencySub: string;
  agencyLogoUrl: string;
  clientLogoUrl: string;
  formatLabel: string;
  durationLabel: string;
  clientLabel: string;
  ownerLabel: string;
  columns: string[];
  phases: RetroplanningPhase[];
  legend: RetroplanningLegendItem[];
  footerNote: string;
}

export const RETRO_COLOR_PALETTE = [
  { id: "petrol", label: "Bleu Pétrole", hex: "#0284c7" },
  { id: "indigo", label: "Violet Indigo", hex: "#6366f1" },
  { id: "rose", label: "Corail / Rose", hex: "#e11d48" },
  { id: "amber", label: "Ambre / Or", hex: "#d97706" },
  { id: "cyan", label: "Cyan Électrique", hex: "#06b6d4" },
  { id: "emerald", label: "Émeraude", hex: "#10b981" },
  { id: "orange", label: "Orange Agence", hex: "#ea580c" },
] as const;

export function buildDefaultRetroplanningBoard(
  type: PressCampaignType,
  clientName = "",
  projectName = "",
  pressContactName = "Attaché de presse — Erwan Meunier"
): RetroplanningBoard {
  const clientDisplay = [clientName, projectName].filter(Boolean).join(" — ") || "[Nom de l'Artiste / Projet]";

  const defaultLegend: RetroplanningLegendItem[] = [
    { id: "leg-rp", label: "Relations Presse (Print & Web)", color: "#0284c7" },
    { id: "leg-radio", label: "Radios & TV", color: "#6366f1" },
    { id: "leg-digital", label: "Digital & Playlists", color: "#ea580c" },
    { id: "leg-live", label: "Événementiel & Live", color: "#e11d48" },
    { id: "leg-jalon", label: "Jalons clés", color: "#d97706" },
  ];

  if (type === "festival") {
    return {
      title: "RÉTROPLANNING STRATÉGIQUE : CAMPAGNE FESTIVAL",
      subtitle: "Calendrier des actions médias, partenariats & relations presse (M-5 à J+15)",
      agencyName: "THE FRENCH MILLER",
      agencySub: "Agence Digitale Rock & Pro",
      agencyLogoUrl: "",
      clientLogoUrl: "",
      formatLabel: "Festival & Scènes Live",
      durationLabel: "6 mois d'accompagnement",
      clientLabel: clientDisplay,
      ownerLabel: pressContactName,
      columns: ["M-5 à M-4", "M-3", "M-2", "M-1", "JOUR J (FESTIVAL)", "J+15 (BILAN)"],
      phases: [
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 1 : ANNONCE LINE-UP & DOSSIER PRESSE (M-5 à M-4)",
          color: "#0284c7",
          actions: [
            "Rédaction communiqué line-up & dossier presse",
            "Pack visuels HD JPEG Print & Web (affiche + éditions préc.)",
            "Ciblage presse nationale, spécialisée & partenaires médias",
          ],
          startCol: 0,
          endCol: 0,
          milestoneLabel: "Annonce Programmation",
          milestoneCol: 0,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 2 : RADIOS, WEBZINES & CRÉATEURS (M-3)",
          color: "#6366f1",
          actions: [
            "Activation Réseau Ferarock & Radios Campus",
            "Jeux concours places & pitch podcasts / YouTube / Twitch",
            "Relais SMAC, bars partenaires & disquaires",
          ],
          startCol: 1,
          endCol: 1,
          milestoneLabel: "Partenariats Médias",
          milestoneCol: 1,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 3 : HYPERLOCAL, PQR & TV RÉGIONALE (M-2)",
          color: "#e11d48",
          actions: [
            "Angle territoire (PQR, TV TNT régionale, agendas)",
            "Mise en avant des groupes locaux & engagements",
            "Relance 1 & ouverture demandes d'accréditations",
          ],
          startCol: 2,
          endCol: 2,
          milestoneLabel: "Ouverture Accréditations",
          milestoneCol: 2,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 4 : SPRINT ACCRÉDITATIONS & INTERVIEWS (M-1)",
          color: "#d97706",
          actions: [
            "Clôture & validation accréditations presse / photo",
            "Planning interviews artistes & direction artistique",
            "Envoi guide pratique salle de presse & accès",
          ],
          startCol: 3,
          endCol: 3,
          milestoneLabel: "Bouclage Accréditations",
          milestoneCol: 3,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 5 : ACCUEIL PRESSE & LIVE SOCIAL (JOUR J)",
          color: "#06b6d4",
          actions: [
            "Accueil journalistes & photographes sur site",
            "Coordination interviews backstage & captations",
            "Diffusion photos HD à chaud & stories partenaires",
          ],
          startCol: 4,
          endCol: 4,
          milestoneLabel: "OUVERTURE FESTIVAL",
          milestoneCol: 4,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 6 : LIVE REPORTS & BILAN PARTENAIRES (J+15)",
          color: "#10b981",
          actions: [
            "Collecte live reports, galeries & Tear Sheets print/web",
            "Remerciements rédactions & mise à jour EPK",
            "Remise Bilan RP Déclaration de Barcelone & GEO",
          ],
          startCol: 5,
          endCol: 5,
          milestoneLabel: "Remise Bilan RP",
          milestoneCol: 5,
        },
      ],
      legend: defaultLegend,
      footerNote: "THE FRENCH MILLER · Agence Digitale Rock & Pro · Document stratégique client",
    };
  }

  if (type === "tournee") {
    return {
      title: "RÉTROPLANNING STRATÉGIQUE : CAMPAGNE TOURNÉE / CONCERTS",
      subtitle: "Calendrier des actions médias, promo hyperlocale & relations presse (M-3 à J+15)",
      agencyName: "THE FRENCH MILLER",
      agencySub: "Agence Digitale Rock & Pro",
      agencyLogoUrl: "",
      clientLogoUrl: "",
      formatLabel: "Tournée & Dates Live",
      durationLabel: "4 mois d'accompagnement",
      clientLabel: clientDisplay,
      ownerLabel: pressContactName,
      columns: ["M-3 (ANNONCE)", "M-2 (VAGUES)", "M-1 (LOCAL)", "J-14 (RELANCES)", "JOUR J (LIVE)", "J+15 (SUIVI)"],
      phases: [
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 1 : ANNONCE TOURNÉE & KIT PRESSE (M-3)",
          color: "#0284c7",
          actions: [
            "Communiqué annonce tournée & visuels affiche HD",
            "Envoi presse spécialisée, webzines & billetteries",
            "Actualisation EPK live & photos de scène JPEG",
          ],
          startCol: 0,
          endCol: 0,
          milestoneLabel: "Annonce Tournée",
          milestoneCol: 0,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 2 : RADIOS, SMAC & CIBLAGE VILLES (M-2)",
          color: "#6366f1",
          actions: [
            "Ciblage Ferarock, Radio Campus & radios locales par ville",
            "Coordination communication salles & premières parties",
            "Jeux concours places & pitch podcasts locaux",
          ],
          startCol: 1,
          endCol: 1,
          milestoneLabel: "Vague Radios Locales",
          milestoneCol: 1,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 3 : PRESSE LOCALE & AGENDAS (M-1)",
          color: "#e11d48",
          actions: [
            "Envois hyperlocaux PQR, hebdos & agendas culturels",
            "Propositions d'interviews téléphone/visio avant passage",
            "Ouverture liste accréditations photo & presse",
          ],
          startCol: 2,
          endCol: 2,
          milestoneLabel: "Avant-papiers PQR",
          milestoneCol: 2,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 4 : RELANCES & ACCRÉDITATIONS (J-14)",
          color: "#d97706",
          actions: [
            "Relance ciblée agendas & créateurs locaux",
            "Confirmation accréditations & horaires interviews",
            "Teasing réseaux & extraits vidéo live",
          ],
          startCol: 3,
          endCol: 3,
          milestoneLabel: "Liste Accréditations",
          milestoneCol: 3,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 5 : CONCERTS & COUVERTURE LIVE (JOUR J)",
          color: "#06b6d4",
          actions: [
            "Accueil presse & photographes à la salle",
            "Interviews avant/après concert & captations",
            "Relais stories & mentions médias",
          ],
          startCol: 4,
          endCol: 4,
          milestoneLabel: "DATES CONCERTS",
          milestoneCol: 4,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 6 : LIVE REPORTS & BILAN RP (J+15)",
          color: "#10b981",
          actions: [
            "Collecte chroniques live, photos & Tear Sheets",
            "Mise à jour EPK avec citations sourcées",
            "Remise Bilan RP & Revue de presse client",
          ],
          startCol: 5,
          endCol: 5,
          milestoneLabel: "Remise Bilan RP",
          milestoneCol: 5,
        },
      ],
      legend: defaultLegend,
      footerNote: "THE FRENCH MILLER · Agence Digitale Rock & Pro · Document stratégique client",
    };
  }

  if (type === "corporate") {
    return {
      title: "RÉTROPLANNING STRATÉGIQUE : LANCEMENT & RELATIONS MÉDIAS",
      subtitle: "Calendrier des actions médias, presse pro & visibilité IA/GEO (M-2 à J+30)",
      agencyName: "THE FRENCH MILLER",
      agencySub: "Agence Digitale Rock & Pro",
      agencyLogoUrl: "",
      clientLogoUrl: "",
      formatLabel: "Lancement / Corporate",
      durationLabel: "3 mois d'accompagnement",
      clientLabel: clientDisplay,
      ownerLabel: pressContactName,
      columns: ["S-8 à S-6", "S-4", "S-2", "S-1", "JOUR J", "J+30 (BILAN)"],
      phases: [
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 1 : CADRAGE NARRATIF & DOSSIER PRESSE",
          color: "#0284c7",
          actions: [
            "Définition angle factuel (5W + chiffres clés)",
            "Rédaction communiqué 1 page & One Sheet",
            "Pack visuels HD JPEG dirigeants & produit",
          ],
          startCol: 0,
          endCol: 0,
          milestoneLabel: "Validation Dossier",
          milestoneCol: 0,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 2 : PRESSE PRO (TRADE) & EMBARGOS",
          color: "#6366f1",
          actions: [
            "Ciblage journalistes sectoriels & presse éco/locale",
            "Propositions d'exclusivités sous embargo",
            "Préparation éléments de langage porte-parole",
          ],
          startCol: 1,
          endCol: 1,
          milestoneLabel: "Pitchs Embargo",
          milestoneCol: 1,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 3 : DIFFUSION COMMUNIQUÉ & PITCHS",
          color: "#e11d48",
          actions: [
            "Envoi personnalisé (< 8 lignes, zéro pièce jointe)",
            "Calage entretiens & démonstrations",
            "Activation LinkedIn & relais partenaires",
          ],
          startCol: 2,
          endCol: 2,
          milestoneLabel: "Vague Diffusion CP",
          milestoneCol: 2,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 4 : RELANCES & INTERVIEWS",
          color: "#d97706",
          actions: [
            "Relance polie ciblée sur contacts prioritaires P1",
            "Accompagnement interviews presse & podcasts",
            "Préparation assets lancement Jour J",
          ],
          startCol: 3,
          endCol: 3,
          milestoneLabel: "Interviews Bouclées",
          milestoneCol: 3,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 5 : LANCEMENT OFFICIEL (JOUR J)",
          color: "#06b6d4",
          actions: [
            "Publication officielle Newsroom & réseaux",
            "Relais des premières parutions presse",
            "Veille & modération communauté",
          ],
          startCol: 4,
          endCol: 4,
          milestoneLabel: "LANCEMENT OFFICIEL",
          milestoneCol: 4,
        },
        {
          id: `ph-${randomUUID().slice(0, 6)}`,
          title: "PHASE 6 : BILAN RP, CONVERSION & GEO (J+30)",
          color: "#10b981",
          actions: [
            "Compilation Tear Sheets print & online",
            "Audit empreinte moteurs IA (GEO) & trafic référé",
            "Remise Bilan RP Déclaration de Barcelone",
          ],
          startCol: 5,
          endCol: 5,
          milestoneLabel: "Remise Bilan RP",
          milestoneCol: 5,
        },
      ],
      legend: defaultLegend,
      footerNote: "THE FRENCH MILLER · Agence Digitale Rock & Pro · Document stratégique client",
    };
  }

  // Défaut : Sortie d'Album / Musique (calqué sur le visuel de référence)
  return {
    title: "RÉTROPLANNING STRATÉGIQUE : CAMPAGNE SORTIE D'ALBUM",
    subtitle: "Calendrier des actions médias, promo & relations presse (M-6 à Jour J + Post-Sortie)",
    agencyName: "THE FRENCH MILLER",
    agencySub: "Agence Digitale Rock & Pro",
    agencyLogoUrl: "",
    clientLogoUrl: "",
    formatLabel: "Album LP & Digital",
    durationLabel: "6 mois d'accompagnement",
    clientLabel: clientDisplay,
    ownerLabel: pressContactName,
    columns: ["M-6 à M-4", "M-3", "M-2", "M-1", "JOUR J (SORTIE)", "J+30 (SUIVI)"],
    phases: [
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 1 : PRÉPARATION & STRATÉGIE (M-6 à M-4)",
        color: "#0284c7",
        actions: [
          "Direction artistique & branding",
          "Rédaction bio & dossier de presse",
          "Shooting photos presse HD (JPEG Print/Web)",
          "Ciblage médias & stratégie RP",
          "Planification clips & visuels · Envoi teaser exclusif",
        ],
        startCol: 0,
        endCol: 1,
        milestoneLabel: "Validation Kit Presse",
        milestoneCol: 0,
      },
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 2 : PREMIER SINGLE & ANNONCE (M-3)",
        color: "#6366f1",
        actions: [
          "Sortie Single #1 & Clip",
          "Annonce officielle de l'album",
          "Envoi presse & radios (exclusivité)",
          "Pitch playlists éditoriales · Interview introductive · Teasing réseaux",
        ],
        startCol: 1,
        endCol: 1,
        milestoneLabel: "Sortie Single 1",
        milestoneCol: 1,
      },
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 3 : DEUXIÈME SINGLE & PRÉCOMMANDE (M-2)",
        color: "#e11d48",
        actions: [
          "Sortie Single #2 · Ouverture précommandes (vinyle & digital)",
          "Relance radios & TV · Calage interviews majeures",
          "Envoi écoutes critiques sous embargo (DISCO) · Préparation Release Party",
        ],
        startCol: 2,
        endCol: 2,
        milestoneLabel: "Précommandes",
        milestoneCol: 2,
      },
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 4 : SPRINT FINAL & TROISIÈME SINGLE (M-1)",
        color: "#d97706",
        actions: [
          "Sortie Focus Track / Single #3",
          "Session d'écoute privée médias · Envoi EPK final aux journalistes",
          "Calendrier promo radio/TV bouclé · Campagne digitale",
        ],
        startCol: 3,
        endCol: 3,
        milestoneLabel: "Écoute Presse",
        milestoneCol: 3,
      },
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 5 : SEMAINE DE SORTIE & JOUR J (JOUR J)",
        color: "#06b6d4",
        actions: [
          "Sortie nationale de l'album",
          "Marathon promo (Radios, TV, Presse écrite, Web)",
          "Release party & Showcase · Playlisting Jour J · Partenariats médias clés",
        ],
        startCol: 4,
        endCol: 4,
        milestoneLabel: "SORTIE DE L'ALBUM",
        milestoneCol: 4,
      },
      {
        id: `ph-${randomUUID().slice(0, 6)}`,
        title: "PHASE 6 : POST-SORTIE & BILAN RP (J+30)",
        color: "#10b981",
        actions: [
          "Suivi des retombées & revues · Deuxième vague presse (critiques album)",
          "Promotion des dates de tournée",
          "Élaboration du bilan RP & Revue de presse finale (Barcelone & GEO)",
        ],
        startCol: 5,
        endCol: 5,
        milestoneLabel: "Remise Bilan RP & Press-Book",
        milestoneCol: 5,
      },
    ],
    legend: defaultLegend,
    footerNote: "THE FRENCH MILLER · Agence Digitale Rock & Pro · Document stratégique client",
  };
}

// ============================================================================
// 2. SUIVI OPÉRATIONNEL DE CAMPAGNE RP (CALQUÉ SUR SUIVI_RELATION_PRESSE.xlsx)
// ============================================================================

export const PRESS_PRIORITIES = ["P1 - Haute", "P2 - Moyenne", "P3 - Basse"] as const;
export type PressPriority = (typeof PRESS_PRIORITIES)[number];

export const PRESS_EMAILING_STATUSES = [
  "Non contacté",
  "1er Mail Envoyé",
  "Relance 1 Effectuée",
  "Relance 2 Effectuée",
  "En Discussion",
  "Retombée Confirmée",
  "Refus / Sans suite",
] as const;
export type PressEmailingStatus = (typeof PRESS_EMAILING_STATUSES)[number];

export const PRESS_COVERAGE_TYPES = [
  "En attente",
  "Chronique d'album",
  "Interview",
  "Passage Radio",
  "Live Report",
  "Partage Réseaux",
  "Aucune",
] as const;
export type PressCoverageType = (typeof PRESS_COVERAGE_TYPES)[number];

export interface PressContactTracking {
  priority: PressPriority;
  status: PressEmailingStatus;
  dateFirstSent: string; // YYYY-MM-DD
  dateFollowup1: string; // YYYY-MM-DD
  dateFollowup2: string; // YYYY-MM-DD
  coverageType: PressCoverageType;
  notes: string;
}

export function defaultContactTracking(): PressContactTracking {
  return {
    priority: "P2 - Moyenne",
    status: "Non contacté",
    dateFirstSent: "",
    dateFollowup1: "",
    dateFollowup2: "",
    coverageType: "En attente",
    notes: "",
  };
}

export function normalizeContactTracking(raw?: Partial<PressContactTracking>): PressContactTracking {
  const base = defaultContactTracking();
  if (!raw) return base;
  return {
    priority: (PRESS_PRIORITIES as readonly string[]).includes(String(raw.priority))
      ? (raw.priority as PressPriority)
      : base.priority,
    status: (PRESS_EMAILING_STATUSES as readonly string[]).includes(String(raw.status))
      ? (raw.status as PressEmailingStatus)
      : base.status,
    dateFirstSent: String(raw.dateFirstSent || "").trim(),
    dateFollowup1: String(raw.dateFollowup1 || "").trim(),
    dateFollowup2: String(raw.dateFollowup2 || "").trim(),
    coverageType: (PRESS_COVERAGE_TYPES as readonly string[]).includes(String(raw.coverageType))
      ? (raw.coverageType as PressCoverageType)
      : base.coverageType,
    notes: String(raw.notes || "").trim(),
  };
}

// ============================================================================
// 3. CONFIG EMAILING HTML RICHE (CALQUÉ SUR FEUILLE Config_Campagne)
// ============================================================================

export interface PressEmailConfig {
  useHtmlMode: boolean;
  typeCampagne: string; // Ex. RELATIONS PRESSE // SORTIE
  tag: string; // Ex. // NOUVEAU SINGLE & CLIP
  objetEmail: string;
  titrePrincipal: string;
  pitchCorps: string;
  imagePrincipaleUrl: string;
  bouton1Texte: string;
  bouton1Url: string;
  bouton2Texte: string;
  bouton2Url: string;
  encartTitre: string;
  encartLignes: string;
  galeriePhotosUrls: string;
}

export function buildDefaultEmailConfig(campaign: {
  type: PressCampaignType;
  clientName: string;
  projectName: string;
  targetDate: string;
  city: string;
  epkUrl: string;
  listeningUrl: string;
}): PressEmailConfig {
  const client = campaign.clientName || campaign.projectName || "ARTISTE";
  const proj = campaign.projectName || campaign.clientName || "PROJET";
  const typeLabel =
    campaign.type === "festival"
      ? "RELATIONS PRESSE // FESTIVAL"
      : campaign.type === "tournee"
        ? "RELATIONS PRESSE // TOURNÉE"
        : campaign.type === "corporate"
          ? "RELATIONS MÉDIAS // LANCEMENT"
          : "RELATIONS PRESSE // SORTIE";
  const tagLabel =
    campaign.type === "festival"
      ? "// PROGRAMMATION & ACCRÉDITATIONS"
      : campaign.type === "tournee"
        ? "// CONCERT & PASSAGE EN RÉGION"
        : campaign.type === "corporate"
          ? "// COMMUNIQUÉ & DOSSIER PRESSE"
          : "// NOUVEAU SINGLE & ALBUM";

  return {
    useHtmlMode: true,
    typeCampagne: typeLabel,
    tag: tagLabel,
    objetEmail: `[${campaign.type === "festival" ? "Festival" : campaign.type === "tournee" ? "Concert" : "Sortie"}] ${client} — ${proj} (${campaign.targetDate || "À venir"})`,
    titrePrincipal: `${client.toUpperCase()} — « ${proj} »`,
    pitchCorps: [
      "Bonjour {prenom},",
      "",
      `Je vous partage en avant-première l'actualité de ${client} (« ${proj} », prévu le {date}${campaign.city ? ` à {ville}` : ""}), pensée pour le lectorat de {media}.`,
      "Dites-moi si une chronique, un passage antenne, une interview ou une accréditation vous intéresserait.",
    ].join("\n"),
    imagePrincipaleUrl: "",
    bouton1Texte: "▶ Écouter en avant-première (DISCO / Privé)",
    bouton1Url: campaign.listeningUrl || "",
    bouton2Texte: "📁 Kit Presse & Photos HD (JPEG Print/Web)",
    bouton2Url: campaign.epkUrl || "",
    encartTitre: "Repères & Fiche technique",
    encartLignes: [
      `• Date clé : ${campaign.targetDate || "[Date]"}`,
      campaign.city ? `• Ville / Territoire : ${campaign.city}` : "• Territoire : [Ville / Région]",
      "• Pour les fans de : [Référence 1, Référence 2]",
      "• Contact presse : Erwan Meunier — The French Miller",
    ].join("\n"),
    galeriePhotosUrls: "",
  };
}

function escHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isSafeImageOrLinkUrl(url: string): boolean {
  const s = String(url || "").trim();
  return /^https?:\/\//i.test(s) || /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(s);
}

/**
 * Construit une version HTML responsive (compatible Thunderbird / Gmail / Outlook / Apple Mail)
 * + une version texte propre pour un email RP basé sur Config_Campagne.
 */
export function buildPressEmailHtml(
  cfg: PressEmailConfig,
  render: (s: string) => string,
  signature: string
): { subject: string; text: string; html: string } {
  const subject = render(cfg.objetEmail);
  const typeCampagne = render(cfg.typeCampagne);
  const tag = render(cfg.tag);
  const titre = render(cfg.titrePrincipal);
  const pitch = render(cfg.pitchCorps);
  const imgUrl = render(cfg.imagePrincipaleUrl).trim();
  const btn1Text = render(cfg.bouton1Texte).trim();
  const btn1Url = render(cfg.bouton1Url).trim();
  const btn2Text = render(cfg.bouton2Texte).trim();
  const btn2Url = render(cfg.bouton2Url).trim();
  const encartTitre = render(cfg.encartTitre).trim();
  const encartLignes = render(cfg.encartLignes)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const galleryUrls = render(cfg.galeriePhotosUrls)
    .split(/[\n,;]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 6);

  const textLines = [
    pitch,
    "",
    ...(btn1Url ? [`${btn1Text || "Écoute privée"} : ${btn1Url}`] : []),
    ...(btn2Url ? [`${btn2Text || "EPK & Photos HD"} : ${btn2Url}`] : []),
    ...(encartLignes.length > 0 ? ["", encartTitre ? `${encartTitre} :` : "Repères :", ...encartLignes] : []),
    ...(galleryUrls.length > 0 ? ["", "Photos HD (JPEG Print & Web) :", ...galleryUrls.map((u) => `• ${u}`)] : []),
    "",
    "Merci et belle journée,",
    signature,
    "https://www.thefrenchmiller.com/",
  ];

  const pitchHtml = escHtml(pitch).replace(/\r?\n/g, "<br/>");
  const buttonsHtml = [
    btn1Url && /^https?:\/\//i.test(btn1Url)
      ? `<a href="${escHtml(btn1Url)}" target="_blank" style="display:inline-block;background:#D4AF37;color:#111111;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:6px;margin:4px 8px 4px 0;">${escHtml(btn1Text || "Écouter en avant-première")}</a>`
      : "",
    btn2Url && /^https?:\/\//i.test(btn2Url)
      ? `<a href="${escHtml(btn2Url)}" target="_blank" style="display:inline-block;background:#181818;color:#F7F5F0;text-decoration:none;font-weight:600;font-size:13px;padding:11px 18px;border-radius:6px;border:1px solid #D4AF37;margin:4px 0;">${escHtml(btn2Text || "Kit Presse & Photos HD")}</a>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const heroImgHtml =
    imgUrl && /^https?:\/\//i.test(imgUrl)
      ? `<tr><td style="padding:0 28px 20px;"><img src="${escHtml(imgUrl)}" alt="${escHtml(titre)}" style="display:block;width:100%;max-height:340px;object-fit:cover;border-radius:8px;border:1px solid #2D2D2D;" /></td></tr>`
      : "";

  const encartHtml =
    encartLignes.length > 0
      ? `<tr><td style="padding:0 28px 20px;">
          <div style="background:#181818;border:1px solid #2D2D2D;border-left:3px solid #D4AF37;border-radius:8px;padding:14px 16px;">
            ${encartTitre ? `<div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#D4AF37;margin-bottom:8px;">${escHtml(encartTitre)}</div>` : ""}
            <div style="font-size:13px;color:#F7F5F0;line-height:1.6;">${encartLignes.map((l) => `<div>${escHtml(l)}</div>`).join("")}</div>
          </div>
        </td></tr>`
      : "";

  const galleryHtml =
    galleryUrls.length > 0
      ? `<tr><td style="padding:0 28px 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#D4AF37;margin-bottom:8px;">Visuels HD (téléchargement direct Print & Web — JPEG)</div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="4"><tr>
            ${galleryUrls
              .slice(0, 3)
              .map(
                (u) =>
                  `<td width="33%" style="vertical-align:top;"><a href="${escHtml(u)}" target="_blank"><img src="${escHtml(u)}" alt="Visuel presse" style="display:block;width:100%;height:110px;object-fit:cover;border-radius:6px;border:1px solid #2D2D2D;" /></a></td>`
              )
              .join("")}
          </tr></table>
        </td></tr>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8" /><title>${escHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#0b0b0b;font-family:'Inter','Segoe UI',Arial,sans-serif;color:#F7F5F0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#141414;border:1px solid #2D2D2D;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:18px 28px 16px;border-bottom:3px solid #D4AF37;background:#111111;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:middle;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#D4AF37;">${escHtml(typeCampagne || "RELATIONS PRESSE")}</div>
              ${tag ? `<div style="font-size:11px;color:#d6d3d1;margin-top:3px;font-family:monospace;">${escHtml(tag)}</div>` : ""}
            </td>
            <td style="text-align:right;vertical-align:middle;width:54px;">
              <img src="${TFM_GOLD_LOGO_DATA_URL}" alt="The French Miller" style="width:44px;height:44px;object-fit:contain;display:inline-block;" />
            </td>
          </tr>
        </table>
        <h1 style="margin:10px 0 0;font-size:21px;line-height:1.25;color:#FFFFFF;">${escHtml(titre || subject)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 28px 18px;font-size:14px;line-height:1.65;color:#F7F5F0;">
        ${pitchHtml}
      </td>
    </tr>
    ${heroImgHtml}
    ${buttonsHtml ? `<tr><td style="padding:0 28px 22px;">${buttonsHtml}</td></tr>` : ""}
    ${encartHtml}
    ${galleryHtml}
    <tr>
      <td style="padding:16px 28px;border-top:2px solid #D4AF37;background:#111111;font-size:12px;color:#d6d3d1;">
        <strong style="color:#FFFFFF;">${escHtml(signature)}</strong><br/>
        <a href="https://www.thefrenchmiller.com/" style="color:#D4AF37;text-decoration:none;">www.thefrenchmiller.com</a> · <em>« À Chacun sa Lumière ! »</em>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text: textLines.join("\n"), html };
}

// ============================================================================
// 4. EXPORT HTML / PDF PAYSAGE DU RÉTROPLANNING GANTT (FIDÈLE À LA MAQUETTE)
// ============================================================================

export function exportRetroplanningHtml(campaign: PressCampaign): string {
  const b = campaign.retroBoard || buildDefaultRetroplanningBoard(campaign.type, campaign.clientName, campaign.projectName, campaign.pressContactName);
  const cols = b.columns.length > 0 ? b.columns : ["M-6 à M-4", "M-3", "M-2", "M-1", "JOUR J", "J+30"];
  const colCount = cols.length;

  const resolvedAgencyLogo =
    b.agencyLogoUrl && isSafeImageOrLinkUrl(b.agencyLogoUrl)
      ? b.agencyLogoUrl
      : TFM_GOLD_LOGO_DATA_URL;
  const agencyLogoHtml = `<div style="display:flex;align-items:center;gap:12px;">
      <img src="${escHtml(resolvedAgencyLogo)}" alt="${escHtml(b.agencyName)}" style="height:48px;width:48px;object-fit:contain;" />
      <div class="agency-wordmark">
        <div class="agency-title">${escHtml(b.agencyName || "THE FRENCH MILLER")}</div>
        <div class="agency-sub">${escHtml(b.agencySub || "Agence Digitale Rock & Pro")}</div>
      </div>
    </div>`;

  const clientLogoHtml =
    b.clientLogoUrl && isSafeImageOrLinkUrl(b.clientLogoUrl)
      ? `<img src="${escHtml(b.clientLogoUrl)}" alt="Logo Client" class="logo-img" />`
      : `<div class="logo-placeholder">
          <div class="lp-title">[ EMPLACEMENT LOGO CLIENT / ARTISTE ]</div>
          <div class="lp-sub">Ajoutez le logo depuis l'éditeur Alf</div>
        </div>`;

  const phaseRowsHtml = b.phases
    .map((ph) => {
      const safeStart = Math.max(0, Math.min(colCount - 1, ph.startCol));
      const safeEnd = Math.max(safeStart, Math.min(colCount - 1, ph.endCol));
      const safeMilestone = Math.max(0, Math.min(colCount - 1, ph.milestoneCol));
      const leftPct = (safeStart / colCount) * 100;
      const widthPct = ((safeEnd - safeStart + 1) / colCount) * 100;
      const mileLeftPct = ((safeMilestone + 0.5) / colCount) * 100;

      return `<div class="phase-row" style="--ph-color:${escHtml(ph.color || "#0284c7")}">
        <div class="phase-info">
          <div class="phase-header">${escHtml(ph.title)}</div>
          <div class="phase-actions">${ph.actions.map((a) => escHtml(a)).join(" · ")}</div>
        </div>
        <div class="phase-timeline">
          <div class="grid-lines" style="grid-template-columns:repeat(${colCount},1fr)">
            ${cols.map(() => `<div class="grid-cell"></div>`).join("")}
          </div>
          <div class="gantt-bar" style="left:calc(${leftPct}% + 4px);width:calc(${widthPct}% - 8px);"></div>
          ${
            ph.milestoneLabel
              ? `<div class="milestone" style="left:${mileLeftPct}%;">
                  <span class="diamond"></span>
                  <span class="milestone-text">${escHtml(ph.milestoneLabel)}</span>
                </div>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(b.title)} — ${escHtml(b.clientLabel)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif;
      background: #070d19;
      color: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      background: #0f172a; border-bottom: 1px solid #1e293b;
      padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; font-size: 12px;
    }
    .toolbar button {
      background: #ea580c; color: #fff; border: 0; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer;
    }
    .canvas {
      max-width: 1320px; margin: 18px auto; padding: 26px 30px 20px;
      background: linear-gradient(160deg, #0b1325 0%, #0d1629 100%);
      border: 1px solid #1e293b; border-radius: 14px;
    }
    .top {
      display: grid; grid-template-columns: 230px 1fr 240px; align-items: center; gap: 16px; margin-bottom: 16px;
    }
    .logo-img { max-height: 54px; max-width: 220px; object-fit: contain; }
    .agency-title { font-size: 18px; font-weight: 800; letter-spacing: .06em; color: #ffffff; }
    .agency-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
    .center-head { text-align: center; }
    .center-head h1 { margin: 0; font-size: 20px; letter-spacing: .04em; color: #ffffff; }
    .center-head p { margin: 4px 0 0; font-size: 12px; color: #94a3b8; }
    .logo-placeholder {
      border: 1px dashed #334155; border-radius: 8px; padding: 10px 12px; text-align: center; background: rgba(15,23,42,.5);
    }
    .lp-title { font-size: 10px; font-weight: 700; color: #cbd5e1; letter-spacing: .05em; }
    .lp-sub { font-size: 10px; color: #64748b; margin-top: 2px; }
    .meta-bar {
      background: rgba(15,23,42,.85); border: 1px solid #1e293b; border-radius: 99px;
      padding: 8px 18px; text-align: center; font-size: 12px; color: #cbd5e1; margin-bottom: 18px;
    }
    .meta-bar strong { color: #ffffff; }
    .table-head {
      display: grid; grid-template-columns: 360px 1fr; margin-bottom: 6px;
    }
    .col-headers {
      display: grid; grid-template-columns: repeat(${colCount}, 1fr);
      background: #131f37; border: 1px solid #24334f; border-radius: 8px 8px 0 0; overflow: hidden;
    }
    .col-head {
      padding: 9px 6px; text-align: center; font-size: 11px; font-weight: 700;
      color: #e2e8f0; border-right: 1px solid #24334f; letter-spacing: .03em;
    }
    .col-head:last-child { border-right: 0; }
    .phases { display: flex; flex-direction: column; gap: 10px; }
    .phase-row {
      display: grid; grid-template-columns: 360px 1fr;
      border-radius: 9px; overflow: hidden; border: 1px solid #1e293b;
      background: rgba(15,23,42,.72);
    }
    .phase-info { border-right: 1px solid #1e293b; }
    .phase-header {
      background: var(--ph-color); color: #ffffff; padding: 7px 12px;
      font-size: 11px; font-weight: 800; letter-spacing: .03em;
    }
    .phase-actions {
      padding: 8px 12px 10px; font-size: 11px; color: #cbd5e1; line-height: 1.45;
    }
    .phase-timeline { position: relative; min-height: 70px; }
    .grid-lines {
      position: absolute; inset: 0; display: grid;
    }
    .grid-cell { border-right: 1px solid rgba(148,163,184,.12); }
    .grid-cell:last-child { border-right: 0; }
    .gantt-bar {
      position: absolute; top: 10px; height: 18px; border-radius: 99px;
      background: var(--ph-color); box-shadow: 0 2px 10px rgba(0,0,0,.35);
    }
    .milestone {
      position: absolute; bottom: 10px; transform: translateX(-50%);
      display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
      font-size: 11px; font-weight: 700; color: #f8fafc;
      background: rgba(7,13,25,.75); padding: 2px 8px; border-radius: 99px;
    }
    .diamond {
      width: 9px; height: 9px; background: var(--ph-color); transform: rotate(45deg);
      display: inline-block; border: 1px solid rgba(255,255,255,.5);
    }
    .footer {
      margin-top: 16px; padding-top: 12px; border-top: 1px solid #1e293b;
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; font-size: 11px; color: #94a3b8;
    }
    .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .leg-item { display: inline-flex; align-items: center; gap: 5px; color: #cbd5e1; }
    .leg-dot { width: 9px; height: 9px; border-radius: 2px; display: inline-block; }
    @media print {
      .toolbar { display: none; }
      .canvas { margin: 0; border-radius: 0; border: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>Rétroplanning Stratégique</strong> · ${escHtml(b.clientLabel)}</div>
    <button onclick="window.print()">Imprimer / Enregistrer en PDF (Paysage)</button>
  </div>
  <main class="canvas">
    <header class="top">
      <div>${agencyLogoHtml}</div>
      <div class="center-head">
        <h1>${escHtml(b.title)}</h1>
        <p>${escHtml(b.subtitle)}</p>
      </div>
      <div style="display:flex;justify-content:flex-end;">${clientLogoHtml}</div>
    </header>
    <div class="meta-bar">
      <strong>Format :</strong> ${escHtml(b.formatLabel)} &nbsp;·&nbsp;
      <strong>Durée :</strong> ${escHtml(b.durationLabel)} &nbsp;·&nbsp;
      <strong>Client :</strong> ${escHtml(b.clientLabel)} &nbsp;·&nbsp;
      <strong>Responsable :</strong> ${escHtml(b.ownerLabel)}
    </div>
    <div class="table-head">
      <div></div>
      <div class="col-headers">
        ${cols.map((c) => `<div class="col-head">${escHtml(c)}</div>`).join("")}
      </div>
    </div>
    <section class="phases">${phaseRowsHtml}</section>
    <footer class="footer">
      <div class="legend">
        <strong style="color:#64748b;">TYPOLOGIE DES ACTIONS :</strong>
        ${b.legend.map((l) => `<span class="leg-item"><span class="leg-dot" style="background:${escHtml(l.color)}"></span>${escHtml(l.label)}</span>`).join("")}
      </div>
      <div>${escHtml(b.footerNote)}</div>
    </footer>
  </main>
</body>
</html>`;
}

// ============================================================================
// 5. EXPORT CSV SUIVI OPÉRATIONNEL (16 COLONNES EXACTES DE Suivi_Campagne_RP)
// ============================================================================

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportTrackingCsv(campaign: PressCampaign, contacts: PressContact[]): string {
  const header = [
    "Catégorie",
    "Nom du Média",
    "Support",
    "Contact / Rédacteur",
    "Email",
    "Téléphone",
    "Adresse Postale",
    "Site Web / Réseaux",
    "Ville / Région",
    "Priorité",
    "Statut Emailing",
    "Date 1er Envoi",
    "Date Relance 1",
    "Date Relance 2",
    "Type de Retombée",
    "Notes / Liens",
  ];
  const trackingMap = campaign.contactTracking || {};
  const lines = [header.join(";")];
  for (const c of contacts) {
    const tr = normalizeContactTracking(trackingMap[c.id]);
    lines.push(
      [
        c.category || c.circle,
        c.media,
        c.support,
        c.name,
        c.email,
        c.phone,
        c.address,
        c.website || c.socialUrl,
        c.city || "",
        tr.priority,
        tr.status,
        tr.dateFirstSent,
        tr.dateFollowup1,
        tr.dateFollowup2,
        tr.coverageType,
        tr.notes,
      ]
        .map(csvCell)
        .join(";")
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}
