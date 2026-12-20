import { useMemo, useState } from 'react';
import { REGION_LABEL } from '../engine/foods';
import { computeIndicators } from '../engine/indicators';
import { SLOT_LABEL, planDay } from '../engine/nutrition';
import type { Goal, Profile, Region } from '../engine/types';

const DEMO_REGIONS: Region[] = ['senegal', 'west_africa', 'maghreb', 'europe', 'latin_america', 'middle_east', 'south_asia', 'east_asia'];
const DEMO_GOALS: { value: Goal; label: string }[] = [
  { value: 'lose', label: 'Perdre du ventre' },
  { value: 'muscle', label: 'Prendre du muscle' },
  { value: 'gain', label: 'Prendre du poids' },
  { value: 'eat_better', label: 'Mieux manger' },
];

const sample = (region: Region, goal: Goal): Profile => ({
  id: `landing-${region}-${goal}`, name: 'Exemple', createdAt: new Date().toISOString(), age: 35, sex: 'female',
  heightCm: 165, weightKg: 78, goal, activity: 'light', sportLevel: 'beginner', sessionsPerWeek: 3,
  sessionMinutes: 30, equipment: 'none', region, diets: [], refusedFoods: [], mealsPerDay: 4, sleepHours: 7,
  conditions: [], allergies: [], injuries: [], medications: '', healthConsent: true, weights: [],
});

const fmt = (n: number) => n.toLocaleString('fr-FR');

