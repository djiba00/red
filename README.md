# Stade Municipal de Fadiouf Ndiaye – Réservations & comptabilité

Application web (couleurs rouge et blanc) pour :

- **réserver le terrain en ligne** par tranches horaires ;
- **gérer la comptabilité mensuelle** (recettes, dépenses, solde, clôture) ;
- **rendre les comptes visibles** : aux élus (accès « lecteur ») et au public (page *Transparence*).

## Démarrage

Prérequis : Node.js **22.13 ou plus récent** (la base SQLite est intégrée à Node, aucune autre installation).

```bash
npm install
npm start            # http://localhost:3000
npm run demo         # (facultatif) ajoute des données fictives pour tester
npm test             # tests automatiques
```

Compte initial : **admin / admin123**. Changez-le tout de suite (Paramètres → Mon compte),
ou fixez-le au premier lancement avec `ADMIN_PASSWORD=... npm start`.

Variables d'environnement : `PORT` (3000), `DB_FILE` (`data/stade.db`), `ADMIN_PASSWORD`,
`COOKIE_SECURE=1` en production derrière HTTPS.

## Sauvegarde

```bash
npm run backup       # crée data/backups/stade-AAAA-MM-JJ.db (garde les 30 dernières)
```
À lancer chaque jour, par exemple avec cron : `0 23 * * * cd /chemin/app && npm run backup`.
Pour restaurer : arrêter l'application, remplacer `data/stade.db` par une sauvegarde, relancer.

## Mise en ligne

L'application tient dans un seul conteneur ; la base est un fichier à placer sur un disque persistant.

**Avec Docker (VPS, serveur de la mairie…)**
```bash
docker build -t stade-fadiouf .
docker run -d --name stade -p 80:3000 -v stade-data:/data \
  -e ADMIN_PASSWORD='un-mot-de-passe-solide' --restart unless-stopped stade-fadiouf
```

**Sur un hébergeur (Render, Railway, Fly.io…)** : créer un service web à partir de ce dépôt
(il détecte le `Dockerfile`), ajouter un **disque persistant monté sur `/data`**, puis définir
`ADMIN_PASSWORD` et `COOKIE_SECURE=1`. Sans disque persistant, les données seraient perdues à chaque redémarrage.

Toujours servir le site en **HTTPS** (fourni par l'hébergeur, ou Caddy / Nginx + Let's Encrypt sur un VPS).
L'adresse `/api/health` permet de surveiller que le service répond.

## Fonctionnalités

### Côté public
- Calendrier des disponibilités (libre / partiellement réservé / complet), jusqu'à 90 jours à l'avance.
- 6 tranches horaires par défaut (matinée, après-midi, nocturne), tarif semaine et tarif week-end.
- Demande de réservation : nom, téléphone, équipe, activité → **référence FN-XXXXXX**.
- Suivi de la réservation avec la référence + le numéro de téléphone.
- Page **Transparence** : recettes, dépenses et solde par mois et par catégorie (sans données personnelles, désactivable).

### Espace gestion
| Écran | Contenu |
|---|---|
| Accueil | Chiffres du mois, taux d'occupation, impayés, créneaux du jour, demandes en attente |
| Planning | Grille de la semaine ; clic sur une case libre = réservation au guichet |
| Réservations | Recherche et filtres ; confirmer, **encaisser** (espèces, Wave, Orange Money, Free Money, virement, chèque), annuler avec remboursement |
| Comptabilité | Mois par mois : synthèse graphique, journal des opérations, saisie des dépenses/recettes, export CSV (Excel), impression, **clôture du mois** |
| Bilan | Récapitulatif annuel par mois |
| Journal | Historique de toutes les actions (qui, quoi, quand) |
| Paramètres | Tranches horaires & tarifs, utilisateurs, nom du stade, publication des comptes |

Chaque encaissement de réservation crée automatiquement une **recette** ; une annulation remboursée crée une **dépense**.
Un mois clôturé ne peut plus être modifié (sauf réouverture par un administrateur, tracée dans le journal).

### Rôles
- **Administrateur** : tous les droits.
- **Gestionnaire** : réservations, encaissements, saisie des opérations.
- **Lecteur** : consultation seule de tout (maire, conseillers, contrôleur des comptes).

## Démonstration en ligne

`npm run build:demo` produit dans `dist-demo/` une version autonome de l'application : le code
serveur tourne dans le navigateur (SQLite via sql.js) avec des données fictives, sans aucun serveur.
Idéale pour présenter le projet ; les données restent dans le navigateur du visiteur.

## Structure
```
server/   API Express + SQLite (db.js, app.js, services.js…)
public/   Interface (HTML/CSS/JS sans framework)
scripts/  données de démonstration, sauvegarde
demo/     construction de la démonstration autonome
test/     tests de l'API
```
