# Alf v2.6.3 — Lazy MCP à la demande, boutons ON/OFF réparés & vitesse

## Correctifs & performances
- **Lazy MCP à la demande (`server/mcp-manager.ts`, `server/orchestrator.ts`)** : seuls les serveurs essentiels (`email`, `prospection`) démarrent au lancement ; les autres restent en **veille (`standby`, 0 RAM / 0 CPU)** et se réveillent automatiquement selon le mode et les mots-clés du message, puis se rendorment après **15 min d'inactivité**.
- **Boutons ON/OFF MCP réparés (`ActionPanel.tsx`, `App.tsx`)** : mise à jour immédiate de l'état dans l'interface, indicateur visuel **ON / veille / OFF**, état d'attente pendant la bascule, et alerte en cas d'erreur. Un serveur passé sur `OFF` ne se rallume jamais automatiquement.
- **Routage modèle plus réactif (`orchestrator.ts`)** : `FAST_MODEL` conservé pour les requêtes courtes simples (`< 450` car., `<= 12` outils, hors tâches lourdes).
- **Voix streaming sans blancs (`useSpeech.ts`)** : pré-chargement parallèle de la phrase `N+1` pendant la lecture de la phrase `N`.
- **`127.0.0.1` par défaut** (`ActionPanel.tsx`, `MorningBriefingCard.tsx`) : évite la latence de résolution IPv6 `localhost` sous Windows.
