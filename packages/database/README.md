# @bisika/database

Couche de persistance Bisika Ticket. Les règles métier et les contrats API restent dans `@bisika/domain` et `@bisika/contracts`.

## Périmètre

- `src/schema/postgres`: modèle central Neon PostgreSQL.
- `src/schema/postgres/relations.ts`: relations Drizzle utilisées pour les requêtes relationnelles.
- `src/schema/sqlite`: modèle local pour la future application Expo.
- `migrations/postgres`: migrations SQL centrales à générer puis versionner.
- `migrations/sqlite`: migrations SQLite à générer puis embarquer dans l'application Expo.

## Installation

À la racine du monorepo :

```powershell
pnpm install
```

Copier `.env.example` vers `packages/database/.env`, puis renseigner `DATABASE_URL` (poolée, pour le futur runtime) et `DATABASE_URL_UNPOOLED` (connexion directe, pour les migrations) avec les valeurs Neon. Ne jamais committer ce fichier.

## Migrations PostgreSQL

Depuis la racine :

```powershell
pnpm db:generate:pg
```

Examiner le SQL généré dans `packages/database/migrations/postgres`, puis appliquer dans l'environnement de développement :

```powershell
pnpm db:migrate:pg
```

Ne pas utiliser `drizzle-kit push` sur une base partagée ou en production. Toute évolution du schéma doit passer par une migration examinée et versionnée.

## Migrations SQLite / Expo

Générer le SQL local :

```powershell
pnpm db:generate:sqlite
```

Drizzle Kit utilise `driver: "expo"` pour produire les fichiers adaptés au migrateur Expo SQLite. L'application mobile sera créée dans un sprint ultérieur ; aucune dépendance Expo n'est ajoutée à ce package pour le moment.

## Règles de modélisation

- Tous les identifiants persistés sont des UUID.
- Toute table métier porte `organization_id` (isolation multi-compagnie).
- Les montants sont des entiers dans la plus petite unité opérationnelle : CDF en francs entiers, USD en cents (ex. 36 USD = 3 600).
- Les devises CDF et USD restent séparées.
- Une vente est un agrégat et contient un ticket par passager.
- Un ticket porte un `boarding_order` unique dans un départ.
- Les allocations de capacité réservent des plages d'ordre distinctes aux terminaux autorisés.
- Les modifications d'un colis sont conservées dans `parcel_events`.
- Les événements reçus sont dédupliqués par `event_id` et par séquence de terminal.
- Les changements centraux disposent d'un curseur monotone pour le pull mobile.
- Les ventes encaissées sont conservées et peuvent passer à `requires_review`; les suppressions physiques ne sont pas utilisées pour les opérations financières.

## Note sur la devise et l'interface actuelle

Les mocks web actuels affichent les montants comme des unités principales entières. Avant de connecter ces mocks à la base, adapter les fonctions de formatage : `amount` USD doit être divisé par 100 pour l'affichage, tandis que `amount` CDF est affiché comme francs entiers. Les contrats Zod existants gardent leur forme ; documenter `amount` comme unité mineure/opérationnelle et ajouter des validations sur `Number.isSafeInteger`.

## Connexion Neon

Le package ne crée pas encore de client runtime. Le choix du driver sera finalisé dans le Sprint backend : les endpoints transactionnels (vente + tickets + paiements + caisse) nécessitent des transactions interactives. Drizzle prend en charge Neon HTTP pour les requêtes simples/batch et Neon WebSockets pour les transactions interactives. Ne pas basculer une vente multi-table sur des requêtes HTTP indépendantes.


## Règle de règlement V1

Une vente est payée dans la devise de la vente (CDF ou USD). Plusieurs lignes de paiement et méthodes sont possibles, mais pas un mélange CDF/USD dans la même vente en V1. Les sessions de caisse restent distinctes par devise. Un futur paiement multi-devise devra ajouter un taux de change horodaté et un montant converti figé au contrat de paiement.