export function Landing({ onSignup, onSignin, onDemo }: { onSignup: () => void; onSignin: () => void; onDemo: () => void }) {
  const [region, setRegion] = useState<Region>('senegal');
  const [goal, setGoal] = useState<Goal>('lose');
  const [day, setDay] = useState(1);
  const profile = useMemo(() => sample(region, goal), [region, goal]);
  const ind = computeIndicators(profile);
  const plan = planDay(profile, day);

  return (
    <div className="landing">
      <header className="l-top">
        <span className="wordmark">Yaram</span>
        <nav>
          <button type="button" className="link-quiet" onClick={onSignin}>Se connecter</button>
          <button type="button" className="btn btn-small" onClick={onSignup}>Créer mon compte</button>
        </nav>
      </header>

      <section className="l-hero">
        <div className="l-hero-copy">
          <h1 className="stretch">
            <span>Ton corps,</span>
            <span>ton programme.</span>
          </h1>
          <p className="lead">
            Des repas avec la cuisine que tu manges déjà, des séances à ton niveau, et un suivi qui s’adapte. Calculé
            pour toi, encadré par des professionnels de santé.
          </p>
          <div className="l-cta">
            <button type="button" className="btn btn-large" onClick={onSignup}>Faire mon bilan gratuit</button>
            <button type="button" className="link-quiet" onClick={onDemo}>Voir l’app sans compte</button>
          </div>
          <p className="fineprint">5 minutes. Gratuit. Tes données de santé ne sont jamais partagées sans ton accord.</p>
        </div>

        <div className="plate" aria-live="polite">
          <div className="plate-controls">
            <div className="choice" role="group" aria-label="Ta cuisine">
              <span className="choice-label">Ta cuisine</span>
              <div className="choice-row">
                {DEMO_REGIONS.map((r) => (
                  <button key={r} type="button" aria-pressed={region === r} className="pill-btn" onClick={() => { setRegion(r); setDay(1); }}>
                    {REGION_LABEL[r]}
                  </button>
                ))}
              </div>
            </div>
            <div className="choice" role="group" aria-label="Ton objectif">
              <span className="choice-label">Ton objectif</span>
              <div className="choice-row">
                {DEMO_GOALS.map((g) => (
                  <button key={g.value} type="button" aria-pressed={goal === g.value} className="pill-btn" onClick={() => setGoal(g.value)}>
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="plate-menu" key={`${region}-${goal}-${day}`}>
            <div className="plate-head">
              <h2>Ta journée</h2>
              <p><strong>{fmt(plan.kcal)}</strong> kcal<span className="sep" /> <strong>{plan.protein} g</strong> de protéines<span className="sep" /> <strong>{plan.fiber} g</strong> de fibres</p>
            </div>
            <ol className="meals">
              {plan.meals.map((m, i) => (
                <li key={i} style={{ animationDelay: `${i * 70}ms` }}>
                  <span className="meal-slot">{SLOT_LABEL[m.slot]}</span>
                  <span className="meal-dish">
                    {m.dish.name}
                    <span className="meal-meta">{m.kcal} kcal<span className="sep" />{m.protein} g de protéines<span className="sep" />{m.fiber} g de fibres</span>
                  </span>
                  <span className="meal-qty">{m.grams} g</span>
                </li>
              ))}
            </ol>
            <div className="plate-foot">
              <button type="button" className="link-quiet" onClick={() => setDay(day + 1)}>Autre journée</button>
              <span>Exemple pour une femme de 35 ans, 78 kg, peu active (cible {fmt(ind.targetKcal)} kcal).</span>
            </div>
          </div>
        </div>
      </section>

      <section className="l-steps">
        <h2 className="l-h2">Comment ça marche</h2>
        <ol>
          <li><h3>Ton bilan</h3><p>Âge, poids, objectif, santé, habitudes, niveau sportif. Cinq minutes, une seule fois.</p></li>
          <li><h3>Le contrôle santé</h3><p>Diabète, tension, blessure ? Yaram adapte, ou fait d’abord valider ton programme par un professionnel.</p></li>
          <li><h3>Ton programme</h3><p>Menus de la semaine, portions, liste de courses et séances adaptées à ton corps.</p></li>
          <li><h3>Ton suivi</h3><p>Tu te pèses, Yaram ajuste. Sur 90 jours, puis pour la suite.</p></li>
        </ol>
      </section>

      <section className="l-care">
        <div>
          <h2 className="l-h2">Personne ne reçoit un programme risqué</h2>
          <p>
            Avant de proposer quoi que ce soit, Yaram vérifie ton bilan avec des règles écrites et relues par des
            professionnels de santé. Plus ta situation est sensible, plus l’accompagnement est humain.
          </p>
        </div>
        <ul className="care-scale">
          <li className="lvl-auto"><b>Programme immédiat</b><span>Adulte sans problème de santé déclaré</span></li>
          <li className="lvl-caution"><b>Programme adapté</b><span>Tension, cholestérol, douleurs articulaires, blessure</span></li>
          <li className="lvl-validation"><b>Validé par un professionnel</b><span>Diabète, reins, grossesse, mineur</span></li>
          <li className="lvl-medical"><b>Médecin d’abord</b><span>Maladie cardiaque, malaise ou douleur à l’effort</span></li>
        </ul>
      </section>

      <section className="l-plans">
        <h2 className="l-h2">Commence gratuitement</h2>
        <div className="plans">
          <div className="plan-col">
            <h3>Découverte</h3>
            <p className="plan-price">Gratuit</p>
            <p>Ton bilan, tes indicateurs, un programme de base et le suivi de ton poids.</p>
          </div>
          <div className="plan-col plan-main">
            <h3>Premium</h3>
            <p className="plan-price">2 500 F CFA <small>par mois</small></p>
            <p>Menus de la semaine, liste de courses, séances complètes, ajustements et historique.</p>
          </div>
          <div className="plan-col">
            <h3>Professionnels</h3>
            <p className="plan-price">Sur devis</p>
            <p>Nutritionnistes, coachs, clubs : suivez et validez les programmes de vos clients.</p>
          </div>
        </div>
        <p className="fineprint">Paiement par Wave, Orange Money ou carte. Prix de lancement indicatifs.</p>
      </section>

      <section className="l-final">
        <h2 className="stretch stretch-sm">Prêt·e à commencer ?</h2>
        <button type="button" className="btn btn-large btn-light" onClick={onSignup}>Faire mon bilan gratuit</button>
      </section>

      <footer className="l-foot">
        <span className="wordmark wordmark-sm">Yaram</span>
        <p>
          Yaram accompagne le bien-être : l’application ne pose pas de diagnostic, ne traite aucune maladie et ne
          remplace pas un médecin.
        </p>
      </footer>
    </div>
  );
}
