import { DISHES, continentOf, nutrientsFor, type Dish, type MealSlot } from './foods';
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

/** Cuisines voisines : proposées en alternance avec la cuisine locale pour varier. */
const NEIGHBOURS: Record<Region, Region[]> = {
  senegal: ['west_africa'],
  west_africa: ['senegal', 'central_africa'],
  central_africa: ['west_africa', 'east_africa'],
  east_africa: ['central_africa', 'southern_africa'],
  southern_africa: ['east_africa', 'central_africa'],
  maghreb: ['mediterranean', 'middle_east'],
  europe: ['mediterranean'],
  mediterranean: ['europe', 'maghreb', 'middle_east'],
  north_america: ['latin_america', 'europe'],
  latin_america: ['caribbean', 'north_america'],
  caribbean: ['latin_america', 'west_africa'],
  americas: [],
  middle_east: ['maghreb', 'mediterranean', 'south_asia'],
  south_asia: ['middle_east', 'southeast_asia'],
  east_asia: ['southeast_asia'],
  southeast_asia: ['east_asia', 'south_asia'],
  asia: [],
  international: [],
};

/** Zones « chez soi » : les anciens choix Amériques et Asie couvrent tout le continent. */
function homeZones(r: Region): Region[] {
  if (r === 'americas') return ['americas', 'north_america', 'latin_america', 'caribbean'];
  if (r === 'asia') return ['asia', 'middle_east', 'south_asia', 'east_asia', 'southeast_asia'];
  return [r];
}

/** 1 = cuisine locale, 2 = pays voisins, 3 = même continent ou plat universel, 4 = autre continent. */
export function tierOf(d: Dish, r: Region): 1 | 2 | 3 | 4 {
  const home = homeZones(r);
  if (d.regions.some((z) => home.includes(z))) return 1;
  if (d.regions.some((z) => NEIGHBOURS[r].includes(z))) return 2;
  const c = continentOf(r);
  if (c !== 'world' && d.regions.some((z) => z !== 'international' && continentOf(z) === c)) return 3;
  // Les plats « partout » passent avant ceux d'un autre continent
  if (d.regions.includes('international')) return 3;
  return 4;
}

export interface PlannedMeal {
  slot: MealSlot;
  dish: Dish;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  alternatives: Dish[];
}

