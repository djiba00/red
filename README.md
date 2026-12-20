# Yaram

**Mon programme. Mon corps. Mes résultats.**

Plateforme de transformation physique, nutritionnelle et sportive : chaque membre reçoit un programme calculé à
partir de son profil, de ses objectifs, de sa santé et de son niveau, avec la cuisine qu'il connaît et des limites
médicales clairement définies.

> Yaram accompagne le bien-être. L'application ne pose pas de diagnostic, ne traite aucune maladie et ne remplace
> pas un médecin.

- 📄 Dossier stratégique : [`docs/STRATEGIE.md`](docs/STRATEGIE.md)
- 🗄️ Schéma Supabase avec RLS : [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)

## Lancer le prototype

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests du moteur
npm run build
```

Quatre profils de démonstration sont préchargés (données locales au navigateur) :

| Profil | Situation | Ce que l'on voit |
| --- | --- | --- |
| Awa | 110 → 103 kg, hypertension, Sénégal | Programme avec précautions, menus sénégalais pauvres en sel, sport sans impact |
| Moussa | Diabète sous traitement | Programme bloqué jusqu'à validation dans l'Espace professionnel |
| Léa | Prise de masse, Europe, épaule blessée, intolérance au lactose | Exercices d'épaule exclus, menus sans lactose |
| Kofi | Sportif de haut niveau, Afrique de l'Ouest | Préparation physique : explosivité, force, endurance |

## Organisation du code

```
src/engine/       Moteur métier pur et testé (aucune dépendance à l'interface)
  indicators.ts   IMC, Mifflin-St Jeor, dépense, cible calorique avec planchers, protéines, hydratation
  triage.ts       Règles de triage médical versionnées (automatisé / précautions / validation / médecin)
  foods.ts        Base de plats multirégionale (Sénégal, Afrique de l'Ouest et centrale, Maghreb, Europe…)
  nutrition.ts    Menus jour et semaine, portions, alternatives, liste de courses
  workouts.ts     Programmes sportifs, exclusions selon blessures et pathologies
src/components/   Bilan, tableau de bord, nutrition, sport, suivi, santé, espace pro, offres
src/store.ts      Stockage local (remplacé par Supabase en production)
```

## Limites du prototype

- Valeurs nutritionnelles **indicatives** : à remplacer par des tables reconnues et des recettes validées.
- Règles de triage **non encore signées** par des professionnels de santé.
- Pas encore d'authentification, de paiement ni de serveur : tout reste dans le navigateur.
