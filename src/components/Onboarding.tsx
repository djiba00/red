import { useState } from 'react';
import { CONTINENTS, REGION_LABEL } from '../engine/foods';
import type {
  ActivityLevel, Allergen, Condition, Diet, Equipment, Goal, Injury, Profile, Region, Sex, SportLevel,
} from '../engine/types';
import { Chips, Field } from './ui';

export const GOAL_LABEL: Record<Goal, string> = {
  lose: 'Perdre du poids / du ventre',
  gain: 'Prendre du poids',
  muscle: 'Développer ma masse musculaire',
  endurance: 'Améliorer mon endurance',
  performance: 'Performance sportive',
  maintain: 'Stabiliser mon poids',
  eat_better: 'Mieux manger',
};

export const CONDITION_LABEL: Record<Condition, string> = {
  diabetes: 'Diabète',
  hypertension: 'Hypertension',
  cholesterol: 'Cholestérol élevé',
  cardiovascular: 'Maladie cardiovasculaire',
  kidney: 'Problème rénal',
  joint: 'Problèmes articulaires',
  pregnancy: 'Grossesse',
  eating_disorder_history: 'Antécédent de trouble alimentaire',
  chest_pain_on_effort: 'Douleur thoracique à l’effort',
  fainting_on_effort: 'Malaise / perte de connaissance à l’effort',
};

const ALLERGEN_LABEL: Record<Allergen, string> = {
  peanut: 'Arachide', gluten: 'Gluten', lactose: 'Lactose', fish: 'Poisson', shellfish: 'Crustacés',
  egg: 'Œuf', soy: 'Soja', nuts: 'Fruits à coque',
};

const INJURY_LABEL: Record<Injury, string> = {
  knee: 'Genou', back: 'Dos', shoulder: 'Épaule', ankle: 'Cheville', wrist: 'Poignet', hip: 'Hanche',
};

const opts = <T extends string>(r: Record<T, string>) =>
  (Object.entries(r) as [T, string][]).map(([value, label]) => ({ value, label }));

const STEPS = ['Identité', 'Objectif', 'Santé', 'Nutrition', 'Sport', 'Mode de vie'];

type Draft = Omit<Profile, 'id' | 'createdAt' | 'weights'>;

const initial: Draft = {
  name: '', age: 30, sex: 'female', heightCm: 165, weightKg: 70, goal: 'lose', activity: 'light',
  sportLevel: 'beginner', sessionsPerWeek: 3, sessionMinutes: 30, equipment: 'none', region: 'senegal',
  diets: [], refusedFoods: [], mealsPerDay: 4, sleepHours: 7, conditions: [], allergies: [], injuries: [],
  medications: '', healthConsent: false,
};

