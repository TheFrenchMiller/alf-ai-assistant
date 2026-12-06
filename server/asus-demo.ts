/**
 * Données et rendus 100 % fictifs pour le Mode Démonstration ASUS Agent Computer Challenge.
 * Permet au jury d'explorer TOUTES les interfaces d'Alf v2.1 (Chat, Reporting Clients,
 * Dashboards SVG, Facturation A4, CRM & Social Radar) en 1 clic, hors-ligne et sans clé API.
 */

export function getDemoClientsHubResponse(port: number) {
  return {
    clients_root: "DEMO://Workspace/01_CLIENTS_EN_COURS",
    agency_billing: {
      company_name: "Alf Demo Studio",
      owner_name: "Alex Mercer",
      phone: "+33 6 00 00 00 00",
      email: "studio@alf-demo.local",
      website: "www.alf-demo.local",
      address: "42 Avenue de l'Innovation\n75011 Paris",
      siret: "00000000000042",
      iban: "FR76 0000 0000 0000 0000 0000 042",
      bic: "DEMOFRAXXXX",
      default_payment_link: "https://buy.stripe.com/demo-link",
      vat_exemption_notice: "TVA non applicable, article 293B du code général des impôts",
      next_invoice_seq: 112,
    },
    clients: [
      {
        folder_name: "STUDIO_NOVA_DEMO",
        display_name: "STUDIO NOVA (Démo)",
        sector: "Label Musical Indépendant & Live",
        platforms: ["instagram", "facebook", "youtube"],
        followers: { instagram: 4280, facebook: 2910, youtube: 1640 },
        notes:
          "Client fictif de démonstration ASUS : sortie d'album prévue le mois prochain, focus sur les Reels et la conversion streaming.",
        semantic_field: {
          tone: "Authentique, cinématographique et direct (bilingue FR/EN)",
          keywords: "live sessions, analog synth, coulisses studio, vinyle édition limitée",
          avoid: "jargon corporate, promesses marketing creuses",
        },
        communication: {
          contact_name: "Clara Vance",
          contact_email: "clara@studionova.demo",
          contact_phone: "+33 6 12 34 56 78",
          preferred_channel: "Email",
          cadence: "Mensuel (1er lundi)",
        },
        templates: [
          {
            id: "demo-tpl-1",
            name: "Email d'envoi du Bilan Mensuel",
            channel: "email",
            structure:
              "Objet : Bilan Social Media [Mois] — Studio Nova\n1. 3 chiffres clés sans jargon\n2. Top contenu du mois\n3. 3 priorités du mois prochain + liens Dashboard & Google Doc",
          },
          {
            id: "demo-tpl-2",
            name: "Légende Reel Instagram (Hook + CTA)",
            channel: "instagram",
            structure:
              "1. Hook visuel/audio dans la 1re phrase\n2. Anecdote studio en 2 lignes\n3. CTA vers Spotify / Bandcamp + 6 hashtags niche",
          },
        ],
        billing: {
          monthly_amount_ht: 450,
          vat_rate: 0,
          service_label: "Accompagnement Social Media, Production Reels & Reporting Mensuel",
          issue_day: 1,
          payment_terms: "30 jours",
          billing_email: "compta@studionova.demo",
          client_legal_name: "Studio Nova SAS (Démo)",
          client_address: "18 Rue des Ondes\n69001 Lyon",
          client_siret: "123 456 789 00012",
          client_number: "01",
          payment_link: "https://buy.stripe.com/demo-studio-nova",
          auto_billing_enabled: true,
          last_invoiced_period: "2026-10",
        },
        reporting_dir: "DEMO://STUDIO_NOVA_DEMO/03_REPORTING_ANALYTICS",
        admin_dir: "DEMO://STUDIO_NOVA_DEMO/01_ADMIN_&_FINANCE",
        reporting_dir_exists: true,
        pending_csv_count: 6,
        pending_csv_files: [
          "Vues.csv",
          "Couverture.csv",
          "Interactions.csv",
          "Followers en plus.csv",
          "Vues (1).csv",
          "Publications_Nov_2026.csv",
        ],
        monthly_folders: ["2026-11 - Novembre 2026", "2026-10 - Octobre 2026"],
        billing_due: true,
        invoices: [
          {
            filename: "FACTURE_2026-11_111_STUDIO_NOVA_DEMO.html",
            file_path: "DEMO://STUDIO_NOVA_DEMO/01_ADMIN_&_FINANCE/FACTURE_2026-11_111_STUDIO_NOVA_DEMO.html",
            created_at: "2026-11",
            preview_url: `http://localhost:${port}/reporting/invoice/view?demo=1`,
          },
        ],
        reports: [
          {
            id: 9901,
            period: "2026-11",
            title: "Reporting STUDIO NOVA — Novembre 2026 (Démo ASUS)",
            preview_url: `http://localhost:${port}/reports/view/9901`,
            created_at: new Date().toISOString(),
          },
        ],
      },
      {
        folder_name: "ATELIER_KINETIC_DEMO",
        display_name: "ATELIER KINETIC (Démo)",
        sector: "Motion Design & 3D",
        platforms: ["instagram", "tiktok"],
        followers: { instagram: 8120, tiktok: 14500 },
        notes: "Studio motion design B2B — objectif leads agences & visibilité showreel.",
        semantic_field: {
          tone: "Créatif, précis et orienté craft visuel",
          keywords: "motion design, 3D temps réel, shader, direction artistique",
          avoid: "buzzwords IA génériques",
        },
        communication: {
          contact_name: "Lucas Moreau",
          contact_email: "lucas@kinetic.demo",
          contact_phone: "",
          preferred_channel: "Discord",
          cadence: "Bi-mensuel",
        },
        templates: [],
        billing: {
          monthly_amount_ht: 650,
          vat_rate: 20,
          service_label: "Direction Éditoriale & Reporting Mensuel",
          issue_day: 5,
          payment_terms: "30 jours",
          billing_email: "finance@kinetic.demo",
          client_legal_name: "Atelier Kinetic SARL (Démo)",
          client_address: "9 Quai de la Création\n44200 Nantes",
          client_siret: "987 654 321 00045",
          client_number: "02",
          payment_link: "",
          auto_billing_enabled: false,
          last_invoiced_period: "2026-11",
        },
        reporting_dir: "DEMO://ATELIER_KINETIC_DEMO/03_REPORTING_ANALYTICS",
        admin_dir: "DEMO://ATELIER_KINETIC_DEMO/01_ADMIN_&_FINANCE",
        reporting_dir_exists: true,
        pending_csv_count: 0,
        pending_csv_files: [],
        monthly_folders: ["2026-11 - Novembre 2026"],
        billing_due: false,
        invoices: [],
        reports: [],
      },
    ],
  };
}

