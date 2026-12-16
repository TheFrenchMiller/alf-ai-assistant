import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import { TFM_GOLD_LOGO_DATA_URL } from "./assets/logo-gold.js";
import {
  buildDefaultEmailConfig,
  buildDefaultRetroplanningBoard,
  normalizeContactTracking,
  type PressContactTracking,
  type PressEmailConfig,
  type RetroplanningBoard,
} from "./press-studio.js";

export const PRESS_CIRCLES = [
  "Presse Papier Specialisee",
  "Presse Generaliste & Culturelle",
  "Fanzine & Presse Underground",
  "Radio & Webradio Specialisee",
  "Radio Generaliste & Publique",
  "Radio Locale & Specialisee",
  "Radio Campus / Universite",
  "Reseau Ferarock",
  "Television Regionale TNT",
  "Media Francophone",
  "Webzine Specialise",
  "Webzine & WebTV",
  "WebTV & YouTube",
  "Podcast & Emission",
  "Streamer & Chaine Twitch",
  "Influenceur & Reseaux",
  "Plateforme & Curateur Playlists",
  "Reseau Professionnel & SMAC",
  "Bar Rock Metal & Lieu Hybride",
  "Disquaire & Distribution Physique",
  "Marque & Brasserie Rock Metal",
] as const;

export type PressCircle = (typeof PRESS_CIRCLES)[number];
export type PressCampaignType = "musique" | "tournee" | "festival" | "corporate";
export type PressSupportFormat = "Le Diagnostic" | "La Mission" | "Le Fil Rouge";
export type PressPole = "Culture & Musique" | "Missions Atypiques" | "Entreprises & Indépendants";
export type PressVisualUsed = "Photo promo" | "Pochette" | "Vidéo" | "Aucun";
export type PressEditionType = "Online" | "Print" | "Print + Online" | "Audio / Vidéo";
export type PressTone = "Positif" | "Neutre" | "Négatif";
export type PressClippingFormat =
  | "Article"
  | "Interview"
  | "Portrait"
  | "Avant-papier"
  | "Chronique"
  | "Radio"
  | "Playlist"
  | "Vidéo / Social"
  | "Brève";
export type GeoPresenceStatus = "Non testé" | "Non" | "En progression" | "Oui";
export type PressEmailAccount = "thefrenchmiller" | "wearerockmetal" | "yahoo";
export type PressEmailMode = "draft" | "smtp";
export type PitchStatus =
  | "À cibler"
  | "Brouillon"
  | "Pitché"
  | "Relancé"
  | "Intéressé"
  | "Publié"
  | "Décliné";

export interface PressContact {
  id: string;
  category: string;      // Categorie
  media: string;         // Nom du Media
  support: string;       // Support
  name: string;          // Contact / Redacteur
  email: string;         // Email (peut contenir plusieurs emails séparés par /)
  phone: string;         // Telephone
  address: string;       // Adresse Postale
  website: string;       // Site Web / Reseaux
  circle: PressCircle;
  role: string;
  specialty: string;
  city: string;
  socialUrl: string;
  notes: string;
  updatedAt: string;
}

export interface PressMilestone {
  id: string;
  offsetLabel: string;
  date: string;
  title: string;
  detail: string;
  done: boolean;
}

export interface PressDeliverable {
  id: string;
  kind: "communique" | "epk" | "bio" | "pitch";
  templateType: PressCampaignType;
  title: string;
  content: string;
  updatedAt: string;
}

export interface PressClipping {
  id: string;
  media: string;
  circle: PressCircle;
  title: string;
  format: PressClippingFormat;
  edition: PressEditionType;
  url: string;
  publishedAt: string;
  quote: string;
  tone: PressTone;
  visualUsed: PressVisualUsed;
  keyMessages: Array<"M1" | "M2" | "M3">;
  spontaneous: boolean;
  reach?: number;
  interactions?: number;
  notes?: string;
}

export interface PressReportData {
  periodStart: string;
  periodEnd: string;
  supportFormat: PressSupportFormat;
  pole: PressPole;
  objective1: string;
  objective2: string;
  objective3: string;
  executiveSummary: string;
  targetContacts: number;
  targetClippings: number;
  targetPositiveVisualPct: number;
  targetClicks: number;
  targetBusinessGoal: string;
  keyMessage1: string;
  keyMessage2: string;
  keyMessage3: string;
  editorialLayoutNotes: string;
  printCheckNotes: string;
  spontaneousNotes: string;
  tearSheetsArchiveUrl: string;
  mediaLogosForEpk: string;
  socialReuseNotes: string;
  uniqueVisitors: string;
  visitorsTrend: string;
  referredClicks: string;
  ctrPct: string;
  bounceRatePct: string;
  conversionRatePct: string;
  shortVideoEngagement: string;
  businessSignals: string;
  geoQueries: string;
  geoPresenceStatus: GeoPresenceStatus;
  geoPresenceNotes: string;
  geoAuthoritySources: string;
  communityToneNotes: string;
  moderationSlaNotes: string;
  weakSignalsNotes: string;
  methodologyScope: string;
  measurementLimits: string;
  whatWorkedBest: string;
  nextStepsFollowup: string;
  nextStepsEpk: string;
  nextStepsRecycle: string;
}

export interface PressEmailLog {
  id: string;
  contactId: string;
  media: string;
  recipient: string;
  cc?: string;
  account: PressEmailAccount;
  mode: PressEmailMode;
  subject: string;
  status: "ok" | "error";
  detail: string;
  sentAt: string;
}

export interface PressCampaign {
  id: string;
  clientName: string;
  projectName: string;
  type: PressCampaignType;
  targetDate: string;
  city: string;
  epkUrl: string;
  listeningUrl: string;
  pressContactName: string;
  pressContactEmail: string;
  pressContactPhone: string;
  milestones: PressMilestone[];
  retroBoard: RetroplanningBoard;
  pitchStatuses: Record<string, PitchStatus>;
  contactTracking: Record<string, PressContactTracking>;
  emailConfig: PressEmailConfig;
  deliverables: PressDeliverable[];
  clippings: PressClipping[];
  emailLogs: PressEmailLog[];
  report: PressReportData;
  updatedAt: string;
}

export interface PressStore {
  contacts: PressContact[];
  campaigns: PressCampaign[];
}

export interface PressAuditResult {
  score: number;
  wordCount: number;
  lineCount: number;
  warnings: string[];
  okChecks: string[];
}

function getPressStorePath(): string {
  const appData = process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "relations-presse.json"));
}

export function defaultPressReportData(type: PressCampaignType = "musique", targetDate = ""): PressReportData {
  const pole: PressPole =
    type === "corporate" ? "Entreprises & Indépendants" : "Culture & Musique";
  return {
    periodStart: targetDate ? shiftDateIso(targetDate, -90) : "",
    periodEnd: targetDate ? shiftDateIso(targetDate, 30) : "",
    supportFormat: "La Mission",
    pole,
    objective1: "",
    objective2: "",
    objective3: "",
    executiveSummary: "",
    targetContacts: 0,
    targetClippings: 0,
    targetPositiveVisualPct: 80,
    targetClicks: 0,
    targetBusinessGoal: "",
    keyMessage1: "",
    keyMessage2: "",
    keyMessage3: "",
    editorialLayoutNotes: "",
    printCheckNotes: "",
    spontaneousNotes: "",
    tearSheetsArchiveUrl: "",
    mediaLogosForEpk: "",
    socialReuseNotes: "",
    uniqueVisitors: "",
    visitorsTrend: "",
    referredClicks: "",
    ctrPct: "",
    bounceRatePct: "",
    conversionRatePct: "",
    shortVideoEngagement: "",
    businessSignals: "",
    geoQueries: "",
    geoPresenceStatus: "Non testé",
    geoPresenceNotes: "",
    geoAuthoritySources: "",
    communityToneNotes: "",
    moderationSlaNotes: "",
    weakSignalsNotes: "",
    methodologyScope: "Veille manuelle, alertes médias, contrôle éditions print locales et données analytics.",
    measurementLimits: "",
    whatWorkedBest: "",
    nextStepsFollowup: "",
    nextStepsEpk: "",
    nextStepsRecycle: "",
  };
}

function normalizeClipping(raw: Partial<PressClipping>): PressClipping {
  const validFormats: PressClippingFormat[] = [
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
  const validEditions: PressEditionType[] = ["Online", "Print", "Print + Online", "Audio / Vidéo"];
  const validVisuals: PressVisualUsed[] = ["Photo promo", "Pochette", "Vidéo", "Aucun"];
  const rawTone = String((raw as { tone?: string }).tone || "Positif");
  const tone: PressTone =
    rawTone === "Neutre"
      ? "Neutre"
      : rawTone === "Négatif" || rawTone === "Sensible"
        ? "Négatif"
        : "Positif";
  const keyMessages = Array.isArray(raw.keyMessages)
    ? raw.keyMessages.filter((m): m is "M1" | "M2" | "M3" => m === "M1" || m === "M2" || m === "M3")
    : [];
  const reachNum = raw.reach !== undefined && raw.reach !== null && String(raw.reach) !== "" ? Number(raw.reach) : undefined;
  const interNum =
    raw.interactions !== undefined && raw.interactions !== null && String(raw.interactions) !== ""
      ? Number(raw.interactions)
      : undefined;

  return {
    id: String(raw.id || "").trim() || `cl-${randomUUID().slice(0, 8)}`,
    media: String(raw.media || "").trim(),
    circle: inferCircleFromCategory(String(raw.circle || "")),
    title: String(raw.title || "").trim(),
    format: validFormats.includes(raw.format as PressClippingFormat)
      ? (raw.format as PressClippingFormat)
      : "Article",
    edition: validEditions.includes(raw.edition as PressEditionType)
      ? (raw.edition as PressEditionType)
      : "Online",
    url: String(raw.url || "").trim(),
    publishedAt: String(raw.publishedAt || "").trim(),
    quote: String(raw.quote || "").trim(),
    tone,
    visualUsed: validVisuals.includes(raw.visualUsed as PressVisualUsed)
      ? (raw.visualUsed as PressVisualUsed)
      : "Aucun",
    keyMessages,
    spontaneous: Boolean(raw.spontaneous),
    reach: reachNum !== undefined && Number.isFinite(reachNum) && reachNum >= 0 ? reachNum : undefined,
    interactions: interNum !== undefined && Number.isFinite(interNum) && interNum >= 0 ? interNum : undefined,
    notes: String(raw.notes || "").trim() || undefined,
  };
}

function normalizeReport(raw: Partial<PressReportData> | undefined, type: PressCampaignType, targetDate: string): PressReportData {
  const base = defaultPressReportData(type, targetDate);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    targetContacts: Number(raw.targetContacts ?? base.targetContacts) || 0,
    targetClippings: Number(raw.targetClippings ?? base.targetClippings) || 0,
    targetPositiveVisualPct: Number(raw.targetPositiveVisualPct ?? base.targetPositiveVisualPct) || 0,
    targetClicks: Number(raw.targetClicks ?? base.targetClicks) || 0,
  };
}