export function Onboarding({ onDone, onCancel, initialName = '', cancelLabel = 'Annuler' }: {
  onDone: (p: Profile) => void; onCancel: () => void; initialName?: string; cancelLabel?: string;
}) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>({ ...initial, name: initialName });
  const [refused, setRefused] = useState('');
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const num = (k: 'age' | 'heightCm' | 'weightKg' | 'waistCm' | 'targetWeightKg' | 'sleepHours' | 'sessionMinutes') =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      set(k, (e.target.value === '' ? undefined : Number(e.target.value)) as Draft[typeof k]);

  const valid = [
    d.name.trim().length > 0 && d.age >= 10 && d.heightCm >= 100 && d.weightKg >= 25,
    true,
    true,
    true,
    true,
    true,
  ][step];

  const finish = () => {
    const now = new Date();
    onDone({
      ...d,
      ...(d.healthConsent ? {} : { conditions: [], allergies: [], injuries: [], medications: '' }),
      refusedFoods: refused.split(',').map((s) => s.trim()).filter(Boolean),
      id: `u-${now.getTime()}`,
      createdAt: now.toISOString(),
      weights: [{ date: now.toISOString().slice(0, 10), kg: d.weightKg }],
    });
  };

  return (
    <div className="onboarding">
      <div className="steps" aria-label="Progression du bilan">
        {STEPS.map((s, i) => (
          <span key={s} className={`step ${i === step ? 'step-on' : ''} ${i < step ? 'step-done' : ''}`}>{s}</span>
        ))}
      </div>

      {step === 0 && (
        <div className="form">
          <h2>Faisons connaissance</h2>
          <Field label="Prénom"><input value={d.name} onChange={(e) => set('name', e.target.value)} autoFocus /></Field>
          <Field group label="Sexe">
            <Chips<Sex> options={[{ value: 'female', label: 'Femme' }, { value: 'male', label: 'Homme' }]} value={d.sex} onChange={(v) => set('sex', v as Sex)} />
          </Field>
          <div className="row">
            <Field label="Âge"><input type="number" value={d.age} onChange={num('age')} /></Field>
            <Field label="Taille (cm)"><input type="number" value={d.heightCm} onChange={num('heightCm')} /></Field>
            <Field label="Poids (kg)"><input type="number" step="0.1" value={d.weightKg} onChange={num('weightKg')} /></Field>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="form">
          <h2>Ton objectif</h2>
          <Chips<Goal> options={opts(GOAL_LABEL)} value={d.goal} onChange={(v) => set('goal', v as Goal)} />
          <div className="row">
            <Field label="Tour de taille (cm)" hint="Mesuré au niveau du nombril">
              <input type="number" value={d.waistCm ?? ''} onChange={num('waistCm')} />
            </Field>
            {['lose', 'gain', 'muscle'].includes(d.goal) && (
              <Field label="Poids visé (kg)">
                <input type="number" step="0.1" value={d.targetWeightKg ?? ''} onChange={num('targetWeightKg')} />
              </Field>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="form">
          <h2>Ta santé</h2>
          <label className="consent">
            <input type="checkbox" checked={d.healthConsent} onChange={(e) => set('healthConsent', e.target.checked)} />
            <span>
              J’accepte que Yaram traite mes données de santé pour adapter mon programme. Elles sont chiffrées, ne
              sont visibles que par moi et, si je demande une validation, par le professionnel qui la réalise. Je
              peux retirer ce consentement à tout moment.
            </span>
          </label>
          {!d.healthConsent ? (
            <p className="note">
              Sans ce consentement, Yaram ne peut pas tenir compte de ta santé : ton programme devra être validé par un
              professionnel avant d’être proposé.
            </p>
          ) : (
          <>
          <Field group label="Maladies ou symptômes">
            <Chips<Condition> multi options={opts(CONDITION_LABEL)} value={d.conditions} onChange={(v) => set('conditions', v as Condition[])} />
          </Field>
          <Field group label="Allergies et intolérances">
            <Chips<Allergen> multi options={opts(ALLERGEN_LABEL)} value={d.allergies} onChange={(v) => set('allergies', v as Allergen[])} />
          </Field>
          <Field group label="Blessures ou douleurs">
            <Chips<Injury> multi options={opts(INJURY_LABEL)} value={d.injuries} onChange={(v) => set('injuries', v as Injury[])} />
          </Field>
          <Field label="Traitements en cours" hint="Facultatif">
            <input value={d.medications} onChange={(e) => set('medications', e.target.value)} />
          </Field>
          </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="form">
          <h2>Ton alimentation</h2>
          <Field group label="Ta cuisine du quotidien" hint="Tes menus partent de cette cuisine, puis varient avec les pays voisins et le reste du continent.">
            <div className="continents">
              {CONTINENTS.map((c) => (
                <div key={c.id} className="continent">
                  <span className="continent-label">{c.label}</span>
                  <Chips<Region> options={c.regions.map((r) => ({ value: r, label: REGION_LABEL[r] }))} value={d.region} onChange={(v) => set('region', v as Region)} />
                </div>
              ))}
            </div>
          </Field>
          <Field group label="Régime">
            <Chips<Diet> multi options={[
              { value: 'halal', label: 'Halal' }, { value: 'no_pork', label: 'Sans porc' },
              { value: 'vegetarian', label: 'Végétarien' }, { value: 'vegan', label: 'Végan' },
              { value: 'no_fish', label: 'Sans poisson' },
            ]} value={d.diets} onChange={(v) => set('diets', v as Diet[])} />
          </Field>
          <Field label="Aliments que tu refuses" hint="Séparés par des virgules (ex. : gombo, foie)">
            <input value={refused} onChange={(e) => setRefused(e.target.value)} />
          </Field>
          <Field group label="Repas par jour">
            <Chips<'3' | '4' | '5'> options={[{ value: '3', label: '3' }, { value: '4', label: '3 + collation' }, { value: '5', label: '3 + 2 collations' }]}
              value={String(d.mealsPerDay) as '3' | '4' | '5'} onChange={(v) => set('mealsPerDay', Number(v) as 3 | 4 | 5)} />
          </Field>
        </div>
      )}

      {step === 4 && (
        <div className="form">
          <h2>Ton niveau sportif</h2>
          <Field group label="Niveau">
            <Chips<SportLevel> options={[
              { value: 'none', label: 'Aucune pratique' }, { value: 'beginner', label: 'Débutant' },
              { value: 'intermediate', label: 'Intermédiaire' }, { value: 'advanced', label: 'Confirmé' },
              { value: 'elite', label: 'Haut niveau' },
            ]} value={d.sportLevel} onChange={(v) => set('sportLevel', v as SportLevel)} />
          </Field>
          <Field label={`Séances par semaine : ${d.sessionsPerWeek}`}>
            <input type="range" min={1} max={6} value={d.sessionsPerWeek} onChange={(e) => set('sessionsPerWeek', Number(e.target.value))} />
          </Field>
          <Field label={`Durée d’une séance : ${d.sessionMinutes} min`}>
            <input type="range" min={20} max={90} step={5} value={d.sessionMinutes} onChange={num('sessionMinutes')} />
          </Field>
          <Field group label="Matériel">
            <Chips<Equipment> options={[{ value: 'none', label: 'Aucun' }, { value: 'dumbbells', label: 'Haltères' }, { value: 'gym', label: 'Salle de sport' }]}
              value={d.equipment} onChange={(v) => set('equipment', v as Equipment)} />
          </Field>
        </div>
      )}

      {step === 5 && (
        <div className="form">
          <h2>Ton mode de vie</h2>
          <Field group label="Activité quotidienne (hors sport)">
            <Chips<ActivityLevel> options={[
              { value: 'sedentary', label: 'Assis toute la journée' }, { value: 'light', label: 'Peu actif' },
              { value: 'moderate', label: 'Debout / marche souvent' }, { value: 'active', label: 'Travail physique' },
              { value: 'very_active', label: 'Très physique / entraînement quotidien' },
            ]} value={d.activity} onChange={(v) => set('activity', v as ActivityLevel)} />
          </Field>
          <Field label={`Sommeil moyen : ${d.sleepHours} h`}>
            <input type="range" min={3} max={11} step={0.5} value={d.sleepHours} onChange={num('sleepHours')} />
          </Field>
        </div>
      )}

      <div className="nav">
        <button type="button" className="btn-ghost" onClick={step === 0 ? onCancel : () => setStep(step - 1)}>
          {step === 0 ? cancelLabel : 'Retour'}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn" disabled={!valid} onClick={() => setStep(step + 1)}>Continuer</button>
        ) : (
          <button type="button" className="btn" onClick={finish}>Calculer mon programme</button>
        )}
      </div>
    </div>
  );
}
