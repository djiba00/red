import { describe, expect, it } from 'vitest';
import { DISHES } from './foods';
import { bmi, bmr, computeIndicators, goalProgress } from './indicators';
import { isAllowed, planDay, planWeek, shoppingList } from './nutrition';
import { programUnlocked, triage } from './triage';
import type { Profile } from './types';
import { programType, weekProgram } from './workouts';

const make = (o: Partial<Profile> = {}): Profile => ({
  id: 't', name: 'Test', createdAt: new Date().toISOString(), age: 30, sex: 'female', heightCm: 165,
  weightKg: 65, goal: 'maintain', activity: 'light', sportLevel: 'beginner', sessionsPerWeek: 3,
  sessionMinutes: 30, equipment: 'none', region: 'senegal', diets: [], refusedFoods: [], mealsPerDay: 4,
  sleepHours: 7, conditions: [], allergies: [], injuries: [], medications: '', healthConsent: true,
  weights: [], ...o,
});

describe('indicateurs', () => {
  it('calcule l’IMC', () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 1);
  });

  it('applique Mifflin-St Jeor', () => {
    expect(bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 })).toBe(1780);
    expect(bmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 30 })).toBeCloseTo(1320.25);
  });

  it('plafonne le déficit à 500 kcal', () => {
    const p = make({ goal: 'lose', sex: 'male', weightKg: 110, heightCm: 180, age: 35, activity: 'active' });
    const ind = computeIndicators(p);
    expect(ind.tdee - ind.targetKcal).toBeLessThanOrEqual(525);
  });

  it('ne descend jamais sous le plancher de sécurité', () => {
    const p = make({ goal: 'lose', weightKg: 48, heightCm: 150, age: 60, activity: 'sedentary' });
    const ind = computeIndicators(p);
    expect(ind.targetKcal).toBeGreaterThanOrEqual(1200);
    expect(ind.kcalFloorApplied).toBe(true);
  });

  it('limite les protéines en cas de problème rénal', () => {
    const ind = computeIndicators(make({ goal: 'muscle', weightKg: 70, conditions: ['kidney'] }));
    expect(ind.proteinG).toBeLessThanOrEqual(60);
  });

  it('calcule la progression vers l’objectif', () => {
    const p = make({ targetWeightKg: 103, weights: [{ date: 'a', kg: 110 }, { date: 'b', kg: 107.3 }] });
    expect(goalProgress(p)).toBe(39);
  });
});

describe('triage', () => {
  it('automatise un adulte sans pathologie', () => {
    expect(triage(make()).status).toBe('auto');
  });

  it('impose une consultation en cas de douleur thoracique', () => {
    const t = triage(make({ conditions: ['chest_pain_on_effort'] }));
    expect(t.status).toBe('medical_first');
    expect(programUnlocked(make({ conditions: ['chest_pain_on_effort'] }), t)).toBe(false);
  });

  it('exige une validation pour le diabète, débloquée après approbation', () => {
    const p = make({ conditions: ['diabetes'] });
    expect(triage(p).status).toBe('validation_required');
    expect(programUnlocked(p)).toBe(false);
    expect(programUnlocked({ ...p, validation: { state: 'approved' } })).toBe(true);
  });

  it('retient le niveau le plus prudent', () => {
    const t = triage(make({ conditions: ['hypertension', 'kidney'] }));
    expect(t.status).toBe('validation_required');
    expect(t.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it('met en précaution l’hypertension seule', () => {
    expect(triage(make({ conditions: ['hypertension'] })).status).toBe('caution');
  });

  it('exige une validation pour un mineur et pour un IMC ≥ 40', () => {
    expect(triage(make({ age: 16 })).status).toBe('validation_required');
    expect(triage(make({ weightKg: 120, heightCm: 170 })).status).toBe('validation_required');
  });

  it('bloque sans consentement santé', () => {
    expect(triage(make({ healthConsent: false })).status).toBe('validation_required');
  });
});

describe('nutrition', () => {
  it('ne propose jamais un allergène déclaré', () => {
    const p = make({ allergies: ['peanut', 'fish'] });
    for (let d = 1; d <= 14; d++) {
      for (const m of planDay(p, d).meals) {
        expect(m.dish.allergens).not.toContain('peanut');
        expect(m.dish.allergens).not.toContain('fish');
      }
    }
  });

  it('respecte un régime végétarien et les aliments refusés', () => {
    const p = make({ diets: ['vegetarian'], refusedFoods: ['niébé'] });
    const week = planWeek(p, 1);
    for (const day of week) {
      for (const m of day.meals) {
        expect(m.dish.tags).not.toContain('meat');
        expect(m.dish.tags).not.toContain('fish');
        expect(m.dish.name.toLowerCase()).not.toContain('niébé');
      }
    }
  });

  it('privilégie la cuisine locale', () => {
    const lunch = planDay(make({ region: 'senegal' }), 1).meals.find((m) => m.slot === 'lunch')!;
    expect(lunch.dish.regions.some((r) => r === 'senegal' || r === 'west_africa')).toBe(true);
  });

  it('approche la cible calorique', () => {
    const p = make({ goal: 'lose', weightKg: 90, heightCm: 170, age: 40 });
    const target = computeIndicators(p).targetKcal;
    for (let d = 1; d <= 7; d++) {
      const day = planDay(p, d);
      expect(Math.abs(day.kcal - target) / target).toBeLessThan(0.15);
    }
  });

  it('produit une liste de courses', () => {
    const list = shoppingList(planWeek(make(), 1));
    expect(list.length).toBeGreaterThan(3);
    expect(list.every((i) => i.grams > 0)).toBe(true);
  });

  it('chaque plat a des valeurs cohérentes', () => {
    for (const d of DISHES) {
      const fromMacros = d.protein * 4 + d.carbs * 4 + d.fat * 9;
      expect(Math.abs(fromMacros - d.kcal) / d.kcal).toBeLessThan(0.25);
      expect(isAllowed(d, make())).toBe(true);
    }
  });
});

describe('sport', () => {
  it('oriente les profils', () => {
    expect(programType(make({ sportLevel: 'elite', goal: 'performance' }))).toBe('performance');
    expect(programType(make({ age: 70 }))).toBe('mobility');
    expect(programType(make({ sportLevel: 'intermediate', goal: 'muscle' }))).toBe('strength');
  });

  it('exclut les exercices sollicitant une blessure et les impacts', () => {
    const p = make({ injuries: ['knee'], sportLevel: 'advanced', goal: 'endurance', sessionsPerWeek: 4 });
    const w = weekProgram(p);
    expect(w.sessions).toHaveLength(4);
    for (const s of w.sessions) {
      for (const b of s.blocks) {
        expect(b.exercise.joints).not.toContain('knee');
        expect(b.exercise.highImpact).toBe(false);
      }
    }
  });

  it('pas de charge lourde en cas d’hypertension', () => {
    const p = make({ conditions: ['hypertension'], sportLevel: 'advanced', goal: 'muscle', equipment: 'gym' });
    for (const s of weekProgram(p).sessions) for (const b of s.blocks) expect(b.exercise.heavy).toBe(false);
  });
});
