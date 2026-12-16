import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";

export type PressCircle = "Local" | "Spécialisé" | "National";
export type PressCampaignType = "musique" | "tournee" | "corporate";
export type PitchStatus = "À cibler" | "Brouillon" | "Pitché" | "Relancé" | "Intéressé" | "Publié" | "Décliné";

export interface PressContact {
  id: string;
  name: string;
  media: string;
  role: string;
  circle: PressCircle;
  specialty: string;
  city: string;
  email: string;
  website: string;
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
  format: "Article" | "Interview" | "Radio" | "Playlist" | "Vidéo / Social" | "Brève";
  url: string;
  publishedAt: string;
  quote: string;
  tone: "Positif" | "Neutre" | "Sensible";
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
  pitchStatuses: Record<string, PitchStatus>;
  deliverables: PressDeliverable[];
  clippings: PressClipping[];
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

export function readPressStore(): PressStore {
  const p = getPressStorePath();
  if (!existsSync(p)) return { contacts: [], campaigns: [] };
  try {
    const parsed = JSON.parse(readFileSync(p, "utf-8")) as Partial<PressStore>;
    return {
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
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
          { offset: 30, label: "J+30", title: "Revue de presse, Tear Sheets & bilan", detail: "Collecte des retombées, citations sourcées, bilan client 3 niveaux (éditorial, audience, GEO)." },
        ]
      : type === "tournee"
        ? [
            { offset: -90, label: "J-90", title: "Annonce tournée & presse spécialisée", detail: "Communiqué d'annonce de tournée + visuels scénographie + liens billetterie." },
            { offset: -45, label: "J-45", title: "Ciblage hyperlocal par ville étape", detail: "PQR, radios locales, agendas culturels, fanzines locaux avec angle ancrage territorial." },
            { offset: -21, label: "J-21", title: "Relances interviews & accréditations", detail: "Proposer interviews téléphone/visio, captations live et accréditations photo/presse." },
            { offset: -7, label: "J-7", title: "Dernier rappel agendas & réseaux locaux", detail: "Rappel court (< 6 lignes) avec infos pratiques, horaire, première partie et billetterie." },
            { offset: 0, label: "Jour J", title: "Accueil presse & couverture live", detail: "Liste accréditations à l'entrée, captation extraits et relais stories/réseaux." },
            { offset: 14, label: "J+14", title: "Live reports & revue de presse", detail: "Partage des chroniques/photos live, archivage Tear Sheets et remerciements rédactions." },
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
        "Liens directs vers les ressources ci-dessous (zéro pièce jointe lourde).",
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
        "## 3. Visuels HD libres de droits",
        `- **Dossier Photos Presse :** ${epk}`,
        "- Portraits verticaux (300 DPI + crédit photo obligatoire)",
        "- Formats paysage (presse écrite & bannières web)",
        "- Pochette HD & logo vectoriel (PNG transparent / SVG)",
        "",
        "## 4. Preuves éditoriales (Tear Sheets) & Chiffres vérifiés",
        "- « [Citation presse sourcée] » — *[Nom du média]*",
        "- Chiffres : [Streams, capacité salles, dates, clients]",
        "",
        "## 5. Crédits & Contact Presse",
        `- **Contact :** ${contactName}`,
        `- **Email :** ${contactEmail} | **Tél :** ${contactPhone} | **Web :** https://www.thefrenchmiller.com/`,
      ].join("\n"),
    };
  }