export interface DayPlan {
  day: number;
  meals: PlannedMeal[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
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

/**
 * Pénalité santé : tous les plats respectent déjà la charte bien-être ; on écarte en plus
 * ceux qui conviennent moins à la situation de la personne.
 */
export function healthPenalty(d: Dish, p: Profile): number {
  const energy = d.kcal;
  const carbShare = (d.carbs * 4) / energy;
  const proteinShare = (d.protein * 4) / energy;
  const fatShare = (d.fat * 9) / energy;
  let pen = 0;
  if (p.conditions.includes('diabetes') && carbShare > 0.55) pen += 2;
  if (p.conditions.includes('diabetes') && d.slots.includes('snack') && d.plate.every((i) => i.kind === 'fruit' || i.kind === 'dairy')) pen += 1;
  if ((p.conditions.includes('cholesterol') || p.conditions.includes('cardiovascular')) && (d.tags.includes('red_meat') || fatShare > 0.32)) pen += 2;
  if (p.conditions.includes('kidney') && proteinShare > 0.32) pen += 2;
  if (p.goal === 'lose' && d.kcal > 140) pen += 1;
  if ((p.goal === 'muscle' || p.goal === 'performance') && proteinShare < 0.2) pen += 1;
  if (p.goal === 'gain' && d.kcal < 90) pen += 1;
  return pen;
}

/** Plats autorisés pour ce créneau, du plus local au plus lointain. */
export function candidatesFor(slot: MealSlot, p: Profile): Dish[] {
  const allowed = DISHES.filter((d) => d.slots.includes(slot) && isAllowed(d, p));
  if (allowed.length === 0) return [];
  // On garde les plats les mieux adaptés à la santé, sans trop réduire le choix
  const best = Math.min(...allowed.map((d) => healthPenalty(d, p)));
  const fit = allowed.filter((d) => healthPenalty(d, p) <= best + 1);
  const pool = fit.length >= 3 ? fit : allowed;
  return [...pool].sort((a, b) => tierOf(a, p.region) - tierOf(b, p.region) || healthPenalty(a, p) - healthPenalty(b, p) || a.id.localeCompare(b.id));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffle<T>(list: T[], seed: string): T[] {
  return list
    .map((x, i) => ({ x, k: hash(`${seed}:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((e) => e.x);
}

/** Sur 7 jours : 4 repas de la cuisine locale, 3 venus des pays voisins ou du continent. */
const WEEK_PATTERN = ['home', 'home', 'away', 'home', 'away', 'home', 'away'] as const;

/**
 * Menu de la semaine pour un créneau : chaque plat revient au plus une fois par semaine
 * tant que le choix le permet. Déterministe : un même profil retrouve le même menu.
 */
function weekRotation(pool: Dish[], p: Profile, slotKey: string, week: number, taken = new Set<string>()): Dish[] {
  const seed = `${p.id}:${slotKey}:${week}`;
  // Les plats déjà prévus à un autre repas de la semaine passent en dernier
  const last = (list: Dish[]) => [...list.filter((d) => !taken.has(d.id)), ...list.filter((d) => taken.has(d.id))];
  const home = last(shuffle(pool.filter((d) => tierOf(d, p.region) === 1), `${seed}:h`));
  const near = shuffle(pool.filter((d) => tierOf(d, p.region) === 2), `${seed}:n`);
  const far = shuffle(pool.filter((d) => tierOf(d, p.region) >= 3), `${seed}:f`)
    .sort((a, b) => tierOf(a, p.region) - tierOf(b, p.region));
  const away = last([...near, ...far]);
  const out: Dish[] = [];
  let h = 0, a = 0;
  for (const kind of WEEK_PATTERN) {
    // Quand une liste est épuisée, on puise dans l'autre plutôt que de répéter
    const fromHome = (kind === 'home' && h < home.length) || a >= away.length;
    if (fromHome && h < home.length) out.push(home[h++]);
    else if (a < away.length) out.push(away[a++]);
    else out.push(pool[out.length % pool.length]);
  }
  return out;
}

const PORTION_MIN = 0.5;
const PORTION_MAX = 2.2;

function portion(d: Dish, kcalTarget: number): number {
  const ratio = (kcalTarget / (d.kcal * d.portionG)) * 100;
  const clamped = Math.max(PORTION_MIN, Math.min(PORTION_MAX, ratio));
  return Math.max(10, Math.round((d.portionG * clamped) / 10) * 10);
}

export function planDay(p: Profile, day: number): DayPlan {
  const target = computeIndicators(p).targetKcal;
  const meals: PlannedMeal[] = [];
  const usedToday = new Set<string>();
  const week = Math.floor((day - 1) / 7);
  const pos = (day - 1) % 7;
  const seen = new Map<MealSlot, number>();

  SLOT_SPLIT[p.mealsPerDay].forEach(([slot, share]) => {
    const n = seen.get(slot) ?? 0; // deuxième collation de la journée
    seen.set(slot, n + 1);
    const all = candidatesFor(slot, p);
    if (all.length === 0) return;
    const taken = new Set<string>();
    if (slot === 'dinner') for (const d of weekRotation(candidatesFor('lunch', p), p, 'lunch0', week)) taken.add(d.id);
    const rotation = weekRotation(all, p, `${slot}${n}`, week, taken);
    // Pas deux fois le même plat dans la journée (déjeuner et dîner partagent des plats)
    const inWeek = new Set(rotation.map((d) => d.id));
    const order = [rotation[pos], ...all.filter((d) => !inWeek.has(d.id)), ...rotation.slice(pos + 1), ...rotation.slice(0, pos)];
    const dish = order.find((d) => !usedToday.has(d.id)) ?? rotation[pos];
    usedToday.add(dish.id);
    const grams = portion(dish, target * share);
    meals.push({
      slot,
      dish,
      grams,
      ...nutrientsFor(dish, grams),
      alternatives: all.filter((d) => d.id !== dish.id && !usedToday.has(d.id)).slice(0, 3),
    });
  });

  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber') => meals.reduce((s, m) => s + m[k], 0);
  return { day, meals, kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fiber: sum('fiber') };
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
