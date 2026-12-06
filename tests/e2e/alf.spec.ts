import { test, expect } from "@playwright/test";

test.describe("Alf 2.1.1 — E2E Interface & ASUS Demo Mode", () => {
  test("1. Charge l'interface principale, les 6 modes et le badge Hardware/ASUS", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Alf 2.1.1", exact: true })).toBeVisible();
    await expect(page.getByText(/Mode Démo ASUS/i)).toBeVisible();

    // Vérifie la bascule de langue FR ↔ EN
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByText(/ASUS Demo Mode/i)).toBeVisible();
    await page.getByRole("button", { name: "FR", exact: true }).click();
    await expect(page.getByText(/Mode Démo ASUS/i)).toBeVisible();

    // Vérifie les 6 modes spécialisés
    for (const label of [
      "Général",
      "WARM-TV",
      "Prospection",
      "Suivi Dossiers",
      "Reporting",
      "Dev & Tech",
    ]) {
      await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
    }
  });

  test("2. Scénario Chat Reporting Client → carte Dashboard interactive dans le panneau Actions", async ({
    page,
  }) => {
    await page.goto("/");

    // Bascule sur le mode Reporting
    await page.getByRole("button", { name: "Reporting", exact: true }).click();

    const input = page.locator("textarea, input[type='text']").first();
    await input.fill("Fais le reporting mensuel de Studio Nova");
    await input.press("Enter");

    // Réponse consolidée attendue dans le chat
    await expect(page.getByText(/18 420 vues/i).first()).toBeVisible();
    // Carte Dashboard The French Miller dans le panneau d'actions à droite
    await expect(page.getByText(/Dashboard The French Miller prêt/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Ouvrir le Dashboard/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Google Sheet KPI cumulatif/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Bilan_Social_Media/i })).toBeVisible();
  });

  test("3. Hub Clients & Reporting → 4 onglets, Templates, Facturation A4 & lien Stripe", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Clients & Reporting/i }).click();

    await expect(page.getByText(/Espace Clients, Reporting & Facturation/i)).toBeVisible();
    await expect(page.getByText(/STUDIO NOVA \(Démo\)/i).first()).toBeVisible();
    await expect(page.getByText(/6 fichier\(s\) CSV détecté/i)).toBeVisible();

    // Onglet Com & Templates
    await page.getByRole("button", { name: /Com & Templates/i }).click();
    await expect(page.getByText(/Champ sémantique & Ton éditorial/i)).toBeVisible();
    await expect(page.getByText(/Templates récurrents pour ce client/i)).toBeVisible();

    // Onglet Facturation & lien Stripe
    await page.getByRole("button", { name: /Facturation/i }).click();
    await expect(page.getByText(/Paramètres de facturation mensuelle/i)).toBeVisible();
    await expect(page.locator("input[type='url']")).toHaveValue(
      "https://buy.stripe.com/demo-studio-nova"
    );

    // Onglet Fiche Client
    await page.getByRole("button", { name: /Fiche Client/i }).click();
    await expect(page.getByText(/Réseaux sociaux suivis/i)).toBeVisible();

    await page.getByRole("button", { name: /Fermer/i }).click();
  });

  test("4. Pipeline & Dossiers (CRM + Social Radar) + édition inline dossier", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Pipeline & Dossiers/i }).click();

    await expect(page.getByText(/Sonic Horizon/i).first()).toBeVisible();

    // Ouvre l'onglet Dossiers actifs et teste l'édition inline
    await page.getByRole("button", { name: /Dossiers actifs/i }).click();
    await page.getByRole("button", { name: /Modifier/i }).first().click();
    const clientInput = page.getByLabel("Nom du client");
    await clientInput.fill("Studio Nova Pro (Édité)");
    await page.getByRole("button", { name: /Enregistrer/i }).click();
    await expect(page.getByText(/Studio Nova Pro \(Édité\)/i).first()).toBeVisible();

    await page.getByRole("button", { name: /✕|Fermer/i }).first().click();
  });

  test("5. Paramètres IA → Diagnostic GPU/VRAM, Switch Local Ollama/vLLM et 8 voix Pocket TTS", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Paramètres IA/i }).click();

    await expect(page.getByText(/Diagnostic Hardware Local/i)).toBeVisible();
    await expect(page.getByText(/VRAM/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Local AI \(Ollama\/vLLM\)/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Neuronal/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /0 ms/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Tester/i })).toBeVisible();

    // Vérifie le sélecteur de voix Pocket TTS (Javert, Estelle, etc.)
    const voiceSelect = page.locator("select").filter({ hasText: /Javert/i });
    await expect(voiceSelect).toBeVisible();
    await voiceSelect.selectOption("javert");
    await expect(voiceSelect).toHaveValue("javert");

    await page.getByRole("button", { name: /Fermer/i }).click();
  });

  test("6. Modale Mémoire Persistante s'ouvre et affiche MEMOIRE_ALF.md", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Mémoire/i }).click();

    await expect(page.locator("textarea")).toBeVisible();
    await page.getByRole("button", { name: /Fermer/i }).click();
  });
});
