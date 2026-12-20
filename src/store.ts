import type { Profile } from './engine/types';

/**
 * Stockage local du prototype. En production : Supabase (cf. supabase/migrations).
 */
const KEY = 'yaram.v1';

export interface AppState {
  profiles: Profile[];
  currentId: string | null;
  mode: 'member' | 'professional';
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const dateAgo = (n: number) => daysAgo(n).slice(0, 10);

const base: Omit<Profile, 'id' | 'name' | 'createdAt' | 'weights'> = {
  age: 30, sex: 'female', heightCm: 165, weightKg: 65, goal: 'maintain', activity: 'light',
  sportLevel: 'beginner', sessionsPerWeek: 3, sessionMinutes: 30, equipment: 'none', region: 'senegal',
  diets: [], refusedFoods: [], mealsPerDay: 4, sleepHours: 7, conditions: [], allergies: [], injuries: [],
  medications: '', healthConsent: true,
};

export function demoProfiles(): Profile[] {
  return [
    {
      ...base, id: 'demo-awa', name: 'Awa', createdAt: daysAgo(33), age: 42, sex: 'female', heightCm: 168,
      weightKg: 107.3, waistCm: 112, goal: 'lose', targetWeightKg: 103, activity: 'light', sportLevel: 'none',
      region: 'senegal', diets: ['halal'], conditions: ['hypertension'],
      weights: [
        { date: dateAgo(33), kg: 110 }, { date: dateAgo(26), kg: 109.2 }, { date: dateAgo(19), kg: 108.6 },
        { date: dateAgo(12), kg: 107.9 }, { date: dateAgo(5), kg: 107.6 }, { date: dateAgo(0), kg: 107.3 },
      ],
    },
    {
      ...base, id: 'demo-moussa', name: 'Moussa', createdAt: daysAgo(2), age: 55, sex: 'male', heightCm: 175,
      weightKg: 92, waistCm: 104, goal: 'lose', targetWeightKg: 84, region: 'senegal', diets: ['halal'],
      conditions: ['diabetes'], medications: 'Metformine', validation: { state: 'pending' },
      weights: [{ date: dateAgo(2), kg: 92 }],
    },
    {
      ...base, id: 'demo-lea', name: 'Léa', createdAt: daysAgo(12), age: 27, sex: 'female', heightCm: 170,
      weightKg: 58, goal: 'muscle', targetWeightKg: 62, activity: 'moderate', sportLevel: 'intermediate',
      sessionsPerWeek: 4, sessionMinutes: 60, equipment: 'gym', region: 'europe', diets: [], injuries: ['shoulder'],
      allergies: ['lactose'],
      weights: [{ date: dateAgo(12), kg: 58 }, { date: dateAgo(5), kg: 58.4 }, { date: dateAgo(0), kg: 58.7 }],
    },
    {
      ...base, id: 'demo-kofi', name: 'Kofi', createdAt: daysAgo(20), age: 24, sex: 'male', heightCm: 182,
      weightKg: 76, goal: 'performance', activity: 'very_active', sportLevel: 'elite', sessionsPerWeek: 6,
      sessionMinutes: 75, equipment: 'gym', region: 'west_africa', mealsPerDay: 5, sleepHours: 8,
      weights: [{ date: dateAgo(20), kg: 76.5 }, { date: dateAgo(10), kg: 76.2 }, { date: dateAgo(0), kg: 76 }],
    },
  ];
}

export function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as AppState;
  } catch {
    /* état corrompu : on repart des démos */
  }
  return { profiles: demoProfiles(), currentId: null, mode: 'member' };
}

export function save(state: AppState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function reset(): AppState {
  localStorage.removeItem(KEY);
  return load();
}
