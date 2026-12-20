import type { ActivityLevel, Indicators, Profile } from './types';

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const KCAL_FLOOR = { female: 1200, male: 1500 } as const;

const round = (n: number, step = 1) => Math.round(n / step) * step;

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiCategory(value: number): string {
  if (value < 17) return 'Maigreur marquée';
  if (value < 18.5) return 'Insuffisance pondérale';
  if (value < 25) return 'Poids de référence';
  if (value < 30) return 'Surpoids';
  if (value < 35) return 'Obésité modérée';
  if (value < 40) return 'Obésité sévère';
  return 'Obésité massive';
}

/** Métabolisme de base — équation de Mifflin-St Jeor. */
export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === 'male' ? base + 5 : base - 161;
}

export function computeIndicators(p: Profile): Indicators {
  const b = bmi(p.weightKg, p.heightCm);
  const m = p.heightCm / 100;
  const basal = bmr(p);
  const tdee = basal * ACTIVITY_FACTOR[p.activity];

  let target = tdee;
  switch (p.goal) {
    case 'lose':
      // Déficit modéré : 20 % plafonné à 500 kcal
      target = tdee - Math.min(500, tdee * 0.2);
      break;
    case 'gain':
      target = tdee + 400;
      break;
    case 'muscle':
      target = tdee + 300;
      break;
    case 'endurance':
    case 'performance':
      target = tdee + 150;
      break;
    default:
      target = tdee;
  }

  const floor = KCAL_FLOOR[p.sex];
  const kcalFloorApplied = target < floor;
  if (kcalFloorApplied) target = floor;

  const proteinPerKg: Record<Profile['goal'], number> = {
    lose: 1.6,
    gain: 1.5,
    muscle: 1.8,
    endurance: 1.4,
    performance: 1.8,
    maintain: 1.2,
    eat_better: 1.2,
  };
  // Les protéines sont calculées sur le poids de référence en cas d'obésité
  const refWeight = b >= 30 ? 25 * m * m : p.weightKg;
  let protein = proteinPerKg[p.goal] * refWeight;
  if (p.conditions.includes('kidney')) protein = Math.min(protein, 0.8 * refWeight);

  const activityMinutes =
    p.goal === 'eat_better' || p.goal === 'maintain'
      ? 30
      : Math.max(20, Math.min(90, p.sessionMinutes));

  return {
    bmi: Math.round(b * 10) / 10,
    bmiCategory: bmiCategory(b),
    healthyWeightRange: [Math.round(18.5 * m * m), Math.round(24.9 * m * m)],
    bmr: round(basal),
    tdee: round(tdee),
    targetKcal: round(target, 50),
    kcalFloorApplied,
    proteinG: round(protein, 5),
    waterL: Math.min(3.5, Math.max(1.5, Math.round(p.weightKg * 0.033 * 2) / 2)),
    waistToHeight: p.waistCm ? Math.round((p.waistCm / p.heightCm) * 100) / 100 : undefined,
    activityMinutes,
  };
}

/** Progression vers l'objectif de poids, entre 0 et 100. */
export function goalProgress(p: Profile): number | undefined {
  if (p.targetWeightKg === undefined || p.weights.length === 0) return undefined;
  const start = p.weights[0].kg;
  const current = p.weights[p.weights.length - 1].kg;
  const total = p.targetWeightKg - start;
  if (total === 0) return 100;
  return Math.max(0, Math.min(100, Math.round(((current - start) / total) * 100)));
}

export function programDay(p: Profile, today = new Date()): number {
  const start = new Date(p.createdAt);
  const days = Math.floor((today.getTime() - start.getTime()) / 86_400_000);
  return Math.max(1, Math.min(90, days + 1));
}
