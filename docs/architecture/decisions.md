# Décisions V1.0
1. Synchronisation push (événements locaux) et pull (curseur).
2. Vente encaissée conservée : `requires_review` en cas d'écart métier, `quarantined`
   si l'autorisation pose problème. `rejected` pour un événement mal formé, gardé sur le terminal.
3. Un code terminal serveur par installation, compteur local, UUID par opération.
4. Une vente, un ticket par passager.
5. Caisse par devise, aucune addition CDF + USD sans taux enregistré.
6. Expo Development Build, Drizzle ORM, PostgreSQL et SQLite.
