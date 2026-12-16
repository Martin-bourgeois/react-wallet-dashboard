# Wallet Dashboard (React + TypeScript)

![CI](https://github.com/Martin-bourgeois/react-wallet-dashboard/actions/workflows/ci.yml/badge.svg)

Tableau de bord web pour piloter des **portefeuilles mobile money en francs CFA** : création de portefeuilles, dépôts, retraits, transferts, historique et contrôle d'intégrité du solde.

C'est le front-end de l'API [`nestjs-wallet-api`](https://github.com/Martin-bourgeois/nestjs-wallet-api) (NestJS + PostgreSQL, grand livre en partie double). Avec l'application mobile [`flutter-coop-agricole`](https://github.com/Martin-bourgeois/flutter-coop-agricole), les trois dépôts forment une solution complète : API, back-office web et app terrain.

Il fonctionne aussi **seul, en mode démo**, avec une API simulée en mémoire : aucun serveur à installer pour l'essayer.

![Aperçu du tableau de bord](docs/apercu.png)

## Ce que montre ce projet

- **Une interface de caisse** : navigation latérale, synthèse (portefeuilles, identités vérifiées, encours), liste des portefeuilles avec leur état d'identité, détail avec opérations, contrôles et historique.
- **Les contrôles de la coopérative** : confirmation du nom du titulaire avant tout paiement, plafond journalier de sorties, remboursement total ou partiel d'un transfert depuis l'historique, et journal des contrôles automatiques.
- **Une couche API typée et interchangeable** : un contrat `WalletApi` unique, implémenté par `HttpWalletApi` (vraie API) et `MockWalletApi` (démo et tests).
- **Les bons réflexes sur l'argent** :
  - montants entiers en XOF (pas de centimes, pas d'erreurs d'arrondi) ;
  - une `Idempotency-Key` générée pour chaque dépôt, retrait ou transfert, pour qu'une requête rejouée (double clic, réseau instable) ne débite jamais deux fois ;
  - vérification affichée du solde par rapport au grand livre.
- **Des erreurs lisibles** : les erreurs de validation NestJS sont traduites en messages affichables (solde insuffisant, numéro invalide…).
- **Des tests** : 30 tests Vitest + Testing Library (règles métier, client HTTP, connexion, parcours utilisateur).

## Démarrer

```bash
npm install
npm run dev          # mode démo, API simulée : http://localhost:5173
```

Pour brancher la vraie API NestJS (lancée sur le port 3000) :

```bash
cp .env.example .env.local
# dans .env.local : VITE_API_URL=/api
npm run dev          # /api est redirigé vers http://localhost:3000 par le proxy Vite
```

Au premier accès, l'écran de connexion demande la clé de caisse (rôle `treasurer` côté API). Elle reste dans l'onglet du navigateur (`sessionStorage`) et n'est jamais figée dans le build.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm test` | tests (Vitest, jsdom) |
| `npm run typecheck` | vérification TypeScript stricte |
| `npm run build` | build de production dans `dist/` |

## Structure

```
src/
├── api/
│   ├── WalletApi.ts     # contrat commun + ApiError + clé d'idempotence
│   ├── httpApi.ts       # client de l'API NestJS
│   ├── mockApi.ts       # API simulée (mêmes règles métier que le back-end)
│   └── index.ts         # choix automatique : réelle si VITE_API_URL, sinon démo
├── components/          # formulaire de création, opérations, historique
├── format.ts            # formatage F CFA, validation E.164, saisie des montants
├── storage.ts           # portefeuilles suivis (localStorage, tolérant aux erreurs)
└── App.tsx
```

## Stack

React 18 · TypeScript (strict) · Vite · Vitest · Testing Library · CSS sans framework (thème clair/sombre).

## Auteur

**Martin Gandigbe** : chef de projet, Product Manager et développeur full stack (Laravel, NestJS, React, Flutter), basé à Cotonou. Disponible en freelance, à distance.
[LinkedIn](https://www.linkedin.com/in/martin-gandigbe)

Licence MIT.
