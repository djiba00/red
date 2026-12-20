# Yaram

**Mon programme. Mon corps. Mes résultats.**

Plateforme de transformation physique, nutritionnelle et sportive : chaque membre reçoit un programme calculé à
partir de son profil, de ses objectifs, de sa santé et de son niveau, avec la cuisine qu'il connaît et des limites
médicales clairement définies.

> Yaram accompagne le bien-être. L'application ne pose pas de diagnostic, ne traite aucune maladie et ne remplace
> pas un médecin.

- 📄 Dossier stratégique : [`docs/STRATEGIE.md`](docs/STRATEGIE.md)
- 🗄️ Schéma Supabase avec RLS : [`supabase/migrations/`](supabase/migrations)

## Lancer le prototype

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests du moteur
npm run build
```

Sans compte, le bouton « Explorer la démo » ouvre une version hors ligne. Quatre profils de démonstration sont préchargés (données locales au navigateur) :

| Profil | Situation | Ce que l'on voit |
| --- | --- | --- |
| Awa | 110 → 103 kg, hypertension, Sénégal | Programme avec précautions, menus sénégalais pauvres en sel, sport sans impact |
| Moussa | Diabète sous traitement | Programme bloqué jusqu'à validation dans l'Espace professionnel |
| Léa | Prise de masse, Europe, épaule blessée, intolérance au lactose | Exercices d'épaule exclus, menus sans lactose |
| Kofi | Sportif de haut niveau, Afrique de l'Ouest | Préparation physique : explosivité, force, endurance |

## Comptes et données (Supabase)

L'application se connecte au projet Supabase « Yaram » (région Paris) grâce au fichier `.env`
(copie de `.env.example` : l'URL et la clé publishable sont publiques par conception, la sécurité repose sur la RLS).

- **Inscription / connexion** par e-mail et mot de passe, confirmation de l'adresse, mot de passe oublié.
- **Rôles** : `member` (par défaut), `professional`, `admin`. Un membre ne peut pas changer son rôle. Pour nommer un
  professionnel, dans l'éditeur SQL de Supabase :
  ```sql
  update public.profiles set role = 'professional'
  where id = (select id from auth.users where email = 'nutritionniste@exemple.sn');
  ```
- **Garanties appliquées par la base**, pas par l'interface :
  - chaque membre ne voit et ne modifie que ses propres données ;
  - aucune donnée de santé ne peut être enregistrée sans consentement ; retirer le consentement les efface ;
  - un membre ne peut créer qu'une demande « en attente » et ne peut pas la valider lui-même ;
  - un professionnel ne voit que les membres qui ont demandé une validation, et chaque consultation est journalisée ;
  - la décision est signée automatiquement (nom, date) et ne peut plus être modifiée.

Avant le lancement public : personnaliser les e-mails d'authentification (en français) et l'URL du site dans
Authentication → URL Configuration, et activer un fournisseur SMTP.

## Organisation du code

```
src/engine/       Moteur métier pur et testé (aucune dépendance à l'interface)
  indicators.ts   IMC, Mifflin-St Jeor, dépense, cible calorique avec planchers, protéines, hydratation
  triage.ts       Règles de triage médical versionnées (automatisé / précautions / validation / médecin)
  foods.ts        Base de plats multirégionale (Sénégal, Afrique de l'Ouest et centrale, Maghreb, Europe…)
  nutrition.ts    Menus jour et semaine, portions, alternatives, liste de courses
  workouts.ts     Programmes sportifs, exclusions selon blessures et pathologies
src/components/   Bilan, tableau de bord, nutrition, sport, suivi, santé, espace pro, offres
src/api.ts        Lecture / écriture Supabase
src/CloudApp.tsx  Application connectée (membre ou professionnel)
src/DemoApp.tsx   Démo hors ligne (profils fictifs)
src/store.ts      Stockage local de la démo
```

## Limites du prototype

- Valeurs nutritionnelles **indicatives** : à remplacer par des tables reconnues et des recettes validées.
- Règles de triage **non encore signées** par des professionnels de santé.
- Le triage est calculé dans le navigateur ; la base garantit la validation professionnelle, mais le recalcul du
  triage côté serveur (fonction Edge) reste à faire avant la production.
- Pas encore de paiement.