  // kind === "communique" (3 modèles The French Miller)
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
        `• EPK, captation live & photos HD libres de droits : ${epk}`,
        "• Billetterie : [URL]",
        "",
        `À propos de ${proj} : [Bio courte orientée scène en 3 lignes à la 3e personne].`,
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
        `• Dossier de présentation & visuels HD : ${epk}`,
        `• Demandes d'entretien : ${contactEmail} | ${contactPhone}`,
        "",
        `À propos de ${proj} : [Présentation factuelle en 3 lignes à la 3e personne].`,
        "À propos de The French Miller : Agence Digitale Rock & Pro fondée par Erwan Meunier — Stratégie digitale, création de contenu et relations médias (www.thefrenchmiller.com).",
      ].join("\n"),
    };
  }

  // Default: Modèle 1 Sortie Musicale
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
      "• Clip officiel / Vidéo : [URL YouTube]",
      `• EPK & Photos HD libres de droits : ${epk}`,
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
      warnings.push(`Communiqué long (${words} mots) — règle d'or : 1 page maximum (~350-450 mots).`);
    } else if (words >= 80) {
      okChecks.push(`Format 1 page respecté (${words} mots).`);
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

export function upsertPressContact(input: Partial<PressContact>): PressStore {
  const store = readPressStore();
  const name = String(input.name || "").trim();
  const media = String(input.media || "").trim();
  if (!name && !media) throw new Error("Indique au moins le nom du contact ou du média.");
  const id = String(input.id || "").trim() || `pc-${randomUUID().slice(0, 8)}`;
  const idx = store.contacts.findIndex((c) => c.id === id);
  const existing = idx >= 0 ? store.contacts[idx] : null;
  const contact: PressContact = {
    id,
    name: name || existing?.name || "",
    media: media || existing?.media || "",
    role: input.role !== undefined ? String(input.role).trim() : existing?.role || "Journaliste / Rédacteur",
    circle: (["Local", "Spécialisé", "National"].includes(String(input.circle)) ? input.circle : existing?.circle || "Spécialisé") as PressCircle,
    specialty: input.specialty !== undefined ? String(input.specialty).trim() : existing?.specialty || "",
    city: input.city !== undefined ? String(input.city).trim() : existing?.city || "",
    email: input.email !== undefined ? String(input.email).trim() : existing?.email || "",
    website: input.website !== undefined ? String(input.website).trim() : existing?.website || "",
    socialUrl: input.socialUrl !== undefined ? String(input.socialUrl).trim() : existing?.socialUrl || "",
    notes: input.notes !== undefined ? String(input.notes).trim() : existing?.notes || "",
    updatedAt: new Date().toISOString(),
  };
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
  const type = (["musique", "tournee", "corporate"].includes(String(input.type)) ? input.type : existing?.type || "musique") as PressCampaignType;
  const targetDate = input.targetDate !== undefined ? String(input.targetDate) : existing?.targetDate || shiftDateIso("", 60);

  const campaign: PressCampaign = {
    id,
    clientName: clientName || existing?.clientName || projectName,
    projectName: projectName || existing?.projectName || clientName,
    type,
    targetDate,
    city: input.city !== undefined ? String(input.city).trim() : existing?.city || "",
    epkUrl: input.epkUrl !== undefined ? String(input.epkUrl).trim() : existing?.epkUrl || "",
    listeningUrl: input.listeningUrl !== undefined ? String(input.listeningUrl).trim() : existing?.listeningUrl || "",
    pressContactName: input.pressContactName !== undefined ? String(input.pressContactName).trim() : existing?.pressContactName || "Erwan Meunier — The French Miller | Agence Digitale Rock & Pro",
    pressContactEmail: input.pressContactEmail !== undefined ? String(input.pressContactEmail).trim() : existing?.pressContactEmail || "",
    pressContactPhone: input.pressContactPhone !== undefined ? String(input.pressContactPhone).trim() : existing?.pressContactPhone || "",
    milestones: Array.isArray(input.milestones)
      ? input.milestones
      : existing?.milestones || buildRetroplanning(targetDate, type),
    pitchStatuses: input.pitchStatuses || existing?.pitchStatuses || {},
    deliverables: Array.isArray(input.deliverables) ? input.deliverables : existing?.deliverables || [],
    clippings: Array.isArray(input.clippings) ? input.clippings : existing?.clippings || [],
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

export function exportPressReportMarkdown(campaign: PressCampaign, contacts: PressContact[]): string {
  const pitchedCount = Object.values(campaign.pitchStatuses).filter((s) => s !== "À cibler").length;
  const lines = [
    `# Bilan Relations Presse — ${campaign.projectName}`,
    "",
    `- **Client :** ${campaign.clientName}`,
    `- **Type :** ${campaign.type} | **Date clé :** ${campaign.targetDate} | **Ville :** ${campaign.city || "—"}`,
    `- **Contacts sollicités :** ${pitchedCount} / ${contacts.length} | **Retombées publiées :** ${campaign.clippings.length}`,
    `- **EPK :** ${campaign.epkUrl || "—"} | **Écoute / Dossier :** ${campaign.listeningUrl || "—"}`,
    "",
    "## Rétroplanning",
    ...campaign.milestones.map((m) => `- [${m.done ? "x" : " "}] **${m.offsetLabel}** (${m.date}) — ${m.title}`),
    "",
    "## Revue de presse & Retombées (Tear Sheets)",
    ...(campaign.clippings.length === 0
      ? ["_Aucune retombée enregistrée pour le moment._"]
      : campaign.clippings.map(
          (cl) =>
            `- **${cl.media}** (${cl.circle} · ${cl.format} · ${cl.publishedAt || "—"} · ${cl.tone}) — [${cl.title}](${cl.url || "#"})${cl.quote ? `\n  > « ${cl.quote} »` : ""}`
        )),
    "",
  ];
  return lines.join("\n");
}