function normalizeCampaign(raw: Partial<PressCampaign>): PressCampaign {
  const type: PressCampaignType = ["musique", "tournee", "festival", "corporate"].includes(String(raw.type))
    ? (raw.type as PressCampaignType)
    : "musique";
  const targetDate = String(raw.targetDate || shiftDateIso("", 60));
  const clientName = String(raw.clientName || "").trim();
  const projectName = String(raw.projectName || "").trim();
  const city = String(raw.city || "").trim();
  const epkUrl = String(raw.epkUrl || "").trim();
  const listeningUrl = String(raw.listeningUrl || "").trim();
  const pressContactName =
    String(raw.pressContactName || "").trim() ||
    "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro";

  const rawTracking = raw.contactTracking || {};
  const contactTracking: Record<string, PressContactTracking> = {};
  for (const [k, v] of Object.entries(rawTracking)) {
    contactTracking[k] = normalizeContactTracking(v);
  }

  return {
    id: String(raw.id || "").trim() || `camp-${randomUUID().slice(0, 8)}`,
    clientName,
    projectName,
    type,
    targetDate,
    city,
    epkUrl,
    listeningUrl,
    pressContactName,
    pressContactEmail: String(raw.pressContactEmail || "").trim(),
    pressContactPhone: String(raw.pressContactPhone || "").trim(),
    milestones: Array.isArray(raw.milestones) ? raw.milestones : buildRetroplanning(targetDate, type),
    retroBoard: raw.retroBoard || buildDefaultRetroplanningBoard(type, clientName, projectName, pressContactName),
    pitchStatuses: raw.pitchStatuses || {},
    contactTracking,
    emailConfig: {
      ...buildDefaultEmailConfig({ type, clientName, projectName, targetDate, city, epkUrl, listeningUrl }),
      ...(raw.emailConfig || {}),
    },
    deliverables: Array.isArray(raw.deliverables) ? raw.deliverables : [],
    clippings: Array.isArray(raw.clippings) ? raw.clippings.map(normalizeClipping) : [],
    emailLogs: Array.isArray(raw.emailLogs) ? raw.emailLogs : [],
    report: normalizeReport(raw.report, type, targetDate),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function normalizeContact(raw: Partial<PressContact>): PressContact {
  const category = String(raw.category || raw.specialty || "").trim();
  const circle =
    raw.circle && (PRESS_CIRCLES as readonly string[]).includes(raw.circle)
      ? raw.circle
      : inferCircleFromCategory(category || String(raw.circle || ""));
  return {
    id: String(raw.id || "").trim() || `pc-${randomUUID().slice(0, 8)}`,
    category: category || circle,
    media: String(raw.media || "").trim(),
    support: String(raw.support || "").trim(),
    name: String(raw.name || "").trim(),
    email: String(raw.email || "").trim(),
    phone: String(raw.phone || "").trim(),
    address: String(raw.address || raw.city || "").trim(),
    website: String(raw.website || "").trim(),
    circle,
    role: String(raw.role || "").trim(),
    specialty: String(raw.specialty || category || circle).trim(),
    city: String(raw.city || "").trim(),
    socialUrl: String(raw.socialUrl || "").trim(),
    notes: String(raw.notes || "").trim(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function inferCircleFromCategory(category: string): PressCircle {
  const raw = String(category || "").trim();
  if ((PRESS_CIRCLES as readonly string[]).includes(raw)) {
    return raw as PressCircle;
  }
  const s = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  // Match exact normalisé sur les 21 catégories du listing
  for (const c of PRESS_CIRCLES) {
    const cn = c
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (s === cn || (cn.length > 6 && s.startsWith(cn))) {
      return c;
    }
  }

  // Correspondances explicites (dont variantes pays Media Francophone & anciens cercles)
  if (/media francophone|belgique|suisse|quebec|canada|luxembourg/.test(s)) return "Media Francophone";
  if (/influenceur|reseaux/.test(s)) return "Influenceur & Reseaux";
  if (/twitch|streamer/.test(s)) return "Streamer & Chaine Twitch";
  if (/webzine.*webtv|webtv.*webzine/.test(s)) return "Webzine & WebTV";
  if (/webtv|youtube/.test(s)) return "WebTV & YouTube";
  if (/podcast|emission/.test(s)) return "Podcast & Emission";
  if (/webzine/.test(s)) return "Webzine Specialise";
  if (/marque|brasserie/.test(s)) return "Marque & Brasserie Rock Metal";
  if (/television|tnt|tv /.test(s)) return "Television Regionale TNT";
  if (/smac|reseau professionnel/.test(s)) return "Reseau Professionnel & SMAC";
  if (/disquaire|distribution/.test(s)) return "Disquaire & Distribution Physique";
  if (/playlist|curateur|plateforme/.test(s)) return "Plateforme & Curateur Playlists";
  if (/bar |lieu hybride/.test(s)) return "Bar Rock Metal & Lieu Hybride";
  if (/campus|universite/.test(s)) return "Radio Campus / Universite";
  if (/ferarock/.test(s)) return "Reseau Ferarock";
  if (/radio locale/.test(s)) return "Radio Locale & Specialisee";
  if (/radio generaliste|radio publique|radio france/.test(s)) return "Radio Generaliste & Publique";
  if (/radio|webradio/.test(s)) return "Radio & Webradio Specialisee";
  if (/fanzine|underground/.test(s)) return "Fanzine & Presse Underground";
  if (/presse generaliste|culturelle/.test(s)) return "Presse Generaliste & Culturelle";
  if (/presse papier/.test(s)) return "Presse Papier Specialisee";

  // Rétrocompatibilité anciens 4 cercles
  if (s === "createur") return "Influenceur & Reseaux";
  if (s === "local") return "Radio Locale & Specialisee";
  if (s === "national") return "Presse Generaliste & Culturelle";
  return "Webzine Specialise";
}

export function readPressStore(): PressStore {
  const p = getPressStorePath();
  if (!existsSync(p)) return { contacts: [], campaigns: [] };
  try {
    const parsed = JSON.parse(readFileSync(p, "utf-8")) as Partial<PressStore>;
    return {
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts.map(normalizeContact) : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns.map(normalizeCampaign) : [],
    };
  } catch {
    return { contacts: [], campaigns: [] };
  }
}

function savePressStore(store: PressStore): PressStore {
  const p = getPressStorePath();
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(store, null, 2) + "\n", "utf-8");
  return store;
}

function shiftDateIso(isoDate: string, deltaDays: number): string {
  const d = isoDate ? new Date(`${isoDate}T09:00:00Z`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + deltaDays);
    return now.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function buildRetroplanning(targetDate: string, type: PressCampaignType): PressMilestone[] {
  const defs =
    type === "musique"
      ? [
          { offset: -120, label: "J-120", title: "Kit presse & médias papier amont", detail: "Finaliser EPK, bios (< 500 mots), photos HD, liens privés DISCO/Bandcamp ; pitcher magazines à cycle long." },
          { offset: -90, label: "J-90", title: "1er single, radios & ciblage webzines", detail: "Envoi du premier extrait aux radios, blogs spécialisés, playlists et créateurs digitaux." },
          { offset: -60, label: "J-60", title: "Précommandes & relances médias spécialisés", detail: "Relances polies ciblées, exclusivités clip/avant-première, préparation des interviews." },
          { offset: -30, label: "J-30", title: "Presse locale & agendas culturels", detail: "Déclinaison hyperlocale avant sorties/concerts, accréditations et confirmations d'interviews." },
          { offset: 0, label: "Jour J", title: "Sortie officielle & activation sociale RP", detail: "Diffusion EPK actualisé, relais des premières retombées et contenus coulisses." },
          { offset: 30, label: "J+30", title: "Revue de presse, Tear Sheets & bilan", detail: "Collecte des retombées (print + online), citations sourcées, bilan client Déclaration de Barcelone & GEO." },
        ]
      : type === "tournee"
        ? [
            { offset: -90, label: "J-90", title: "Annonce tournée & presse spécialisée", detail: "Communiqué d'annonce de tournée + visuels scénographie + liens billetterie." },
            { offset: -45, label: "J-45", title: "Ciblage hyperlocal par ville étape", detail: "PQR, radios locales/Ferarock/Campus, agendas culturels, fanzines locaux." },
            { offset: -21, label: "J-21", title: "Relances interviews & accréditations", detail: "Proposer interviews téléphone/visio, captations live et accréditations photo/presse." },
            { offset: -7, label: "J-7", title: "Dernier rappel agendas & réseaux locaux", detail: "Rappel court (< 6 lignes) avec infos pratiques, horaire, première partie et billetterie." },
            { offset: 0, label: "Jour J", title: "Accueil presse & couverture live", detail: "Liste accréditations à l'entrée, captation extraits et relais stories/réseaux." },
            { offset: 14, label: "J+14", title: "Live reports & revue de presse", detail: "Partage des chroniques/photos live, archivage Tear Sheets et remerciements rédactions." },
          ]
        : type === "festival"
          ? [
              { offset: -150, label: "J-150", title: "Annonce programmation & presse spécialisée/nationale", detail: "Communiqué line-up, visuels affiche & photos HD JPEG, partenariats médias et ouverture billetterie." },
              { offset: -90, label: "J-90", title: "Radios Ferarock / Campus, webzines & créateurs", detail: "Jeux concours places, annonces podcasts/YouTube/Twitch et relais SMAC / lieux partenaires." },
              { offset: -60, label: "J-60", title: "Presse locale (PQR), TNT régionale & agendas", detail: "Angle hyperlocal : retombées territoire, groupes locaux programmés, démarches éco-responsables." },
              { offset: -30, label: "J-30", title: "Accréditations presse/photo & planning interviews", detail: "Validation des demandes d'accréditation, créneaux d'interviews artistes/orga et envoi infos pratiques." },
              { offset: -7, label: "J-7", title: "Dernier rappel médias & dispositif terrain", detail: "Rappel court (< 6 lignes), accès salle de presse, contacts jour J et liens dossier photos." },
              { offset: 0, label: "Jour J", title: "Accueil presse, salle de presse & live social", detail: "Accueil journalistes/photographes, coordination interviews backstage et partage photos HD à chaud." },
              { offset: 14, label: "J+14", title: "Live reports, Tear Sheets & bilan partenaires", detail: "Compilation revue de presse print/web/vidéo, citations EPK, chiffres billetterie et bilan Déclaration de Barcelone." },
            ]
          : [
            { offset: -60, label: "J-60", title: "Cadrage narratif & dossier presse", detail: "Définir l'angle factuel (5W + chiffres clés), visuels HD, porte-parole et One Sheet." },
            { offset: -30, label: "J-30", title: "Presse professionnelle (Trade) & embargos", detail: "Approche ciblée journalistes sectoriels et presse locale/régionale pertinente." },
            { offset: -14, label: "J-14", title: "Diffusion communiqué & pitchs courts", detail: "Envois personnalisés (< 8 lignes, zéro pièce jointe lourde) + disponibilités d'entretien." },
            { offset: -5, label: "J-5", title: "Relances ciblées & préparation interviews", detail: "Suivi courtois sans harcèlement, éléments de langage et chiffres vérifiés." },
            { offset: 0, label: "Jour J", title: "Lancement officiel & relais social RP", detail: "Publication communiqué en ligne, prise de parole dirigeants et modération." },
            { offset: 21, label: "J+21", title: "Bilan retombées & visibilité GEO", detail: "Synthèse des parutions, reprise des messages clés et impact notoriété/IA." },
          ];

  return defs.map((d) => ({
    id: randomUUID().slice(0, 8),
    offsetLabel: d.label,
    date: shiftDateIso(targetDate, d.offset),
    title: d.title,
    detail: d.detail,
    done: false,
  }));
}

export function buildDeliverableTemplate(
  campaign: PressCampaign,
  kind: PressDeliverable["kind"],
  templateType?: PressCampaignType
): { title: string; content: string } {
  const mode = templateType || campaign.type;
  const today = new Date().toISOString().slice(0, 10);
  const city = campaign.city || "[Ville]";
  const dateStr = campaign.targetDate || "[Date]";
  const contactName = campaign.pressContactName || "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro";
  const contactEmail = campaign.pressContactEmail || "[email@thefrenchmiller.com]";
  const contactPhone = campaign.pressContactPhone || "[06 XX XX XX XX]";
  const epk = campaign.epkUrl || "[URL EPK / Photos HD]";
  const listen = campaign.listeningUrl || "[URL écoute privée DISCO / Bandcamp]";
  const proj = campaign.projectName || campaign.clientName || "[Nom du projet]";

  if (kind === "pitch") {
    return {
      title: `Pitch journaliste — ${proj}`,
      content: [
        `Objet : ${city} — ${proj} le ${dateStr} ([Fait marquant])`,
        "",
        "Bonjour [Prénom du journaliste],",
        "",
        `${proj}, basé à ${city}, [passe par votre ville / publie son nouveau projet / annonce son lancement] le ${dateStr}. [Preuve factuelle vérifiée : sélection média, cap d'audience, collaboration notable] et [Prescripteur] l'a qualifié de « [citation courte] ».`,
        "",
        "Dites-moi si une interview ou un sujet vous intéresserait pour [Nom du média].",
        "Liens directs vers l'écoute privée, le communiqué et les photos HD (JPEG Print/Web) ci-dessous, sans pièce jointe.",
        "",
        "Merci et belle journée,",
        contactName,
        `EPK & Photos HD : ${epk} | Écoute / Dossier : ${listen} | Email : ${contactEmail}`,
      ].join("\n"),
    };
  }

  if (kind === "bio") {
    return {
      title: `Biographies (3e personne) — ${proj}`,
      content: [
        `# Biographies — ${proj}`,
        "",
        "## 1. Elevator Pitch (1 phrase)",
        `${proj} (${city}) développe [proposition concrète, comparable à 2 références connues, sans superlatif].`,
        "",
        "## 2. Bio courte (< 500 mots — Blogs, radios, avant-papiers)",
        `Formé à ${city} en [Année], ${proj} développe un [style / positionnement] centré sur [singularité factuelle]. Après [fait marquant vérifié], le projet dévoile [Titre / Initiative] le ${dateStr}. Conçu avec [Producteur / Partenaire], ce travail aborde [thème concret] et sera présenté lors de [Dates / Échéances clés].`,
        "",
        "## 3. Bio longue (Dossier de fond — Magazines, presse nationale, labels)",
        `[Développer ici à la 3e personne : genèse, étapes clés, discographie / réalisations commentées, collaborations, crédits complets et historique de scènes ou clients.]`,
      ].join("\n"),
    };
  }

  if (kind === "epk") {
    return {
      title: `EPK & One Sheet — ${proj}`,
      content: [
        `# EPK / One Sheet — ${proj}`,
        "",
        "## 1. Identité & Elevator Pitch",
        `- **Nom du projet :** ${proj} | **Prononciation :** [Si ambiguïté]`,
        `- **Ville / Scène :** ${city} | **Genre / Secteur :** [À préciser]`,
        "- **Elevator Pitch :** [1 phrase directe, 2 références FFO, zéro superlatif]",
        "",
        "## 2. Écoute privée & Vidéos (zéro pièce jointe)",
        `- **Écoute / Dossier sécurisé :** ${listen}`,
        "- **Clip officiel / Vidéo phare :** [URL YouTube / Vimeo]",
        "- **Captation Live / Coulisses :** [URL]",
        "",
        "## 3. Gestion des images & Visuels HD (EPK / Newsroom)",
        `- **Dossier Photos Presse / Newsroom (téléchargement direct 1 clic) :** ${epk}`,
        "- **Photo promotionnelle la plus récente** affichée en premier (pose l'identité actuelle du projet)",
        "- **Diaporama** de clichés complémentaires (scène, studio, portraits)",
        "- **Téléchargement direct Print & Web** au format **JPEG** haute résolution, libre de droits presse (+ crédit photo obligatoire)",
        "- **Pochettes d'albums** cliquables (vers les plateformes d'écoute) et **logos**",
        "",
        "## 4. Preuves éditoriales (Tear Sheets) & Chiffres vérifiés",
        "- « [Citation presse sourcée] » — *[Nom du média]*",
        "- **Logos des médias** ayant couvert le projet (cliquables vers les articles)",
        "- Chiffres : [Streams, capacité salles, dates, clients]",
        "",
        "## 5. Crédits & Contact Presse",
        `- **Contact :** ${contactName}`,
        `- **Email :** ${contactEmail} | **Tél :** ${contactPhone} | **Web :** https://www.thefrenchmiller.com/`,
      ].join("\n"),
    };
  }

  if (mode === "tournee") {
    return {
      title: `Communiqué Tournée / Concert — ${proj}`,
      content: [
        `POUR DIFFUSION IMMÉDIATE — ${city}, le ${today}`,
        `Contact Presse : ${contactName}`,
        `Web : www.thefrenchmiller.com | Email : ${contactEmail} | Tél : ${contactPhone}`,
        "",
        `${proj.toUpperCase()} FAIT ESCALE À ${city.toUpperCase()} LE ${dateStr} POUR UN CONCERT À [NOM DE LA SALLE]`,
        "",
        `${city.toUpperCase()}, le ${today} — Dans le cadre de sa tournée de [Nombre] dates à travers [Pays/Région], ${proj} se produira sur la scène de [Nom de la salle] à ${city} le ${dateStr} à [Heure]. L'événement réunira également [Première partie locale] pour une soirée dédiée au [genre musical].`,
        "",
        `Ce passage à ${city} revêt une dimension particulière pour ${proj} : [lien concret avec la ville ou la région]. Le groupe présentera en public les titres de son [EP/album] paru le [Date].`,
        "",
        `Au-delà de la performance scénique, ${proj} propose un dispositif visuel conçu spécifiquement pour cette tournée. Les places sont disponibles au tarif de [Prix] € auprès de la billetterie de [Nom de la salle].`,
        "",
        "INFORMATIONS PRATIQUES & MÉDIAS :",
        `• Accréditations presse & demandes d'interview : ${contactEmail}`,
        `• EPK & captation live : ${epk}`,
        "• Billetterie : [URL]",
        "",
        "VISUELS & DROITS D'UTILISATION (téléchargement direct Print & Web — format JPEG) :",
        `• Photos de scène HD, photo promo récente & affiche de la tournée : ${epk}`,
        "• Usage presse : visuels libres de droits pour annonce concert, agenda culturel et publication web/sociale (crédit : [Nom photographe]).",
        "",
        `À propos de ${proj} : [Bio courte orientée scène en 3 lignes à la 3e personne].`,
        "À propos de The French Miller : Agence Digitale Rock & Pro — Stratégie, Studio & Relations Presse (www.thefrenchmiller.com).",
      ].join("\n"),
    };
  }

  if (mode === "festival") {
    return {
      title: `Communiqué Festival — ${proj}`,
      content: [
        `POUR DIFFUSION IMMÉDIATE — ${city}, le ${today}`,
        `Contact Presse : ${contactName}`,
        `Web : www.thefrenchmiller.com | Email : ${contactEmail} | Tél : ${contactPhone}`,
        "",
        `${proj.toUpperCase()} DÉVOILE SA PROGRAMMATION : RENDEZ-VOUS À ${city.toUpperCase()} LE ${dateStr}`,
        "",
        `${city.toUpperCase()}, le ${today} — Le festival ${proj} revient à ${city} (lieu : [Nom du site / salle]) du [Date début] au [Date fin] (date clé : ${dateStr}) pour sa [N]e édition. Réunissant [Nombre] artistes et groupes répartis sur [Nombre] scènes, l'événement accueille notamment [Têtes d'affiche] aux côtés de la scène émergente régionale ([Artistes locaux]).`,
        "",
        `Pensé autour d'une ligne artistique dédiée au [genre / identité du festival], ${proj} associe concerts, [village associatif / brasserie artisanale / stands disquaires / animations] et accueil accessible dès [Prix] €. L'édition précédente avait rassemblé [Nombre] festivaliers.`,
        "",
        "« [Citation factuelle de la direction artistique ou de l'organisation expliquant les partis pris de cette édition] », indique [Prénom Nom, rôle].",
        "",
        "INFORMATIONS PRATIQUES & ACCRÉDITATIONS PRESSE :",
        `• Demandes d'accréditations presse/photo & interviews : ${contactEmail} (clôture le [Date])`,
        `• Dossier de presse, line-up & EPK : ${epk}`,
        "• Billetterie & programme complet : [URL]",
        "",
        "VISUELS & DROITS D'UTILISATION (téléchargement direct Print & Web — format JPEG) :",
        `• Affiche officielle, photos d'éditions précédentes & logos haute définition : ${epk}`,
        "• Usage presse : visuels libres de droits pour illustration print, web, agendas et réseaux (crédit : [Nom photographe]).",
        "",
        `À propos de ${proj} : [Présentation factuelle en 3 lignes à la 3e personne : création, territoire, capacité, partenaires].`,
        "À propos de The French Miller : Agence Digitale Rock & Pro — Stratégie, Studio & Relations Presse (www.thefrenchmiller.com).",
      ].join("\n"),
    };
  }

  if (mode === "corporate") {
    return {
      title: `Communiqué Lancement / Partenariat — ${proj}`,
      content: [
        `POUR DIFFUSION IMMÉDIATE — ${city}, le ${today}`,
        `Contact Presse : ${contactName}`,
        `Web : www.thefrenchmiller.com | Email : ${contactEmail} | Tél : ${contactPhone}`,
        "",
        `${proj.toUpperCase()} ANNONCE [OBJET CONCRET DE L'ACTUALITÉ]`,
        "",
        `${city.toUpperCase()}, le ${today} — ${proj} annonce le lancement de [nom du projet / produit / partenariat] le ${dateStr}. Fruit de [Nombre] mois de développement, cette initiative vise à [objectif mesurable ou bénéfice concret pour le public cible].`,
        "",
        "Concrètement, ce projet réunit [3 faits précis : chiffres, périmètre géographique, innovation technique ou artistique] pour répondre à [enjeu sectoriel documenté].",
        "",
        "« [Citation factuelle du dirigeant ou porte-parole sur les retombées attendues] », déclare [Prénom Nom, Titre]. Un dossier complet incluant [visuels, fiche technique, cas d'usage] est mis à la disposition des rédactions.",
        "",
        "RESSOURCES & DISPONIBILITÉS (zéro pièce jointe lourde) :",
        `• Dossier de présentation & Newsroom en ligne : ${epk}`,
        `• Demandes d'entretien : ${contactEmail} | ${contactPhone}`,
        "",
        "VISUELS & DROITS D'UTILISATION (téléchargement direct Print & Web — format JPEG) :",
        `• Pack visuels HD (portraits dirigeants, visuels produit/projet, logos partenaires) : ${epk}`,
        "• Usage presse : mise à disposition immédiate sans demande préalable pour illustration print, web et formats courts.",
        "",
        `À propos de ${proj} : [Présentation factuelle en 3 lignes à la 3e personne].`,
        "À propos de The French Miller : Agence Digitale Rock & Pro fondée par Erwan Meunier — Stratégie digitale, création de contenu et relations médias (www.thefrenchmiller.com).",
      ].join("\n"),
    };
  }

  return {
    title: `Communiqué Sortie Musicale — ${proj}`,
    content: [
      `POUR DIFFUSION IMMÉDIATE — ${city}, le ${today}`,
      `Contact Presse : ${contactName}`,
      `Web : www.thefrenchmiller.com | Email : ${contactEmail} | Tél : ${contactPhone}`,
      "",
      `${proj.toUpperCase()} DÉVOILE « [TITRE] », SON NOUVEAU [SINGLE / EP / ALBUM] ATTENDU LE ${dateStr}`,
      "",
      `${city.toUpperCase()}, le ${today} — Le [groupe / artiste] ${proj}, originaire de ${city}, publie son nouveau [single / EP / album] intitulé « [Titre] » le ${dateStr} chez [Label / Indépendant]. Composé de [Nombre] titres enregistrés à [Studio] avec [Nom du producteur/ingénieur], ce projet marque [fait précis].`,
      "",
      "Porté par le titre phare « [Nom du morceau] », « [Titre] » explore [thématique concrète]. L'enregistrement privilégie [détail factuel de production : prise live, guitares baryton, synthétiseurs analogiques], offrant une matière brute destinée à la scène.",
      "",
      "« [Citation courte et authentique de l'artiste expliquant la démarche sans superlatif] », précise [Prénom Nom, rôle]. Le projet sera défendu en concert dès le [Date] à [Salle, Ville].",
      "",
      "LIENS DIRECTS (zéro pièce jointe) :",
      `• Écoute privée avant sortie (DISCO / Bandcamp) : ${listen}`,
      "• Clip officiel / Vidéo (et extraits formats courts) : [URL YouTube]",
      `• EPK complet : ${epk}`,
      "",
      "VISUELS & DROITS D'UTILISATION (téléchargement direct Print & Web — format JPEG) :",
      `• Dossier / Newsroom Photos HD (photo promo récente, portrait, paysage, pochette) : ${epk}`,
      "• Usage presse : visuels libres de droits pour illustration rédactionnelle et relais sociaux (crédit : [Nom photographe]).",
      "",
      `À propos de ${proj} : [Bio courte de 3 à 4 lignes à la 3e personne].`,
      "À propos de The French Miller : Agence Digitale Rock & Pro fondée par Erwan Meunier (25 ans d'expérience médias & musique — www.thefrenchmiller.com).",
    ].join("\n"),
  };
}

const FORBIDDEN_SUPERLATIVES = [
  "incroyable",
  "révolutionnaire",
  "exceptionnel",
  "exceptionnelle",
  "chef-d'œuvre",
  "chef-d'oeuvre",
  "incontournable",
  "phénomène",
  "meilleur album",
  "meilleur groupe",
  "unique au monde",
  "sans précédent",
  "disruptif",
  "disruption",
  "viralité",
];

export function auditPressText(text: string, kind: PressDeliverable["kind"] = "communique"): PressAuditResult {
  const raw = String(text || "");
  const lower = raw.toLowerCase();
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
  const nonEmptyLines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0).length;

  const warnings: string[] = [];
  const okChecks: string[] = [];

  const foundSuperlatives = FORBIDDEN_SUPERLATIVES.filter((w) => lower.includes(w));
  if (foundSuperlatives.length > 0) {
    warnings.push(`Superlatifs / jargon à retirer : ${foundSuperlatives.join(", ")}.`);
  } else {
    okChecks.push("Zéro superlatif promotionnel creux détecté.");
  }

  if (/pi[èe]ce\s+jointe|\.mp3|\.wav|\.zip/i.test(raw) && !/z[ée]ro\s+pi[èe]ce\s+jointe|sans\s+pi[èe]ce\s+jointe/i.test(raw)) {
    warnings.push("Évite les pièces jointes lourdes (.mp3/.wav/.zip) : privilégie des liens directs (DISCO, Drive, EPK).");
  } else {
    okChecks.push("Pas de pièce jointe lourde mentionnée.");
  }

  if (/https?:\/\/|www\./i.test(raw)) {
    okChecks.push("Liens directs présents.");
  } else {
    warnings.push("Aucun lien direct détecté (EPK, écoute privée ou dossier).");
  }

  if (kind === "pitch") {
    if (nonEmptyLines > 10 || words > 170) {
      warnings.push(`Pitch trop long (${nonEmptyLines} lignes, ${words} mots) — viser < 8 lignes / < 150 mots.`);
    } else {
      okChecks.push(`Longueur idéale pour un pitch court (${nonEmptyLines} lignes, ${words} mots).`);
    }
  } else if (kind === "bio") {
    if (/\b(je|j'|mon|ma|mes|notre|nos)\b/i.test(raw)) {
      warnings.push("Rédiger impérativement la biographie à la 3e personne (éviter je/mon/notre).");
    } else {
      okChecks.push("Biographies bien rédigées à la 3e personne.");
    }
    if (words > 500) {
      warnings.push(`Bio > 500 mots (${words} mots) : prévoir une version courte sous 500 mots.`);
    } else {
      okChecks.push(`Longueur maîtrisée (${words} mots).`);
    }
  } else if (kind === "communique") {
    if (words > 550) {
      warnings.push(`Communiqué long (${words} mots) — règle d'or : 1 page A4 maximum (~350-450 mots).`);
    } else if (words >= 80) {
      okChecks.push(`Format 1 page A4 respecté (${words} mots).`);
    }
    if (/\d/.test(raw)) {
      okChecks.push("Repère chiffré (« Combien ») présent.");
    } else {
      warnings.push("Ajouter un chiffre concret (« Combien » des 5W : date, nombre de titres/dates, jauge ou tarif).");
    }
    if (/jpeg|visuels?\s*&?\s*droits|newsroom/i.test(raw)) {
      okChecks.push("Bloc Visuels & téléchargement JPEG Print/Web présent.");
    } else {
      warnings.push("Ajouter le bloc « Visuels & Droits d'utilisation » pointant vers des photos JPEG (Print & Web).");
    }
    if (!/@/.test(raw)) {
      warnings.push("Ajouter un email de contact presse clairement visible.");
    } else {
      okChecks.push("Contact presse présent.");
    }
  }

  const placeholders = (raw.match(/\[[^\]]+\]/g) || []).length;
  if (placeholders > 0) {
    warnings.push(`${placeholders} champ(s) [à compléter] restant(s) avant diffusion.`);
  }

  const score = Math.max(0, Math.min(100, 100 - warnings.length * 18));
  return { score, wordCount: words, lineCount: nonEmptyLines, warnings, okChecks };
}

// --- Parseur CSV / TSV robuste (supporte guillemets multilignes, BOM, , / ; / \t, et saute les lignes de logo avant l'en-tête) ---
function parseDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const clean = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = "";
      } else if (ch === "\r") {
        if (clean[i + 1] === "\n") i++;
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\n") {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows;
}

function normHeader(h: string): string {
  return String(h || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function detectDelimiter(text: string): string {
  const sample = text.replace(/^\uFEFF/, "").split(/\r?\n/).slice(0, 8).join("\n");
  const counts = [
    { d: "\t", n: (sample.match(/\t/g) || []).length },
    { d: ";", n: (sample.match(/;/g) || []).length },
    { d: ",", n: (sample.match(/,/g) || []).length },
  ].sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ",";
}

export function importPressContactsCsv(rawCsv: string): {
  imported: number;
  updated: number;
  skipped: number;
  total: number;
  store: PressStore;
} {
  const delimiter = detectDelimiter(rawCsv);
  const rows = parseDelimitedRows(rawCsv, delimiter);
  if (rows.length === 0) throw new Error("Fichier CSV vide.");

  // Repère la ligne d'en-tête (ex. ligne 1 ou ligne 2 si ligne 1 = bandeaux logo)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const norms = rows[i].map(normHeader);
    if (
      norms.some((h) => h.includes("nom du media") || h === "media") &&
      norms.some((h) => h.includes("categorie") || h.includes("email") || h.includes("support"))
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) {
    throw new Error(
      "En-tête CSV introuvable. Colonnes attendues : Categorie, Nom du Media, Support, Contact / Redacteur, Email, Telephone, Adresse Postale, Site Web / Reseaux."
    );
  }

  const headers = rows[headerIdx].map(normHeader);
  const findCol = (...patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  const colCat = findCol("categorie", "category");
  const colMedia = findCol("nom du media", "media");
  const colSupport = findCol("support");
  const colContact = findCol("contact", "redacteur", "journaliste");
  const colEmail = findCol("email", "mail");
  const colPhone = findCol("telephone", "tel", "phone");
  const colAddress = findCol("adresse postale", "adresse");
  const colCity = findCol("ville region", "ville", "region");
  const colWeb = findCol("site web", "reseaux", "site", "url");

  const store = readPressStore();
  const contacts = [...store.contacts];
  const indexByKey = new Map<string, number>();
  contacts.forEach((c, idx) => {
    const key = normHeader(c.media);
    if (key) indexByKey.set(key, idx);
  });

  let imported = 0;
  let updated = 0;
  let skipped = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const media = colMedia >= 0 ? (r[colMedia] || "").trim() : "";
    const name = colContact >= 0 ? (r[colContact] || "").trim() : "";
    if (!media && !name) {
      skipped++;
      continue;
    }
    const category = colCat >= 0 ? (r[colCat] || "").trim() : "";
    const support = colSupport >= 0 ? (r[colSupport] || "").trim() : "";
    const email = colEmail >= 0 ? (r[colEmail] || "").trim() : "";
    const phone = colPhone >= 0 ? (r[colPhone] || "").trim() : "";
    const address = colAddress >= 0 ? (r[colAddress] || "").trim() : "";
    const cityVal = colCity >= 0 ? (r[colCity] || "").trim() : "";
    const website = colWeb >= 0 ? (r[colWeb] || "").trim() : "";

    const key = normHeader(media || name);
    const existingIdx = indexByKey.get(key);
    const now = new Date().toISOString();

    if (existingIdx !== undefined) {
      const prev = contacts[existingIdx];
      contacts[existingIdx] = normalizeContact({
        ...prev,
        category: category || prev.category,
        media: media || prev.media,
        support: support || prev.support,
        name: name || prev.name,
        email: email || prev.email,
        phone: phone || prev.phone,
        address: address || prev.address,
        city: cityVal || prev.city,
        website: website || prev.website,
        circle: category ? inferCircleFromCategory(category) : prev.circle,
        updatedAt: now,
      });
      updated++;
    } else {
      const created = normalizeContact({
        category,
        media,
        support,
        name,
        email,
        phone,
        address,
        city: cityVal,
        website,
        circle: inferCircleFromCategory(category),
        updatedAt: now,
      });
      contacts.push(created);
      indexByKey.set(key, contacts.length - 1);
      imported++;
    }
  }

  const saved = savePressStore({ ...store, contacts });
  return { imported, updated, skipped, total: saved.contacts.length, store: saved };
}

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportPressContactsCsv(contacts: PressContact[]): string {
  const header = [
    "Categorie",
    "Nom du Media",
    "Support",
    "Contact / Redacteur",
    "Email",
    "Telephone",
    "Adresse Postale",
    "Site Web / Reseaux",
  ];
  const lines = [header.join(";")];
  for (const c of contacts) {
    lines.push(
      [
        c.category || c.specialty,
        c.media,
        c.support,
        c.name,
        c.email,
        c.phone,
        c.address || c.city,
        c.website || c.socialUrl,
      ]
        .map(csvCell)
        .join(";")
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}

export function upsertPressContact(input: Partial<PressContact>): PressStore {
  const store = readPressStore();
  const name = String(input.name || "").trim();
  const media = String(input.media || "").trim();
  if (!name && !media) throw new Error("Indique au moins le nom du média ou du contact.");
  const id = String(input.id || "").trim() || `pc-${randomUUID().slice(0, 8)}`;
  const idx = store.contacts.findIndex((c) => c.id === id);
  const existing = idx >= 0 ? store.contacts[idx] : undefined;
  const contact = normalizeContact({
    ...existing,
    ...input,
    id,
    updatedAt: new Date().toISOString(),
  });
  const contacts = [...store.contacts];
  if (idx >= 0) contacts[idx] = contact;
  else contacts.unshift(contact);
  return savePressStore({ ...store, contacts });
}

export function deletePressContact(id: string): PressStore {
  const store = readPressStore();
  return savePressStore({ ...store, contacts: store.contacts.filter((c) => c.id !== id) });
}

export function upsertPressCampaign(input: Partial<PressCampaign>): { store: PressStore; campaign: PressCampaign } {
  const store = readPressStore();
  const projectName = String(input.projectName || "").trim();
  const clientName = String(input.clientName || "").trim();
  if (!projectName && !clientName) throw new Error("Indique un nom de projet ou client.");
  const id = String(input.id || "").trim() || `camp-${randomUUID().slice(0, 8)}`;
  const idx = store.campaigns.findIndex((c) => c.id === id);
  const existing = idx >= 0 ? store.campaigns[idx] : null;
  const type = (["musique", "tournee", "festival", "corporate"].includes(String(input.type)) ? input.type : existing?.type || "musique") as PressCampaignType;
  const targetDate = input.targetDate !== undefined ? String(input.targetDate) : existing?.targetDate || shiftDateIso("", 60);

  const resolvedClient = clientName || existing?.clientName || projectName;
  const resolvedProject = projectName || existing?.projectName || clientName;
  const resolvedCity = input.city !== undefined ? String(input.city).trim() : existing?.city || "";
  const resolvedEpk = input.epkUrl !== undefined ? String(input.epkUrl).trim() : existing?.epkUrl || "";
  const resolvedListen = input.listeningUrl !== undefined ? String(input.listeningUrl).trim() : existing?.listeningUrl || "";
  const resolvedContactName =
    input.pressContactName !== undefined
      ? String(input.pressContactName).trim()
      : existing?.pressContactName || "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro";

  const mergedTracking: Record<string, PressContactTracking> = { ...(existing?.contactTracking || {}) };
  if (input.contactTracking) {
    for (const [k, v] of Object.entries(input.contactTracking)) {
      mergedTracking[k] = normalizeContactTracking({ ...(mergedTracking[k] || {}), ...v });
    }
  }

  const campaign: PressCampaign = {
    id,
    clientName: resolvedClient,
    projectName: resolvedProject,
    type,
    targetDate,
    city: resolvedCity,
    epkUrl: resolvedEpk,
    listeningUrl: resolvedListen,
    pressContactName: resolvedContactName,
    pressContactEmail: input.pressContactEmail !== undefined ? String(input.pressContactEmail).trim() : existing?.pressContactEmail || "",
    pressContactPhone: input.pressContactPhone !== undefined ? String(input.pressContactPhone).trim() : existing?.pressContactPhone || "",
    milestones: Array.isArray(input.milestones)
      ? input.milestones
      : existing?.milestones || buildRetroplanning(targetDate, type),
    retroBoard:
      input.retroBoard ||
      existing?.retroBoard ||
      buildDefaultRetroplanningBoard(type, resolvedClient, resolvedProject, resolvedContactName),
    pitchStatuses: input.pitchStatuses || existing?.pitchStatuses || {},
    contactTracking: mergedTracking,
    emailConfig: {
      ...buildDefaultEmailConfig({
        type,
        clientName: resolvedClient,
        projectName: resolvedProject,
        targetDate,
        city: resolvedCity,
        epkUrl: resolvedEpk,
        listeningUrl: resolvedListen,
      }),
      ...(existing?.emailConfig || {}),
      ...(input.emailConfig || {}),
    },
    deliverables: Array.isArray(input.deliverables) ? input.deliverables : existing?.deliverables || [],
    clippings: Array.isArray(input.clippings)
      ? input.clippings.map(normalizeClipping)
      : existing?.clippings || [],
    emailLogs: Array.isArray(input.emailLogs) ? input.emailLogs : existing?.emailLogs || [],
    report: normalizeReport(
      input.report ? { ...(existing?.report || defaultPressReportData(type, targetDate)), ...input.report } : existing?.report,
      type,
      targetDate
    ),
    updatedAt: new Date().toISOString(),
  };

  const campaigns = [...store.campaigns];
  if (idx >= 0) campaigns[idx] = campaign;
  else campaigns.unshift(campaign);
  const saved = savePressStore({ ...store, campaigns });
  return { store: saved, campaign };
}

export function deletePressCampaign(id: string): PressStore {
  const store = readPressStore();
  return savePressStore({ ...store, campaigns: store.campaigns.filter((c) => c.id !== id) });
}

export function generateCampaignDeliverable(
  campaignId: string,
  kind: PressDeliverable["kind"],
  templateType?: PressCampaignType
): { store: PressStore; deliverable: PressDeliverable } {
  const store = readPressStore();
  const idx = store.campaigns.findIndex((c) => c.id === campaignId);
  if (idx < 0) throw new Error("Campagne RP introuvable.");
  const campaign = store.campaigns[idx];
  const tpl = buildDeliverableTemplate(campaign, kind, templateType);
  const deliverable: PressDeliverable = {
    id: `del-${randomUUID().slice(0, 8)}`,
    kind,
    templateType: templateType || campaign.type,
    title: tpl.title,
    content: tpl.content,
    updatedAt: new Date().toISOString(),
  };
  const updated: PressCampaign = {
    ...campaign,
    deliverables: [deliverable, ...campaign.deliverables],
    updatedAt: new Date().toISOString(),
  };
  const campaigns = [...store.campaigns];
  campaigns[idx] = updated;
  return { store: savePressStore({ ...store, campaigns }), deliverable };
}

export interface PressReportMetrics {
  pitchedCount: number;
  totalContacts: number;
  totalClippings: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  positivePct: number;
  withVisualCount: number;
  textOnlyCount: number;
  visualPct: number;
  spontaneousCount: number;
  printCount: number;
  onlineCount: number;
  totalReach: number;
  totalInteractions: number;
  keyMessageCounts: Record<"M1" | "M2" | "M3", { count: number; pct: number }>;
  byCircle: Array<{
    circle: PressCircle;
    count: number;
    pos: number;
    neu: number;
    neg: number;
    formats: string[];
  }>;
}

export function computePressReportMetrics(
  campaign: PressCampaign,
  contacts: PressContact[]
): PressReportMetrics {
  const clippings = campaign.clippings || [];
  const pitchedCount = Object.values(campaign.pitchStatuses || {}).filter((s) => s !== "À cibler").length;
  const totalClippings = clippings.length;
  const positiveCount = clippings.filter((c) => c.tone === "Positif").length;
  const neutralCount = clippings.filter((c) => c.tone === "Neutre").length;
  const negativeCount = clippings.filter((c) => c.tone === "Négatif").length;
  const positivePct = totalClippings ? Math.round((positiveCount / totalClippings) * 100) : 0;

  const withVisualCount = clippings.filter((c) => c.visualUsed && c.visualUsed !== "Aucun").length;
  const textOnlyCount = totalClippings - withVisualCount;
  const visualPct = totalClippings ? Math.round((withVisualCount / totalClippings) * 100) : 0;

  const spontaneousCount = clippings.filter((c) => c.spontaneous).length;
  const printCount = clippings.filter((c) => c.edition === "Print" || c.edition === "Print + Online").length;
  const onlineCount = clippings.filter((c) => c.edition !== "Print").length;
  const totalReach = clippings.reduce((acc, c) => acc + (Number(c.reach) || 0), 0);
  const totalInteractions = clippings.reduce((acc, c) => acc + (Number(c.interactions) || 0), 0);

  const kmCount = (code: "M1" | "M2" | "M3") => {
    const count = clippings.filter((c) => (c.keyMessages || []).includes(code)).length;
    return { count, pct: totalClippings ? Math.round((count / totalClippings) * 100) : 0 };
  };

  const byCircle = PRESS_CIRCLES.map((circle) => {
    const list = clippings.filter((c) => c.circle === circle);
    const fmtCounts = new Map<string, number>();
    for (const item of list) fmtCounts.set(item.format, (fmtCounts.get(item.format) || 0) + 1);
    const formats = Array.from(fmtCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([f]) => f);
    return {
      circle,
      count: list.length,
      pos: list.filter((c) => c.tone === "Positif").length,
      neu: list.filter((c) => c.tone === "Neutre").length,
      neg: list.filter((c) => c.tone === "Négatif").length,
      formats,
    };
  })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    pitchedCount,
    totalContacts: contacts.length,
    totalClippings,
    positiveCount,
    neutralCount,
    negativeCount,
    positivePct,
    withVisualCount,
    textOnlyCount,
    visualPct,
    spontaneousCount,
    printCount,
    onlineCount,
    totalReach,
    totalInteractions,
    keyMessageCounts: {
      M1: kmCount("M1"),
      M2: kmCount("M2"),
      M3: kmCount("M3"),
    },
    byCircle,
  };
}

function fmtNum(n: number): string {
  return n.toLocaleString("fr-FR");
}

function mdCell(s: string | undefined): string {
  return String(s || "—").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim() || "—";
}

export function exportPressReportMarkdown(campaign: PressCampaign, contacts: PressContact[]): string {
  const m = computePressReportMetrics(campaign, contacts);
  const r = normalizeReport(campaign.report, campaign.type, campaign.targetDate);
  const periodLabel =
    r.periodStart || r.periodEnd
      ? `Du ${r.periodStart || "—"} au ${r.periodEnd || "—"}`
      : `Date clé : ${campaign.targetDate || "—"}`;
  const clicksRealized = r.referredClicks || (m.totalInteractions > 0 ? fmtNum(m.totalInteractions) : "—");
  const reachDisplay = r.uniqueVisitors || (m.totalReach > 0 ? fmtNum(m.totalReach) : "—");
  const spontaneousList = campaign.clippings.filter((c) => c.spontaneous).map((c) => c.media);
  const printList = campaign.clippings
    .filter((c) => c.edition === "Print" || c.edition === "Print + Online")
    .map((c) => `${c.media} (${c.publishedAt || "—"})`);

  return [
    `# Bilan de Campagne RP & Revue de Presse — ${campaign.clientName || campaign.projectName}`,
    "",
    `**Campagne :** ${campaign.projectName}${campaign.city ? ` (${campaign.city})` : ""}`,
    `**Période couverte :** ${periodLabel}`,
    `**Type d'accompagnement :** ${r.supportFormat}`,
    `**Pôle :** ${r.pole}`,
    `**Rédigé par :** ${campaign.pressContactName || "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro"}`,
    "",
    "---",
    "",
    "## 1. Synthèse stratégique et atteinte des objectifs",
    "",
    "> *Méthodologie (Déclaration de Barcelone) : évaluation sans EVP brute, centrée sur la qualité éditoriale, la reprise des messages clés, les résultats (outcomes) et l'impact réel sur l'activité.*",
    "",
    "### Objectifs initiaux de la campagne",
    `* **Objectif 1 (Notoriété / Cibles) :** ${r.objective1 || "Non renseigné"}`,
    `* **Objectif 2 (Messages clés) :** ${r.objective2 || "Non renseigné"}`,
    `* **Objectif 3 (Impact / Conversion) :** ${r.objective3 || "Non renseigné"}`,
    "",
    "### Résumé exécutif des résultats",
    r.executiveSummary ||
      `${m.totalClippings} retombée(s) validée(s) suite à ${m.pitchedCount} média(s)/créateur(s) ciblé(s), avec ${m.positivePct} % de tonalité positive et ${m.visualPct} % de reprise des visuels officiels.`,
    "",
    "| Niveau d'évaluation | Indicateur suivi | Objectif fixé | Réalisé | Écart / Commentaire |",
    "| :--- | :--- | :--- | :--- | :--- |",
    `| **Productions (*Outputs*)** | Médias et créateurs contactés (ciblage personnalisé) | ${r.targetContacts || "—"} | ${m.pitchedCount} (sur ${m.totalContacts} en base) | ${r.targetContacts ? `${m.pitchedCount - r.targetContacts >= 0 ? "+" : ""}${m.pitchedCount - r.targetContacts}` : "Ciblage personnalisé"} |`,
    `| **Exposition (*Earned Media*)** | Nombre total de retombées validées | ${r.targetClippings || "—"} | ${m.totalClippings} | ${m.printCount} print · ${m.onlineCount} online/audio · ${m.spontaneousCount} spontanée(s) |`,
    `| **Qualité éditoriale & visuelle** | Part des retombées positives & reprises avec visuel officiel | ${r.targetPositiveVisualPct ? `${r.targetPositiveVisualPct} %` : "—"} | ${m.positivePct} % pos. · ${m.visualPct} % visuels | ${m.withVisualCount}/${m.totalClippings} avec visuel officiel |`,
    `| **Résultats (*Outcomes*)** | Trafic référé / clics vers EPK, écoutes ou billetterie | ${r.targetClicks ? fmtNum(r.targetClicks) : "—"} | ${mdCell(clicksRealized)} | ${m.totalReach > 0 ? `Portée cumulée estimée : ${fmtNum(m.totalReach)}` : "Suivi analytics"} |`,
    `| **Impact organisationnel** | Signaux business (billetterie, précommandes, leads) | ${mdCell(r.targetBusinessGoal)} | ${mdCell(r.businessSignals)} | Corrélation dates clés |`,
    "",
    "---",
    "",
    "## 2. Analyse quantitative et qualitative des retombées",
    "",
    "### 2.1. Répartition par cercle / catégorie médiatique et format",
    "",
    "| Cercle / Catégorie média | Nombre de retombées | Formats dominants | Tonalité (Pos. / Neu. / Nég.) |",
    "| :--- | ---: | :--- | :---: |",
    ...(m.byCircle.length === 0
      ? ["| _Aucune retombée enregistrée_ | 0 | — | 0 / 0 / 0 |"]
      : m.byCircle.map(
          (row) =>
            `| **${row.circle}** | ${row.count} | ${row.formats.join(", ") || "—"} | ${row.pos} / ${row.neu} / ${row.neg} |`
        )),
    `| **TOTAL** | **${m.totalClippings}** | — | **${m.positiveCount} / ${m.neutralCount} / ${m.negativeCount}** |`,
    "",
    "### 2.2. Reprise des messages clés et exposition visuelle",
    `* **Message clé n°1 (M1) :** ${r.keyMessage1 ? `« ${r.keyMessage1} »` : "_Non défini_"} → Repris dans **${m.keyMessageCounts.M1.count}** retombée(s) (**${m.keyMessageCounts.M1.pct} %**).`,
    `* **Message clé n°2 (M2) :** ${r.keyMessage2 ? `« ${r.keyMessage2} »` : "_Non défini_"} → Repris dans **${m.keyMessageCounts.M2.count}** retombée(s) (**${m.keyMessageCounts.M2.pct} %**).`,
    `* **Message clé n°3 (M3) :** ${r.keyMessage3 ? `« ${r.keyMessage3} »` : "_Non défini_"} → Repris dans **${m.keyMessageCounts.M3.count}** retombée(s) (**${m.keyMessageCounts.M3.pct} %**).`,
    "* **Exposition visuelle & gestion des images :**",
    `  * **Taux de reprise des visuels officiels :** **${m.withVisualCount}** retombée(s) sur **${m.totalClippings}** (**${m.visualPct} %**) ont publié les photos presse JPEG, pochettes ou extraits vidéo de l'EPK (vs ${m.textOnlyCount} texte(s) seul(s)).`,
    `  * **Qualité de mise en page éditoriale :** ${r.editorialLayoutNotes || "Non renseigné."}`,
    "",
    "---",
    "",
    "## 3. Revue de presse détaillée (*Tear Sheets* & Liens)",
    "",
    "### 3.1. Tableau consolidé des retombées",
    ...(campaign.clippings.length === 0
      ? ["_Aucune retombée enregistrée pour le moment._"]
      : [
          "| Date | Média / Créateur | Cercle | Format (Édition) | Titre / Angle retenu | Tonalité | Visuel | Messages | Portée / Clics | Lien / Archive |",
          "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
          ...campaign.clippings.map((cl) => {
            const metricsCell =
              cl.reach || cl.interactions
                ? `${cl.reach ? `${fmtNum(cl.reach)} port.` : ""}${cl.reach && cl.interactions ? " · " : ""}${cl.interactions ? `${fmtNum(cl.interactions)} int.` : ""}`
                : "—";
            const linkCell = cl.url
              ? /^https?:\/\//i.test(cl.url)
                ? `[Ouvrir](${cl.url})`
                : mdCell(cl.url)
              : "—";
            return `| ${mdCell(cl.publishedAt)} | ${mdCell(cl.media)}${cl.spontaneous ? " *(spont.)*" : ""} | ${cl.circle} | ${cl.format} (${cl.edition}) | ${mdCell(cl.title)} | ${cl.tone} | ${cl.visualUsed} | ${(cl.keyMessages || []).join(", ") || "—"} | ${metricsCell} | ${linkCell} |`;
          }),
        ]),
    "",
    "### 3.2. Morceaux choisis et citations presse (prêts pour l'EPK)",
    ...(campaign.clippings.filter((c) => c.quote).length === 0
      ? ["_Aucune citation enregistrée._"]
      : campaign.clippings
          .filter((c) => c.quote)
          .flatMap((c) => [`> « ${c.quote} »`, `> — **${c.media}**, ${c.publishedAt || "—"}`, ""])),
    "",
    "### 3.3. Vérification des éditions *Print* et retombées spontanées",
    `* **Contrôle *Print* vs *Online* :** ${r.printCheckNotes || (printList.length ? printList.join(", ") : "Aucune édition papier renseignée.")}`,
    `* **Reprises spontanées / sans réponse préalable :** ${r.spontaneousNotes || (spontaneousList.length ? spontaneousList.join(", ") : "Aucune reprise spontanée signalée.")}`,
    "",
    "### 3.4. Archivage visuel (*Tear Sheets*, logos médias & exploitation sociale)",
    `* **Captures et scans haute définition :** ${r.tearSheetsArchiveUrl || "Non renseigné."}`,
    `* **Logos des médias à intégrer à l'EPK :** ${r.mediaLogosForEpk || "Non renseigné."}`,
    `* **Réutilisation des visuels sur les réseaux sociaux :** ${r.socialReuseNotes || "Non renseigné."}`,
    "",
    "---",
    "",
    "## 4. Impact digital, médias sociaux et visibilité IA (GEO)",
    "",
    "### 4.1. Performance des relais digitaux et conversion",
    "| Indicateur | Valeur observée | Tendance / Notes |",
    "| :--- | :--- | :--- |",
    `| **Visiteurs uniques (*Reach*) / Portée cumulée** | ${mdCell(reachDisplay)} | ${mdCell(r.visitorsTrend)} |`,
    `| **Trafic référé / Clics campagne** | ${mdCell(clicksRealized)} | Liens EPK, écoutes, billetterie |`,
    `| **Taux de clics (*CTR*)** | ${mdCell(r.ctrPct)} | Liens médias / campagne |`,
    `| **Taux de rebond (*Bounce rate*)** | ${mdCell(r.bounceRatePct)} | Site officiel / EPK |`,
    `| **Taux de conversion (*CONV*)** | ${mdCell(r.conversionRatePct)} | Précommande, billet, contact |`,
    `| **Engagement formats courts** *(Reels, TikTok, Shorts)* | ${mdCell(r.shortVideoEngagement)} | Extraits vidéo & coulisses |`,
    "",
    "### 4.2. Empreinte sur les moteurs d'intelligence artificielle (GEO)",
    `* **Requêtes prioritaires testées :** ${r.geoQueries || "Non renseigné."}`,
    `* **Présence et citations dans les réponses IA :** **${r.geoPresenceStatus}**${r.geoPresenceNotes ? ` — ${r.geoPresenceNotes}` : ""}`,
    `* **Sources faisant autorité identifiées :** ${r.geoAuthoritySources || "Non renseigné."}`,
    "",
    "---",
    "",
    "## 5. Veille, signaux faibles et e-réputation",
    `* **Tonalité des échanges communautaires :** ${r.communityToneNotes || "Non renseigné."}`,
    `* **Temps de réponse et modération (SLA < 48h / < 12h / < 1h) :** ${r.moderationSlaNotes || "Non renseigné."}`,
    `* **Signaux faibles ou sujets sensibles détectés :** ${r.weakSignalsNotes || "Aucun signal sensible."}`,
    "",
    "---",
    "",
    "## 6. Transparence méthodologique et retour d'expérience",
    `* **Périmètre et méthode de collecte (Principe 7 Barcelone) :** ${r.methodologyScope || "Non renseigné."}`,
    `* **Limites éventuelles de la mesure :** ${r.measurementLimits || "Non renseigné."}`,
    "",
    "### Ce qui a le mieux fonctionné (À capitaliser)",
    r.whatWorkedBest || "- À compléter en clôture de campagne.",
    "",
    "### Points d'amélioration et recommandations pour la suite",
    `1. **Relances à court terme (J+15 / J+30) :** ${r.nextStepsFollowup || "À définir."}`,
    `2. **Mise à jour de l'EPK :** ${r.nextStepsEpk || "Intégrer les nouvelles citations, tear sheets et logos médias cliquables."}`,
    `3. **Contenus et visuels à recycler :** ${r.nextStepsRecycle || "Décliner les interviews et photos presse en formats courts (Reels, TikTok, Shorts)."}`,
    "",
    "---",
    "",
    "**The French Miller | Agence Digitale Rock & Pro**  ",
    "Erwan Meunier — `https://www.thefrenchmiller.com/`  ",
    "*« À Chacun sa Lumière ! »*",
  ].join("\n");
}

function escHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportPressDeliverableHtml(
  campaign: PressCampaign,
  deliverable: PressDeliverable
): string {
  const rawLines = String(deliverable.content || "").split(/\r?\n/);
  const bodyBlocks: string[] = [];
  let paragraphBuf: string[] = [];
  let inHighlightedBox = false;
  let boxLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphBuf.length === 0) return;
    const text = paragraphBuf.join(" ").trim();
    paragraphBuf = [];
    if (!text) return;
    if (/^(POUR DIFFUSION IMMÉDIATE|Contact Presse\s*:|Web\s*:)/i.test(text)) {
      bodyBlocks.push(`<div class="kicker">${escHtml(text)}</div>`);
      return;
    }
    if (/^À propos de /i.test(text)) {
      const idx = text.indexOf(":");
      if (idx > 0) {
        bodyBlocks.push(
          `<p class="about"><strong>${escHtml(text.slice(0, idx + 1))}</strong>${escHtml(text.slice(idx + 1))}</p>`
        );
        return;
      }
    }
    // Premier paragraphe narratif long (chapô 5W) mis en encadré Fumée Chaud
    if (
      deliverable.kind === "communique" &&
      !bodyBlocks.some((b) => b.includes('class="lead-box"')) &&
      text.length > 90 &&
      !/^[A-ZÀ-ÖØ-Þ0-9\s«»—:'"\-(),]{12,}$/.test(text)
    ) {
      bodyBlocks.push(`<div class="lead-box">${escHtml(text)}</div>`);
      return;
    }
    if (
      /^[A-ZÀ-ÖØ-Þ0-9\s«»—:'"\-(),\[\]]{12,}$/.test(text) &&
      !text.startsWith("http") &&
      text.length < 180
    ) {
      bodyBlocks.push(`<h1>${escHtml(text)}</h1>`);
      return;
    }
    bodyBlocks.push(`<p>${escHtml(text)}</p>`);
  };

  const flushBox = () => {
    if (boxLines.length === 0) return;
    bodyBlocks.push(`<div class="info-box">${boxLines.join("")}</div>`);
    boxLines = [];
    inHighlightedBox = false;
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      if (inHighlightedBox) flushBox();
      continue;
    }
    if (trimmed.startsWith("# ")) {
      flushParagraph();
      flushBox();
      bodyBlocks.push(`<h1>${escHtml(trimmed.slice(2))}</h1>`);
      continue;
    }
    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      flushParagraph();
      flushBox();
      bodyBlocks.push(`<h2>${escHtml(trimmed.replace(/^#{2,3}\s+/, ""))}</h2>`);
      continue;
    }
    if (/^(VISUELS\s*&|LIENS DIRECTS|INFORMATIONS PRATIQUES|RESSOURCES\s*&)/i.test(trimmed)) {
      flushParagraph();
      flushBox();
      inHighlightedBox = true;
      boxLines.push(`<div class="box-title">${escHtml(trimmed)}</div>`);
      continue;
    }
    if (/^[•\-]\s+/.test(trimmed)) {
      flushParagraph();
      const itemText = trimmed.replace(/^[•\-]\s+/, "");
      const formatted = escHtml(itemText).replace(
        /(https?:\/\/[^\s<&"]+)/g,
        '<a href="$1" target="_blank" rel="noreferrer">$1</a>'
      );
      if (inHighlightedBox) {
        boxLines.push(`<div class="box-item">• ${formatted}</div>`);
      } else {
        bodyBlocks.push(`<div class="bullet">• ${formatted}</div>`);
      }
      continue;
    }
    if (inHighlightedBox) {
      boxLines.push(`<div class="box-item">${escHtml(trimmed)}</div>`);
      continue;
    }
    paragraphBuf.push(trimmed);
  }
  flushParagraph();
  flushBox();

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(deliverable.title)} — The French Miller</title>
  <style>
    @page { size: A4 portrait; margin: 11mm 13mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Inter", "Segoe UI", Arial, sans-serif;
      color: #2D2D2D;
      background: #eceae4;
      font-size: 10.5pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      background: #111111; color: #ffffff;
      border-bottom: 3px solid #D4AF37;
      padding: 10px 22px; display: flex; justify-content: space-between; align-items: center;
      font-size: 12px;
    }
    .toolbar button {
      background: #D4AF37; color: #111111; border: 0;
      padding: 8px 15px; border-radius: 6px; font-weight: 700; cursor: pointer;
    }
    .sheet {
      max-width: 210mm; min-height: 274mm; margin: 18px auto;
      background: #FFFFFF; box-shadow: 0 10px 30px rgba(0,0,0,.14);
      overflow: hidden;
    }
    .header-band {
      background: #111111;
      border-bottom: 3px solid #D4AF37;
      padding: 14px 24px;
      display: flex; justify-content: space-between; align-items: center; gap: 18px;
      color: #ffffff;
    }
    .logo-wrap { padding: 4px; display: flex; align-items: center; gap: 14px; }
    .logo-wrap img { height: 54px; width: 54px; object-fit: contain; display: block; }
    .agency-name { font-size: 12px; font-weight: 800; letter-spacing: .1em; color: #D4AF37; text-transform: uppercase; }
    .agency-sub { font-size: 10px; color: #e5e7eb; margin-top: 2px; }
    .contact-block { text-align: right; font-size: 9pt; line-height: 1.4; color: #e5e7eb; }
    .contact-block strong { color: #D4AF37; }
    .content { padding: 18px 26px 20px; }
    .kicker { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: #B8860B; margin-bottom: 4px; }
    h1 { font-size: 16pt; line-height: 1.22; color: #181818; margin: 6px 0 12px; font-weight: 800; }
    h2 { font-size: 12pt; color: #B8860B; margin: 14px 0 6px; border-bottom: 1px solid #e7e2d8; padding-bottom: 3px; }
    p { margin: 0 0 9px; text-align: left; }
    p.about { font-size: 9pt; color: #444444; margin-top: 8px; }
    .lead-box {
      background: #F7F5F0; border-left: 3px solid #D4AF37;
      padding: 10px 14px; margin: 10px 0 12px; font-weight: 500; color: #181818;
    }
    .info-box {
      background: #F7F5F0; border-left: 3px solid #D4AF37;
      padding: 9px 13px; margin: 10px 0; font-size: 9.5pt;
    }
    .box-title { font-size: 8.5pt; font-weight: 800; color: #B8860B; text-transform: uppercase; letter-spacing: .05em; margin-bottom: 4px; }
    .box-item, .bullet { margin: 2px 0; }
    a { color: #B8860B; text-decoration: none; font-weight: 600; word-break: break-all; }
    .doc-foot {
      border-top: 1px solid #e5e0d5; margin-top: 14px; padding-top: 8px;
      display: flex; justify-content: space-between; font-size: 8pt; color: #666666;
    }
    @media print {
      body { background: #FFFFFF; }
      .toolbar { display: none; }
      .sheet { margin: 0; box-shadow: none; max-width: none; min-height: auto; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>Charte « Scène &amp; Lumière »</strong> · ${escHtml(deliverable.title)}</div>
    <button onclick="window.print()">Imprimer / Enregistrer en PDF (A4)</button>
  </div>
  <article class="sheet">
    <header class="header-band">
      <div class="logo-wrap">
        <img src="${TFM_GOLD_LOGO_DATA_URL}" alt="The French Miller" />
        <div>
          <div class="agency-name">The French Miller</div>
          <div class="agency-sub">Agence Digitale Rock &amp; Pro · Sésame Médiatique × Frappe Digitale</div>
        </div>
      </div>
      <div class="contact-block">
        <div><strong>Contact Presse :</strong> ${escHtml(campaign.pressContactName || "Erwan Meunier")}</div>
        <div>${escHtml(campaign.pressContactEmail || "www.thefrenchmiller.com")}${campaign.pressContactPhone ? ` · ${escHtml(campaign.pressContactPhone)}` : ""}</div>
        <div>https://www.thefrenchmiller.com/</div>
      </div>
    </header>
    <div class="content">
      ${bodyBlocks.join("\n      ")}
      <footer class="doc-foot">
        <span><strong>The French Miller</strong> | Agence Digitale Rock &amp; Pro — « À Chacun sa Lumière ! »</span>
        <span>${escHtml(campaign.projectName)}</span>
      </footer>
    </div>
  </article>
</body>
</html>`;
}

export function exportPressReportHtml(campaign: PressCampaign, contacts: PressContact[]): string {
  const m = computePressReportMetrics(campaign, contacts);
  const r = normalizeReport(campaign.report, campaign.type, campaign.targetDate);
  const periodLabel =
    r.periodStart || r.periodEnd
      ? `Du ${r.periodStart || "—"} au ${r.periodEnd || "—"}`
      : `Date clé : ${campaign.targetDate || "—"}`;
  const clicksRealized = r.referredClicks || (m.totalInteractions > 0 ? fmtNum(m.totalInteractions) : "—");
  const reachDisplay = r.uniqueVisitors || (m.totalReach > 0 ? fmtNum(m.totalReach) : "—");
  const quotes = campaign.clippings.filter((c) => c.quote);

  const circleRows =
    m.byCircle.length === 0
      ? `<tr><td colspan="4" class="muted">Aucune retombée enregistrée pour le moment.</td></tr>`
      : m.byCircle
          .map(
            (s) => `<tr>
        <td><strong>${escHtml(s.circle)}</strong></td>
        <td class="num"><strong>${s.count}</strong></td>
        <td>${escHtml(s.formats.join(", ") || "—")}</td>
        <td class="num">${s.pos} / ${s.neu} / ${s.neg}</td>
      </tr>`
          )
          .join("");

  const clippingRows =
    campaign.clippings.length === 0
      ? `<tr><td colspan="9" class="muted">Aucune retombée enregistrée pour le moment.</td></tr>`
      : campaign.clippings
          .map((cl) => {
            const toneClass =
              cl.tone === "Positif" ? "badge-pos" : cl.tone === "Négatif" ? "badge-neg" : "badge-neu";
            const metricsText =
              cl.reach || cl.interactions
                ? `${cl.reach ? `${fmtNum(cl.reach)} port.` : ""}${cl.reach && cl.interactions ? " · " : ""}${cl.interactions ? `${fmtNum(cl.interactions)} int.` : ""}`
                : "—";
            const linkHtml = cl.url
              ? /^https?:\/\//i.test(cl.url)
                ? `<a href="${escHtml(cl.url)}" target="_blank" rel="noreferrer">Ouvrir ↗</a>`
                : escHtml(cl.url)
              : "—";
            return `<tr>
              <td class="nowrap">${escHtml(cl.publishedAt || "—")}</td>
              <td><strong>${escHtml(cl.media)}</strong>${cl.spontaneous ? ' <span class="chip">Spont.</span>' : ""}</td>
              <td>${escHtml(cl.circle)}</td>
              <td>${escHtml(cl.format)}<div class="sub">${escHtml(cl.edition)}</div></td>
              <td>${escHtml(cl.title)}</td>
              <td><span class="badge ${toneClass}">${escHtml(cl.tone)}</span></td>
              <td>${escHtml(cl.visualUsed)}</td>
              <td>${escHtml((cl.keyMessages || []).join(", ") || "—")}</td>
              <td class="nowrap">${escHtml(metricsText)} · ${linkHtml}</td>
            </tr>`;
          })
          .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Bilan RP & Revue de Presse — ${escHtml(campaign.clientName || campaign.projectName)}</title>
  <style>
    :root {
      --bg: #111111;
      --ink-title: #181818;
      --gold: #D4AF37;
      --amber: #B8860B;
      --ink: #2D2D2D;
      --muted: #57534e;
      --line: #e5e0d5;
      --soft: #F7F5F0;
      --pos: #15803d;
      --neg: #b91c1c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif;
      color: var(--ink);
      background: #eceae4;
      line-height: 1.5;
      font-size: 13px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      background: var(--bg); color: #fff;
      padding: 10px 24px; display: flex; justify-content: space-between; align-items: center;
      border-bottom: 3px solid var(--gold);
    }
    .toolbar button {
      background: var(--gold); color: #111111; border: 0; padding: 8px 14px;
      border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px;
    }
    .page {
      max-width: 1040px; margin: 24px auto; background: #FFFFFF;
      border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,.12); overflow: hidden;
    }
    .hero-banner {
      background: #111111; color: #FFFFFF;
      border-bottom: 3px solid var(--gold);
      padding: 22px 34px; display: flex; justify-content: space-between; align-items: center; gap: 20px;
    }
    .hero-brand { display: flex; align-items: center; gap: 16px; }
    .hero-logo { height: 64px; width: 64px; object-fit: contain; flex-shrink: 0; }
    .brand { font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; color: var(--gold); font-weight: 800; }
    .hero-banner h1 { margin: 4px 0 6px; font-size: 22px; line-height: 1.2; color: #FFFFFF; }
    .hero-banner .meta { color: #d6d3d1; font-size: 12px; }
    .hero-banner .meta strong { color: #ffffff; }
    .page-body { padding: 26px 36px 34px; }
    .kpis {
      display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin: 4px 0 24px;
    }
    .kpi {
      background: var(--soft); border: 1px solid var(--line); border-top: 3px solid var(--gold);
      border-radius: 8px; padding: 12px 14px;
    }
    .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: var(--amber); font-weight: 700; }
    .kpi-val { font-size: 22px; font-weight: 800; color: var(--ink-title); margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: var(--muted); margin-top: 2px; }
    h2 { font-size: 15.5px; margin: 26px 0 10px; padding-bottom: 6px; border-bottom: 2px solid var(--line); color: var(--ink-title); }
    h3 { font-size: 12px; margin: 16px 0 8px; color: var(--amber); text-transform: uppercase; letter-spacing: .05em; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-size: 12px; }
    th, td { border-bottom: 1px solid var(--line); padding: 8px 8px; text-align: left; vertical-align: top; }
    th { background: #111111; font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; color: #FFFFFF; }
    tbody tr:nth-child(even) { background: #faf8f4; }
    .num { text-align: right; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .sub { font-size: 11px; color: var(--muted); }
    .muted { color: var(--muted); font-style: italic; }
    .box { background: var(--soft); border: 1px solid var(--line); border-left: 3px solid var(--gold); border-radius: 6px; padding: 12px 14px; margin: 10px 0; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 10px; font-weight: 700; }
    .badge-pos { background: #dcfce7; color: var(--pos); }
    .badge-neu { background: #e7e5e4; color: #2D2D2D; }
    .badge-neg { background: #fee2e2; color: var(--neg); }
    .chip { display: inline-block; background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; border-radius: 99px; padding: 1px 6px; font-size: 10px; font-weight: 700; }
    blockquote { margin: 8px 0; padding: 10px 14px; background: var(--soft); border-left: 3px solid var(--gold); border-radius: 6px; }
    blockquote footer { font-size: 11px; color: var(--amber); margin-top: 4px; font-weight: 700; }
    footer.doc-footer { margin-top: 30px; padding-top: 14px; border-top: 2px solid var(--gold); display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); }
    a { color: var(--amber); text-decoration: none; font-weight: 600; }
    @media print {
      body { background: #FFFFFF; }
      .toolbar { display: none; }
      .page { margin: 0; box-shadow: none; border-radius: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>Bilan RP &amp; Revue de Presse (Charte Scène &amp; Lumière)</strong> · ${escHtml(campaign.clientName || campaign.projectName)}</div>
    <button onclick="window.print()">Imprimer / Enregistrer en PDF</button>
  </div>
  <main class="page">
    <header class="hero-banner">
      <div class="hero-brand">
        <img src="${TFM_GOLD_LOGO_DATA_URL}" alt="The French Miller" class="hero-logo" />
        <div>
          <div class="brand">The French Miller · Agence Digitale Rock &amp; Pro</div>
          <h1>Bilan RP &amp; Revue de Presse — ${escHtml(campaign.clientName || campaign.projectName)}</h1>
          <div class="meta">
            <strong>Campagne :</strong> ${escHtml(campaign.projectName)}${campaign.city ? ` (${escHtml(campaign.city)})` : ""} ·
            <strong>Période :</strong> ${escHtml(periodLabel)} ·
            <strong>Format :</strong> ${escHtml(r.supportFormat)} ·
            <strong>Pôle :</strong> ${escHtml(r.pole)}
          </div>
        </div>
      </div>
      <div class="meta" style="text-align:right;flex-shrink:0;">
        <div><strong>Pilotage :</strong> ${escHtml(campaign.pressContactName)}</div>
        <div style="color:#D4AF37;font-weight:600;">Déclaration de Barcelone (sans EVP brute)</div>
      </div>
    </header>
    <div class="page-body">

    <section class="kpis">
      <div class="kpi">
        <div class="kpi-label">Ciblés (Outputs)</div>
        <div class="kpi-val">${m.pitchedCount}</div>
        <div class="kpi-sub">${r.targetContacts ? `Objectif : ${r.targetContacts}` : `Base : ${m.totalContacts}`}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Retombées</div>
        <div class="kpi-val">${m.totalClippings}</div>
        <div class="kpi-sub">${m.printCount} print · ${m.onlineCount} online</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Tonalité positive</div>
        <div class="kpi-val">${m.positivePct}%</div>
        <div class="kpi-sub">${m.positiveCount} pos · ${m.neutralCount} neu · ${m.negativeCount} nég</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Visuels officiels</div>
        <div class="kpi-val">${m.visualPct}%</div>
        <div class="kpi-sub">${m.withVisualCount}/${m.totalClippings} avec photo/pochette/vidéo</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Portée / Clics</div>
        <div class="kpi-val">${escHtml(reachDisplay)}</div>
        <div class="kpi-sub">Clics : ${escHtml(clicksRealized)}</div>
      </div>
    </section>

    <h2>1. Synthèse stratégique & atteinte des objectifs</h2>
    <div class="box">${escHtml(r.executiveSummary || `${m.totalClippings} retombée(s) validée(s) suite à ${m.pitchedCount} média(s)/créateur(s) contacté(s), avec ${m.positivePct} % de tonalité positive et ${m.visualPct} % de reprise des visuels officiels.`)}</div>
    <div class="grid2">
      <div><strong>Objectif 1 (Notoriété / Cibles) :</strong> ${escHtml(r.objective1 || "—")}</div>
      <div><strong>Objectif 2 (Messages clés) :</strong> ${escHtml(r.objective2 || "—")}</div>
      <div><strong>Objectif 3 (Impact / Conversion) :</strong> ${escHtml(r.objective3 || "—")}</div>
      <div><strong>Signaux business :</strong> ${escHtml(r.businessSignals || r.targetBusinessGoal || "—")}</div>
    </div>

    <h2>2. Répartition par cercle médiatique, messages clés & visuels</h2>
    <table>
      <thead>
        <tr><th>Cercle / Type de support</th><th class="num">Retombées</th><th>Formats dominants</th><th class="num">Pos / Neu / Nég</th></tr>
      </thead>
      <tbody>
        ${circleRows}
        <tr><td><strong>TOTAL</strong></td><td class="num"><strong>${m.totalClippings}</strong></td><td>—</td><td class="num"><strong>${m.positiveCount} / ${m.neutralCount} / ${m.negativeCount}</strong></td></tr>
      </tbody>
    </table>

    <div class="grid2">
      <div class="box">
        <strong>Reprise des messages clés</strong>
        <div>M1 (${m.keyMessageCounts.M1.count} · ${m.keyMessageCounts.M1.pct}%) : ${escHtml(r.keyMessage1 || "Non défini")}</div>
        <div>M2 (${m.keyMessageCounts.M2.count} · ${m.keyMessageCounts.M2.pct}%) : ${escHtml(r.keyMessage2 || "Non défini")}</div>
        <div>M3 (${m.keyMessageCounts.M3.count} · ${m.keyMessageCounts.M3.pct}%) : ${escHtml(r.keyMessage3 || "Non défini")}</div>
      </div>
      <div class="box">
        <strong>Exposition visuelle & gestion des images</strong>
        <div>Visuels officiels repris : <strong>${m.withVisualCount}/${m.totalClippings} (${m.visualPct}%)</strong> vs ${m.textOnlyCount} texte(s) seul(s).</div>
        <div>${escHtml(r.editorialLayoutNotes || "Photos presse JPEG Print & Web mises à disposition dans l'EPK.")}</div>
      </div>
    </div>

    <h2>3. Revue de presse détaillée (Tear Sheets & Liens)</h2>
    <table>
      <thead>
        <tr><th>Date</th><th>Média</th><th>Cercle</th><th>Format</th><th>Titre / Angle</th><th>Ton</th><th>Visuel</th><th>Msg</th><th>Métriques / Lien</th></tr>
      </thead>
      <tbody>${clippingRows}</tbody>
    </table>

    ${
      quotes.length > 0
        ? `<h3>Morceaux choisis & citations presse (prêts pour l'EPK)</h3>${quotes
            .map((q) => `<blockquote>« ${escHtml(q.quote)} »<footer>— ${escHtml(q.media)}, ${escHtml(q.publishedAt || "—")}</footer></blockquote>`)
            .join("")}`
        : ""
    }

    <div class="grid2">
      <div>
        <h3>Contrôle Print & Reprises spontanées</h3>
        <div><strong>Print vs Online :</strong> ${escHtml(r.printCheckNotes || `${m.printCount} print / ${m.onlineCount} online`)}</div>
        <div><strong>Reprises spontanées :</strong> ${escHtml(r.spontaneousNotes || `${m.spontaneousCount} retombée(s) spontanée(s)`)}</div>
      </div>
      <div>
        <h3>Archivage visuel & exploitation sociale</h3>
        <div><strong>Archive Tear Sheets :</strong> ${escHtml(r.tearSheetsArchiveUrl || "—")}</div>
        <div><strong>Logos médias EPK :</strong> ${escHtml(r.mediaLogosForEpk || "—")}</div>
        <div><strong>Réutilisation réseaux :</strong> ${escHtml(r.socialReuseNotes || "—")}</div>
      </div>
    </div>

    <h2>4. Impact digital, médias sociaux & visibilité IA (GEO)</h2>
    <div class="grid2">
      <table>
        <thead><tr><th>Indicateur digital</th><th>Valeur</th></tr></thead>
        <tbody>
          <tr><td>Visiteurs uniques / Portée</td><td><strong>${escHtml(reachDisplay)}</strong> ${r.visitorsTrend ? `(${escHtml(r.visitorsTrend)})` : ""}</td></tr>
          <tr><td>Clics référés (EPK / écoutes / billets)</td><td><strong>${escHtml(clicksRealized)}</strong></td></tr>
          <tr><td>Taux de clics (CTR)</td><td>${escHtml(r.ctrPct || "—")}</td></tr>
          <tr><td>Taux de rebond</td><td>${escHtml(r.bounceRatePct || "—")}</td></tr>
          <tr><td>Taux de conversion (CONV)</td><td>${escHtml(r.conversionRatePct || "—")}</td></tr>
          <tr><td>Engagement formats courts</td><td>${escHtml(r.shortVideoEngagement || "—")}</td></tr>
        </tbody>
      </table>
      <div class="box">
        <strong>Empreinte moteurs IA (GEO)</strong>
        <div><strong>Statut :</strong> ${escHtml(r.geoPresenceStatus)}</div>
        <div><strong>Requêtes testées :</strong> ${escHtml(r.geoQueries || "—")}</div>
        <div><strong>Sources d'autorité :</strong> ${escHtml(r.geoAuthoritySources || "—")}</div>
        ${r.geoPresenceNotes ? `<div><strong>Notes :</strong> ${escHtml(r.geoPresenceNotes)}</div>` : ""}
      </div>
    </div>

    <h2>5. Veille, signaux faibles et e-réputation</h2>
    <div class="box">
      <div><strong>Tonalité des échanges communautaires :</strong> ${escHtml(r.communityToneNotes || "Non renseigné.")}</div>
      <div><strong>Temps de réponse &amp; modération (SLA &lt; 48h neutre/pos · &lt; 12h question · &lt; 1h plainte/crise/troll) :</strong> ${escHtml(r.moderationSlaNotes || "Non renseigné.")}</div>
      <div><strong>Signaux faibles ou sujets sensibles :</strong> ${escHtml(r.weakSignalsNotes || "Aucun signal sensible.")}</div>
    </div>

    <h2>6. Transparence méthodologique (Principe 7 Barcelone) &amp; retour d'expérience</h2>
    <div class="grid2">
      <div>
        <div><strong>Périmètre &amp; méthode de collecte :</strong> ${escHtml(r.methodologyScope || "Veille manuelle + alertes + vérification print locale + analytics")}</div>
        <div><strong>Limites éventuelles de la mesure :</strong> ${escHtml(r.measurementLimits || "—")}</div>
      </div>
      <div>
        <div><strong>Ce qui a le mieux fonctionné :</strong> ${escHtml(r.whatWorkedBest || "—")}</div>
        <div><strong>Relances J+15/J+30 :</strong> ${escHtml(r.nextStepsFollowup || "—")}</div>
        <div><strong>Mise à jour EPK :</strong> ${escHtml(r.nextStepsEpk || "—")}</div>
        <div><strong>Recyclage contenus (Reels / TikTok / Shorts) :</strong> ${escHtml(r.nextStepsRecycle || "—")}</div>
      </div>
    </div>

    <footer class="doc-footer">
      <div><strong>The French Miller | Agence Digitale Rock &amp; Pro</strong> — https://www.thefrenchmiller.com/</div>
      <div><em>« À Chacun sa Lumière ! »</em></div>
    </footer>
    </div>
  </main>
</body>
</html>`;
}

// --- Emailing RP (personnalisation variables, extraction multi-emails, comptes & journalisation) ---
export function extractContactEmails(rawEmail?: string): { primary: string; secondary: string[] } {
  const parts = String(rawEmail || "")
    .split(/[/;,]+/)
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
  const unique = Array.from(new Set(parts.map((e) => e.toLowerCase())));
  return {
    primary: unique[0] || "",
    secondary: unique.slice(1),
  };
}

export function extractContactFirstName(rawName?: string): string {
  const cleaned = String(rawName || "").trim();
  if (!cleaned) return "l'équipe";
  const firstSegment = cleaned.split(/[/,&]+/)[0].trim();
  if (/^(equipe|équipe|redaction|rédaction|pole|pôle|service|contact|programmation|bureau)/i.test(firstSegment)) {
    return "l'équipe";
  }
  const firstWord = firstSegment.split(/\s+/)[0] || "";
  return firstWord || "l'équipe";
}

export function renderPressEmailTemplate(
  template: string,
  campaign: PressCampaign,
  contact: PressContact
): string {
  const map: Record<string, string> = {
    "{media}": contact.media || "",
    "{contact}": contact.name || contact.media || "",
    "{prenom}": extractContactFirstName(contact.name),
    "{categorie}": contact.category || contact.circle || "",
    "{cercle}": contact.circle || "",
    "{support}": contact.support || "",
    "{projet}": campaign.projectName || campaign.clientName || "",
    "{client}": campaign.clientName || campaign.projectName || "",
    "{ville}": campaign.city || "",
    "{date}": campaign.targetDate || "",
    "{epk}": campaign.epkUrl || "",
    "{ecoute}": campaign.listeningUrl || "",
    "{signature}":
      campaign.pressContactName ||
      "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro",
  };
  let out = String(template || "");
  for (const [token, val] of Object.entries(map)) {
    out = out.split(token).join(val);
  }
  return out;
}

export interface PressEmailAccountInfo {
  id: PressEmailAccount;
  label: string;
  address: string;
  configured: boolean;
}

export function getConfiguredPressEmailAccounts(): PressEmailAccountInfo[] {
  return [
    {
      id: "thefrenchmiller",
      label: "The French Miller",
      address: process.env.EMAIL_USER || "",
      configured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD && (process.env.EMAIL_HOST || process.env.SMTP_HOST)),
    },
    {
      id: "wearerockmetal",
      label: "We Are Rock Metal",
      address: process.env.EMAIL_USER_WRM || "",
      configured: Boolean(process.env.EMAIL_USER_WRM && process.env.EMAIL_PASSWORD_WRM && (process.env.EMAIL_HOST_WRM || process.env.SMTP_HOST_WRM)),
    },
    {
      id: "yahoo",
      label: "Yahoo",
      address: process.env.EMAIL_USER_YAHOO || "",
      configured: Boolean(process.env.EMAIL_USER_YAHOO && process.env.EMAIL_PASSWORD_YAHOO && (process.env.EMAIL_HOST_YAHOO || process.env.SMTP_HOST_YAHOO)),
    },
  ];
}

export function recordPressEmailBatch(
  campaignId: string,
  logs: PressEmailLog[],
  statusUpdates: Record<string, PitchStatus>,
  trackingUpdates: Record<string, Partial<PressContactTracking>> = {}
): PressStore {
  const store = readPressStore();
  const idx = store.campaigns.findIndex((c) => c.id === campaignId);
  if (idx < 0) throw new Error("Campagne RP introuvable.");
  const camp = store.campaigns[idx];
  const nextTracking: Record<string, PressContactTracking> = { ...(camp.contactTracking || {}) };
  for (const [cid, patch] of Object.entries(trackingUpdates)) {
    nextTracking[cid] = normalizeContactTracking({ ...(nextTracking[cid] || {}), ...patch });
  }
  const updated: PressCampaign = {
    ...camp,
    pitchStatuses: { ...camp.pitchStatuses, ...statusUpdates },
    contactTracking: nextTracking,
    emailLogs: [...logs, ...(camp.emailLogs || [])].slice(0, 500),
    updatedAt: new Date().toISOString(),
  };
  const campaigns = [...store.campaigns];
  campaigns[idx] = updated;
  return savePressStore({ ...store, campaigns });
}