export function getDemoDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Reporting Social Media — STUDIO NOVA (Démo ASUS) | Alf 2.1</title>
  <style>
    body { background: #0a030d; color: #f8fafc; font-family: "Segoe UI", system-ui, sans-serif; padding: 32px 20px; }
    .wrap { max-width: 980px; margin: 0 auto; }
    .eyebrow { color: #f59e0b; font-size: 11px; letter-spacing: 0.16em; font-weight: 800; text-transform: uppercase; }
    h1 { font-size: 28px; margin: 6px 0 18px; }
    h1 span { color: #c265d6; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 24px; }
    .card { background: #14081a; border: 1px solid #3b1a40; border-radius: 12px; padding: 18px; }
    .lbl { font-size: 11px; text-transform: uppercase; color: #b4a3c4; }
    .val { font-size: 28px; font-weight: 800; margin: 6px 0; }
    .delta { display: inline-block; font-size: 11px; padding: 3px 8px; border-radius: 999px; background: rgba(16,185,129,0.16); color: #34d399; font-weight: 600; }
    .summary { background: linear-gradient(135deg, #1d0b26, #14081a); border: 1px solid #712882; border-radius: 12px; padding: 20px; margin-bottom: 20px; line-height: 1.6; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    ul { padding-left: 18px; margin-top: 10px; line-height: 1.7; font-size: 14px; color: #e2d9f3; }
    .btn { float: right; background: #712882; color: #fff; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
    @media print { .btn { display: none; } }
  </style>
</head>
<body>
  <div class="wrap">
    <button class="btn" onclick="window.print()">🖨 Exporter en PDF</button>
    <div class="eyebrow">⚡ ALF 2.1 · ASUS AGENT COMPUTER CHALLENGE DEMO</div>
    <h1>STUDIO NOVA — <span>Novembre 2026</span></h1>
    <div class="kpis">
      <div class="card"><div class="lbl">Portée &amp; Vues</div><div class="val">18 420</div><span class="delta">▲ +34.2% vs M-1</span></div>
      <div class="card"><div class="lbl">Communauté Totale</div><div class="val">8 830</div><span class="delta">+142 abonnés</span></div>
      <div class="card"><div class="lbl">Interactions</div><div class="val">1 190</div><span class="delta">▲ +41.8% vs M-1</span></div>
      <div class="card"><div class="lbl">Engagement Moyen</div><div class="val" style="color:#f59e0b">6.46%</div><span class="delta">▲ +1.12 pts</span></div>
    </div>
    <div class="summary">
      <strong style="color:#f59e0b;">L'essentiel du mois en clair :</strong><br/>
      En novembre 2026, Studio Nova franchit un cap organique avec 18 420 vues cumulées (+34,2 %) et 142 nouveaux abonnés acquis sans publicité. Les Reels coulisses studio sur Instagram concentrent 71 % de l'engagement avec un taux record de 6,46 %.
    </div>
    <div class="grid2">
      <div class="card"><strong style="color:#34d399;">✅ Ce qui a cartonné</strong><ul><li>Reel « Session Analog Synth » : 6 420 vues et 410 interactions.</li><li>Carrousel vinyle édition limitée : 84 enregistrements qualifiés.</li><li>Croissance 100 % organique sur 3 plateformes consolidées localement.</li></ul></div>
      <div class="card"><strong style="color:#f59e0b;">🚀 3 Priorités du mois suivant</strong><ul><li>Décliner le format Live Session en série hebdomadaire de 30 secondes.</li><li>Ajouter un lien Smartlink direct en fin de légende pour convertir les visites profil.</li><li>Répliquer les carrousels storytelling sur Facebook pour remonter la portée.</li></ul></div>
    </div>
  </div>
</body>
</html>`;
}

export function getDemoInvoiceHtml(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>Facture #111 — STUDIO NOVA (Démo ASUS)</title>
  <style>
    body { font-family: "Segoe UI", Arial, sans-serif; background: #efedf4; padding: 24px; color: #351c75; }
    .page { max-width: 780px; margin: 0 auto; background: #fff; padding: 48px; box-shadow: 0 12px 36px rgba(53,28,117,0.14); }
    .top { display: flex; justify-content: space-between; margin-bottom: 42px; }
    .title { font-size: 38px; font-weight: 900; color: #674ea7; letter-spacing: 0.1em; }
    .num { font-size: 20px; font-weight: 800; color: #674ea7; margin-top: 6px; }
    .brand { text-align: right; color: #f48a32; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; margin: 24px 0 40px; }
    th { color: #f48a32; text-transform: uppercase; font-size: 12px; padding: 12px; border-right: 1px solid #f48a32; }
    th:last-child { border-right: none; }
    td { padding: 16px 12px; text-align: center; color: #4b3687; }
    td:first-child { text-align: left; }
    .bottom { display: grid; grid-template-columns: 1fr 1.2fr 1fr; gap: 16px; color: #f48a32; font-size: 12px; font-weight: 600; border-top: 2px solid #f48a32; padding-top: 20px; }
    .pay-btn { display: inline-block; margin-top: 10px; background: #674ea7; color: #fff; padding: 7px 14px; border-radius: 6px; text-decoration: none; font-size: 11px; }
  </style>
</head>
<body>
  <div class="page">
    <div class="top">
      <div><div class="title">FACTURE</div><div class="num">#111 (MODE DÉMO ASUS)</div><div style="margin-top:8px;font-size:13px;">Date : 01/12/2026 · Échéance : 31/12/2026</div></div>
      <div class="brand"><div style="font-size:22px;">ALF DEMO STUDIO</div><div style="font-size:11px;">DIGITAL CONSULTANT</div></div>
    </div>
    <table>
      <thead><tr><th>PRESTATION</th><th>QUANTITÉ</th><th>PRIX UNITAIRE</th><th>TOTAL</th></tr></thead>
      <tbody><tr><td><strong>Accompagnement Social Media &amp; Reporting Mensuel</strong><br/><small style="color:#8e7cc3;">Période : Novembre 2026</small></td><td>1</td><td>450,00 €</td><td><strong>450,00 €</strong></td></tr></tbody>
    </table>
    <div class="bottom">
      <div>Pour :<br/>Studio Nova SAS (Démo)<br/>18 Rue des Ondes, 69001 Lyon<br/>Client n° : 01</div>
      <div style="text-align:center;">Règlement par virement sous 30 jours.<br/>IBAN : FR76 0000 0000 0000 0042<br/><br/>TVA non applicable, art. 293B CGI</div>
      <div style="text-align:center;"><div style="font-size:14px;">TOTAL À PAYER</div><div style="font-size:24px;font-weight:900;">450,00 €</div><a href="#" class="pay-btn">💳 Payer en ligne (Stripe)</a></div>
    </div>
  </div>
</body>
</html>`;
}

const demoNowIso = new Date().toISOString();

const demoProspectsStore: Array<Record<string, unknown>> = [
  {
    id: 101,
    name: "Sonic Horizon Festival (Démo)",
    company: "Sonic Horizon Productions",
    segment: "musique",
    city: "Lyon",
    website: "https://sonichorizon.demo",
    email: "contact@sonichorizon.demo",
    phone: "",
    score: 91,
    status: "REPLIED",
    recommended_offer: "Pack Vidéo & Reporting Festival",
    angle_notes: "Campagne Ulule active — réponse reçue demandant un créneau visio.",
    followup_count: 1,
    last_contact_at: demoNowIso,
    next_followup_at: "2026-12-08",
    updated_at: demoNowIso,
  },
  {
    id: 102,
    name: "Brasserie Artisanale du Nord (Démo)",
    company: "Brasserie du Nord",
    segment: "tpe_artisan",
    city: "Lille",
    website: "https://brasserienord.demo",
    email: "bonjour@brasserienord.demo",
    phone: "",
    score: 82,
    status: "DRAFTED",
    recommended_offer: "Audit Social Media + Identité",
    angle_notes: "Brouillon IMAP Draft-First prêt dans Thunderbird.",
    followup_count: 0,
    last_contact_at: null,
    next_followup_at: "2026-12-09",
    updated_at: demoNowIso,
  },
];

const demoDossiersStore: Array<Record<string, unknown>> = [
  {
    id: 201,
    prospect_id: 101,
    client_name: "Studio Nova (Démo)",
    title: "Accompagnement CM & Dashboards Mensuels",
    offer_type: "Community Management",
    status: "EN_COURS",
    amount_eur: 450,
    deadline: "2026-12-10",
    local_folder: "DEMO://STUDIO_NOVA_DEMO",
    next_action: "Livrer bilan Novembre + Facture #111",
    next_action_at: "2026-12-07",
    priority: "haute",
    notes: "Client actif mode démo ASUS.",
    updated_at: demoNowIso,
  },
];

export function upsertDemoProspect(input: Record<string, unknown>) {
  const nowIso = new Date().toISOString();
  const id = input.id !== undefined ? Number(input.id) : null;
  if (id) {
    const existing = demoProspectsStore.find((p) => Number(p.id) === id);
    if (existing) {
      Object.assign(existing, {
        ...input,
        id,
        updated_at: nowIso,
      });
      return { action: "updated", prospect: existing };
    }
  }
  const nextId =
    demoProspectsStore.reduce((m, p) => Math.max(m, Number(p.id) || 0), 100) + 1;
  const created = {
    id: nextId,
    name: String(input.name || "Prospect Démo"),
    company: input.company ?? null,
    email: input.email ?? null,
    phone: input.phone ?? null,
    website: input.website ?? null,
    city: input.city ?? null,
    segment: input.segment || "tpe_artisan",
    status: input.status || "NEW",
    angle_notes: input.angle_notes ?? null,
    followup_count: 0,
    updated_at: nowIso,
  };
  demoProspectsStore.unshift(created);
  return { action: "created", prospect: created };
}

export function upsertDemoDossier(input: Record<string, unknown>) {
  const nowIso = new Date().toISOString();
  const id = input.id !== undefined ? Number(input.id) : null;
  if (id) {
    const existing = demoDossiersStore.find((d) => Number(d.id) === id);
    if (existing) {
      Object.assign(existing, {
        ...input,
        id,
        amount_eur:
          input.amount_eur === undefined
            ? existing.amount_eur
            : input.amount_eur === null || input.amount_eur === ""
              ? null
              : Number(input.amount_eur),
        updated_at: nowIso,
      });
      return { action: "updated", dossier: existing };
    }
  }
  const nextId =
    demoDossiersStore.reduce((m, d) => Math.max(m, Number(d.id) || 0), 200) + 1;
  const created = {
    id: nextId,
    client_name: String(input.client_name || "Client Démo"),
    title: String(input.title || "Nouveau dossier"),
    status: input.status || "DECOUVERTE",
    amount_eur:
      input.amount_eur !== undefined && input.amount_eur !== "" && input.amount_eur !== null
        ? Number(input.amount_eur)
        : null,
    deadline: input.deadline ?? null,
    next_action: input.next_action ?? null,
    priority: input.priority || "normale",
    notes: input.notes ?? null,
    updated_at: nowIso,
  };
  demoDossiersStore.unshift(created);
  return { action: "created", dossier: created };
}

export function getDemoCrmData() {
  const nowIso = new Date().toISOString();
  const prospects = demoProspectsStore;
  const dossiers = demoDossiersStore;
  const replied = prospects.filter((p) => p.status === "REPLIED");
  const drafted = prospects.filter((p) => p.status === "DRAFTED");

  return {
    overview: {
      date: nowIso.slice(0, 10),
      replied_prospects: replied,
      due_followups: replied.map((p) => ({
        ...p,
        reason: "Réponse à traiter sous 24h",
      })),
      drafts_waiting_in_thunderbird: drafted,
      priority_or_due_dossiers: dossiers.filter((d) => d.status !== "CLOS"),
      stats: {
        prospects_by_status: [
          { status: "REPLIED", count: replied.length },
          { status: "DRAFTED", count: drafted.length },
        ],
        dossiers_by_status: [{ status: "EN_COURS", count: dossiers.length }],
      },
    },
    prospects,
    dossiers,
    radarStatus: {
      is_running: false,
      ran_today: true,
      new_signals_count: 2,
      last_run: {
        id: 99,
        trigger: "startup",
        started_at: nowIso,
        finished_at: nowIso,
        radars_scanned: 4,
        raw_signals: 18,
        new_signals: 2,
        new_prospects: 2,
        status: "DONE",
        summary: "2 opportunités qualifiées détectées localement.",
      },
    },
    radarSignals: [
      {
        id: 301,
        radar_id: "radar-musique",
        platform: "instagram",
        segment: "musique",
        region: "France",
        title: "Sonic Horizon lance son édition 2027 et cherche un partenaire contenu vidéo",
        url: "https://instagram.com",
        snippet: "Signal détecté automatiquement par le Radar Matinal local : fort besoin en Reels et reporting sponsors.",
        detected_handle: "@sonichorizon",
        prospect_id: 101,
        prospect_name: "Sonic Horizon Festival (Démo)",
        status: "NEW",
        signal_reason: "Appel à prestataires vidéo & social media détecté.",
        recommended_offer: "Pack Vidéo + Reporting",
        angle_suggestion: "Proposer un audit gratuit + exemple de Dashboard SVG.",
        discovered_at: nowIso,
      },
      {
        id: 302,
        radar_id: "radar-crowdfunding",
        platform: "ulule",
        segment: "tpe_artisan",
        region: "Île-de-France",
        title: "Collectif Indie Press — lancement campagne financement participatif",
        url: "https://fr.ulule.com",
        snippet: "Nouvelle campagne active sans stratégie vidéo courte identifiée.",
        detected_handle: "indiepress",
        status: "NEW",
        signal_reason: "Campagne crowdfunding active avec visuels perfectibles.",
        recommended_offer: "Boost Vidéo Reels",
        angle_suggestion: "Approche directe courte avec 2 idées de Reels.",
        discovered_at: nowIso,
      },
    ],
  };
}
