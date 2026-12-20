import { DISHES, type Dish, type MealSlot } from './foods';
import { computeIndicators } from './indicators';
import type { Profile, Region } from './types';

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  snack: 'Collation',
  dinner: 'Dîner',
};

const SLOT_SPLIT: Record<Profile['mealsPerDay'], [MealSlot, number][]> = {
  3: [['breakfast', 0.25], ['lunch', 0.4], ['dinner', 0.35]],
  4: [['breakfast', 0.25], ['lunch', 0.35], ['snack', 0.1], ['dinner', 0.3]],
  5: [['breakfast', 0.2], ['snack', 0.1], ['lunch', 0.35], ['snack', 0.1], ['dinner', 0.25]],
};

/** Régions dont la cuisine est familière à l'utilisateur. */
const NEIGHBOURS: Record<Region, Region[]> = {
  senegal: ['senegal', 'west_africa'],
  west_africa: ['west_africa', 'senegal'],
  central_africa: ['central_africa', 'west_africa'],
  maghreb: ['maghreb'],
  europe: ['europe'],
  americas: ['americas'],
  asia: ['asia'],
  international: ['international', 'europe', 'americas', 'asia'],
};

export interface PlannedMeal {
  slot: MealSlot;
  dish: Dish;
  grams: number;
  kcal: number;
  protein: number;
  alternatives: Dish[];
}

export interface DayPlan {
  day: number;
  meals: PlannedMeal[];
  kcal: number;
  protein: number;
}

/** Aliment compatible avec les allergies, le régime et les refus de l'utilisateur ? */
export function isAllowed(d: Dish, p: Profile): boolean {
  if (d.allergens.some((a) => p.allergies.includes(a))) return false;
  const diets = p.diets;
  if ((diets.includes('halal') || diets.includes('no_pork')) && d.tags.includes('pork')) return false;
  if ((diets.includes('vegetarian') || diets.includes('vegan')) && (d.tags.includes('meat') || d.tags.includes('fish'))) return false;
  if (diets.includes('vegan') && d.tags.includes('animal')) return false;
  if (diets.includes('no_fish') && d.tags.includes('fish')) return false;
  const refused = p.refusedFoods.map((f) => f.trim().toLowerCase()).filter(Boolean);
  if (refused.length) {
    const haystack = [d.name, ...d.ingredients.map((i) => i.name)].join(' ').toLowerCase();
    if (refused.some((r) => haystack.includes(r))) return false;
  }
  return true;
}

/** Pénalité santé : plus elle est haute, moins le plat est proposé. */
function healthPenalty(d: Dish, p: Profile): number {
  let pen = 0;
  if (p.conditions.includes('hypertension') && d.tags.includes('high_salt')) pen += 3;
  if (p.conditions.includes('cholesterol') && (d.tags.includes('fried') || d.tags.includes('fatty'))) pen += 3;
  if (p.conditions.includes('diabetes') && d.tags.includes('high_sugar')) pen += 5;
  if (p.goal === 'lose' && (d.tags.includes('fried') || d.tags.includes('high_sugar'))) pen += 2;
  if ((p.goal === 'muscle' || p.goal === 'performance') && d.tags.includes('high_protein')) pen -= 1;
  // La cuisine du pays passe avant celle des pays voisins
  if (!d.regions.includes(p.region)) pen += 1;
  return pen;
}

export function candidatesFor(slot: MealSlot, p: Profile): Dish[] {
  const familiar = NEIGHBOURS[p.region];
  const allowed = DISHES.filter((d) => d.slots.includes(slot) && isAllowed(d, p));
  let pool = allowed.filter((d) => d.regions.some((r) => familiar.includes(r)));
  // Repli sur des plats internationaux seulement si la cuisine locale ne suffit pas
  if (pool.length < 2) pool = [...pool, ...allowed.filter((d) => !pool.includes(d) && d.regions.includes('international'))];
  if (pool.length === 0) pool = allowed;
  return [...pool].sort((a, b) => healthPenalty(a, p) - healthPenalty(b, p) || a.id.localeCompare(b.id));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function pick(pool: Dish[], seed: string, avoid?: string): Dish {
  // Choix déterministe : un même profil retrouve le même menu pour un même jour
  const n = pool.length;
  let idx = hash(seed) % n;
  if (pool[idx].id === avoid && n > 1) idx = (idx + 1) % n;
  return pool[idx];
}

const PORTION_MIN = 0.5;
const PORTION_MAX = 2;

function portion(d: Dish, kcalTarget: number): number {
  const ratio = (kcalTarget / (d.kcal * d.portionG)) * 100;
  const clamped = Math.max(PORTION_MIN, Math.min(PORTION_MAX, ratio));
  return Math.max(10, Math.round((d.portionG * clamped) / 10) * 10);
}

export function planDay(p: Profile, day: number): DayPlan {
  const target = computeIndicators(p).targetKcal;
  const meals: PlannedMeal[] = [];
  const usedToday = new Set<string>();

  SLOT_SPLIT[p.mealsPerDay].forEach(([slot, share], i) => {
    const all = candidatesFor(slot, p);
    if (all.length === 0) return;
    const best = Math.min(...all.map((d) => healthPenalty(d, p)));
    const preferred = all.filter((d) => healthPenalty(d, p) <= best + 0.5 && !usedToday.has(d.id));
    const pool = preferred.length ? preferred : all;
    const yesterday = day > 1 ? pick(pool, `${p.id}:${day - 1}:${i}`) : undefined;
    const dish = pick(pool, `${p.id}:${day}:${i}`, yesterday?.id);
    usedToday.add(dish.id);
    const grams = portion(dish, target * share);
    meals.push({
      slot,
      dish,
      grams,
      kcal: Math.round((dish.kcal * grams) / 100),
      protein: Math.round((dish.protein * grams) / 100),
      alternatives: all.filter((d) => d.id !== dish.id).slice(0, 3),
    });
  });

  return {
    day,
    meals,
    kcal: meals.reduce((s, m) => s + m.kcal, 0),
    protein: meals.reduce((s, m) => s + m.protein, 0),
  };
}

export function planWeek(p: Profile, startDay: number): DayPlan[] {
  return Array.from({ length: 7 }, (_, i) => planDay(p, startDay + i));
}

export interface ShoppingItem {
  name: string;
  grams: number;
}

export function shoppingList(week: DayPlan[]): ShoppingItem[] {
  const totals = new Map<string, number>();
  for (const day of week) {
    for (const m of day.meals) {
      const factor = m.grams / m.dish.portionG;
      for (const ing of m.dish.ingredients) {
        totals.set(ing.name, (totals.get(ing.name) ?? 0) + ing.g * factor);
      }
    }
  }
  return [...totals.entries()]
    .map(([name, g]) => ({ name, grams: Math.ceil(g / 50) * 50 }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
