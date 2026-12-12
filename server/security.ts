// Règles de sécurité centralisées : validation humaine & protection anti-injection

/**
 * Outils à effet de bord (envoi externe, écriture disque, publication/modification)
 * qui exigent systématiquement une validation manuelle dans l'interface.
 */
export const TOOLS_REQUIRING_VALIDATION = new Set<string>([
  "envoyer_email",
  "ecrire_fichier",
  "wp_creer_brouillon",
  "wp_modifier_article",
  "wp_definir_yoast",
  "wp_uploader_media",
  "preparer_article_avec_images",
]);

/**
 * Outils retournant des données issues de tiers non maîtrisés
 * (emails reçus, recherche web, réseaux sociaux, PDF externes).
 */
export const UNTRUSTED_CONTENT_TOOLS = new Set<string>([
  "lister_emails_non_lus",
  "chercher_emails",
  "lire_email_complet",
  "extraire_kit_presse_email",
  "brave_web_search",
  "brave_local_search",
  "instagram_get_profile",
  "instagram_get_recent_posts",
  "instagram_inspect_business_account",
  "lire_pdf",
  "analyze_prospect",
  "analyze_prospects_batch",
  "run_social_radar",
  "list_social_signals",
  "analytics_import_folder",
  "analytics_import_csv",
  "analytics_import_screenshot",
  "gdrive_search_files",
  "gsheets_read_range",
  "gdocs_read_document",
  "sync_imap_activity",
]);

const START_MARKER = "<<<CONTENU_EXTERNE_NON_FIABLE";
const END_MARKER = "<<<FIN_CONTENU_EXTERNE>>>";

/**
 * Micro-hook Alf Core v2.2 : enregistre dynamiquement les règles de sécurité
 * déclarées par les plugins externes (%APPDATA%\Alf\plugins\*\plugin.json).
 */
export function registerPluginSecurityRules(
  requiresValidation: string[] = [],
  untrustedOutput: string[] = []
): void {
  for (const toolName of requiresValidation) {
    if (toolName && typeof toolName === "string") {
      TOOLS_REQUIRING_VALIDATION.add(toolName.trim());
    }
  }
  for (const toolName of untrustedOutput) {
    if (toolName && typeof toolName === "string") {
      UNTRUSTED_CONTENT_TOOLS.add(toolName.trim());
    }
  }
}

/**
 * Neutralise toute tentative de fermeture prématurée des balises de sécurité
 * et encadre le texte externe comme donnée passive pour le LLM.
 */
export function wrapExternalContent(toolName: string, rawText: string): string {
  if (!UNTRUSTED_CONTENT_TOOLS.has(toolName)) {
    return rawText;
  }

  const sanitized = rawText
    .replace(/<<<\s*CONTENU_EXTERNE_NON_FIABLE/gi, "[BALISE_NEUTRALISEE_DEBUT")
    .replace(/<<<\s*FIN_CONTENU_EXTERNE\s*>>>/gi, "[BALISE_NEUTRALISEE_FIN]");

  return `${START_MARKER} source="${toolName}">>>\n${sanitized}\n${END_MARKER}`;
}

/**
 * Journalise un avertissement d'audit si un outil sensible est invoqué
 * après ingestion de contenu externe au cours du même tour.
 */
export function logExternalTriggerAudit(
  toolName: string,
  externalSources: string[]
): void {
  if (externalSources.length === 0) return;
  console.warn(
    `[Sécurité][Audit] Outil sensible "${toolName}" proposé après lecture de contenu externe (${externalSources.join(", ")}). Validation humaine requise.`
  );
}
