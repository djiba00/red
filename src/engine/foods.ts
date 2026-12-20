import type { Allergen, Region } from './types';

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type FoodTag =
  | 'meat'
  | 'pork'
  | 'fish'
  | 'animal' // lait, œufs, viande, poisson (exclu pour les végans)
  | 'fried'
  | 'high_salt'
  | 'high_sugar'
  | 'fatty'
  | 'red_meat'
  | 'high_fiber'
  | 'high_protein';

/** Famille nutritionnelle d'un aliment : sert à vérifier l'équilibre de l'assiette. */
export type FoodKind =
  | 'veg'
  | 'fruit'
  | 'legume'
  | 'wholegrain'
  | 'starch'
  | 'protein'
  | 'dairy'
  | 'fat'
  | 'nuts'
  | 'aroma';

interface Food {
  name: string; // nom affiché dans la liste de courses
  kind: FoodKind;
  // Pour 100 g tel que consommé (cuit pour les céréales et légumineuses)
  kcal: number;
  p: number;
  c: number;
  f: number;
  fib: number;
  raw?: number; // poids à acheter / poids consommé (riz cuit → riz sec ≈ 0,4)
  allergens?: Allergen[];
  tags?: FoodTag[];
  omega3?: boolean;
}

/**
 * Valeurs INDICATIVES pour le prototype, d'après les tables de référence (FAO/INFOODS
 * Afrique de l'Ouest, Ciqual, USDA). La version commerciale utilisera des recettes pesées
 * validées par un nutritionniste.
 */
const FOODS = {
  // Céréales complètes et féculents (cuits)
  riz_complet: { name: 'Riz complet', kind: 'wholegrain', kcal: 123, p: 2.7, c: 25.6, f: 1, fib: 1.8, raw: 0.4 },
  mil: { name: 'Mil (grains ou semoule)', kind: 'wholegrain', kcal: 119, p: 3.5, c: 23.7, f: 1, fib: 1.3, raw: 0.35 },
  fonio: { name: 'Fonio', kind: 'wholegrain', kcal: 120, p: 2.5, c: 26, f: 0.4, fib: 1.5, raw: 0.33 },
  sorgho: { name: 'Sorgho', kind: 'wholegrain', kcal: 120, p: 3.8, c: 24, f: 1, fib: 2.5, raw: 0.35 },
  teff: { name: 'Injera de teff', kind: 'wholegrain', kcal: 130, p: 4, c: 26, f: 0.8, fib: 3 },
  couscous_complet: { name: 'Couscous complet', kind: 'wholegrain', kcal: 112, p: 3.8, c: 23, f: 0.4, fib: 2, raw: 0.4, allergens: ['gluten'] },
  boulgour: { name: 'Boulgour', kind: 'wholegrain', kcal: 83, p: 3.1, c: 18.6, f: 0.2, fib: 4.5, raw: 0.4, allergens: ['gluten'] },
  quinoa: { name: 'Quinoa', kind: 'wholegrain', kcal: 120, p: 4.4, c: 21.3, f: 1.9, fib: 2.8, raw: 0.4 },
  avoine: { name: 'Flocons d’avoine', kind: 'wholegrain', kcal: 379, p: 13, c: 67, f: 6.5, fib: 10, allergens: ['gluten'] },
  pain_complet: { name: 'Pain complet', kind: 'wholegrain', kcal: 247, p: 13, c: 41, f: 3.4, fib: 7, allergens: ['gluten'] },
  pita_complet: { name: 'Pain pita complet', kind: 'wholegrain', kcal: 266, p: 9.8, c: 55, f: 2.6, fib: 7.4, allergens: ['gluten'] },
  chapati: { name: 'Chapati de farine complète', kind: 'wholegrain', kcal: 280, p: 10, c: 50, f: 5, fib: 8, allergens: ['gluten'] },
  pates_completes: { name: 'Pâtes complètes', kind: 'wholegrain', kcal: 149, p: 6, c: 30, f: 1.7, fib: 3.9, raw: 0.4, allergens: ['gluten'] },
  tortilla_mais: { name: 'Tortillas de maïs', kind: 'wholegrain', kcal: 218, p: 5.7, c: 44.6, f: 2.9, fib: 6.3 },
  mais: { name: 'Maïs (épi ou grains)', kind: 'wholegrain', kcal: 96, p: 3.4, c: 21, f: 1.5, fib: 2.4 },
  besan: { name: 'Farine de pois chiches', kind: 'legume', kcal: 387, p: 22, c: 58, f: 6.7, fib: 10.8 },
  patate_douce: { name: 'Patate douce', kind: 'starch', kcal: 90, p: 2, c: 20.7, f: 0.2, fib: 3.3 },
  igname: { name: 'Igname', kind: 'starch', kcal: 116, p: 1.5, c: 27.5, f: 0.1, fib: 3.9 },
  plantain: { name: 'Banane plantain', kind: 'starch', kcal: 116, p: 0.8, c: 31, f: 0.2, fib: 2.3 },
  attieke: { name: 'Attiéké', kind: 'starch', kcal: 150, p: 1, c: 36, f: 0.3, fib: 2 },
  pdt: { name: 'Pommes de terre', kind: 'starch', kcal: 87, p: 1.9, c: 20, f: 0.1, fib: 1.8 },

  // Légumineuses (cuites) et soja
  niebe: { name: 'Niébé (haricots à œil noir)', kind: 'legume', kcal: 116, p: 7.7, c: 20.8, f: 0.5, fib: 6.5, raw: 0.4 },
  lentilles: { name: 'Lentilles', kind: 'legume', kcal: 116, p: 9, c: 20, f: 0.4, fib: 7.9, raw: 0.4 },
  pois_chiches: { name: 'Pois chiches', kind: 'legume', kcal: 164, p: 8.9, c: 27, f: 2.6, fib: 7.6, raw: 0.4 },
  haricots_rouges: { name: 'Haricots rouges', kind: 'legume', kcal: 127, p: 8.7, c: 22.8, f: 0.5, fib: 7.4, raw: 0.4 },
  haricots_noirs: { name: 'Haricots noirs', kind: 'legume', kcal: 132, p: 8.9, c: 23.7, f: 0.5, fib: 8.7, raw: 0.4 },
  feves: { name: 'Fèves', kind: 'legume', kcal: 110, p: 7.6, c: 19.7, f: 0.4, fib: 5.4, raw: 0.4 },
  edamame: { name: 'Edamame (fèves de soja)', kind: 'legume', kcal: 121, p: 11.9, c: 8.9, f: 5.2, fib: 5.2, allergens: ['soy'] },
  tofu: { name: 'Tofu ferme', kind: 'protein', kcal: 144, p: 15.8, c: 2.8, f: 8.7, fib: 2.3, allergens: ['soy'] },

  // Protéines animales (cuites sans friture)
  poisson_blanc: { name: 'Poisson blanc (thiof, mérou, colin…)', kind: 'protein', kcal: 105, p: 22, c: 0, f: 1.5, fib: 0, allergens: ['fish'], tags: ['fish', 'animal'] },
  poisson_gras: { name: 'Sardines ou maquereau frais', kind: 'protein', kcal: 190, p: 25, c: 0, f: 11, fib: 0, allergens: ['fish'], tags: ['fish', 'animal'], omega3: true },
  saumon: { name: 'Saumon', kind: 'protein', kcal: 206, p: 22, c: 0, f: 13, fib: 0, allergens: ['fish'], tags: ['fish', 'animal'], omega3: true },
  thon: { name: 'Thon au naturel', kind: 'protein', kcal: 116, p: 26, c: 0, f: 1, fib: 0, allergens: ['fish'], tags: ['fish', 'animal'] },
  crevettes: { name: 'Crevettes', kind: 'protein', kcal: 99, p: 24, c: 0.2, f: 0.3, fib: 0, allergens: ['shellfish'], tags: ['fish', 'animal'] },
  poulet: { name: 'Blanc de poulet', kind: 'protein', kcal: 165, p: 31, c: 0, f: 3.6, fib: 0, tags: ['meat', 'animal'] },
  dinde: { name: 'Escalope de dinde', kind: 'protein', kcal: 135, p: 30, c: 0, f: 1, fib: 0, tags: ['meat', 'animal'] },
  boeuf: { name: 'Bœuf maigre', kind: 'protein', kcal: 170, p: 26, c: 0, f: 7, fib: 0, tags: ['meat', 'animal', 'red_meat'] },
  oeuf: { name: 'Œufs', kind: 'protein', kcal: 143, p: 12.6, c: 0.7, f: 9.5, fib: 0, allergens: ['egg'], tags: ['animal'] },
  yaourt: { name: 'Yaourt nature', kind: 'dairy', kcal: 61, p: 3.5, c: 4.7, f: 3.3, fib: 0, allergens: ['lactose'], tags: ['animal'] },
  skyr: { name: 'Yaourt grec 0 % ou skyr', kind: 'dairy', kcal: 63, p: 11, c: 4, f: 0.2, fib: 0, allergens: ['lactose'], tags: ['animal'] },
  lait_caille: { name: 'Lait caillé nature (non sucré)', kind: 'dairy', kcal: 60, p: 3.3, c: 4.5, f: 3.2, fib: 0, allergens: ['lactose'], tags: ['animal'] },
  lait: { name: 'Lait demi-écrémé', kind: 'dairy', kcal: 46, p: 3.3, c: 4.8, f: 1.6, fib: 0, allergens: ['lactose'], tags: ['animal'] },
  lait_soja: { name: 'Boisson soja nature', kind: 'dairy', kcal: 40, p: 3.3, c: 2, f: 1.8, fib: 0.5, allergens: ['soy'] },

  // Légumes
  feuilles: { name: 'Feuilles vertes (épinards, chou vert, feuilles de patate…)', kind: 'veg', kcal: 23, p: 2.9, c: 3.6, f: 0.4, fib: 2.2 },
  moringa: { name: 'Feuilles de moringa (nebedaye)', kind: 'veg', kcal: 64, p: 9.4, c: 8.3, f: 1.4, fib: 2 },
  gombo: { name: 'Gombo', kind: 'veg', kcal: 33, p: 1.9, c: 7, f: 0.2, fib: 3.2 },
  aubergine: { name: 'Aubergine', kind: 'veg', kcal: 25, p: 1, c: 6, f: 0.2, fib: 3 },
  carotte: { name: 'Carottes', kind: 'veg', kcal: 41, p: 0.9, c: 9.6, f: 0.2, fib: 2.8 },
  chou: { name: 'Chou', kind: 'veg', kcal: 25, p: 1.3, c: 5.8, f: 0.1, fib: 2.5 },
  tomate: { name: 'Tomates', kind: 'veg', kcal: 18, p: 0.9, c: 3.9, f: 0.2, fib: 1.2 },
  oignon: { name: 'Oignons', kind: 'veg', kcal: 40, p: 1.1, c: 9.3, f: 0.1, fib: 1.7 },
  poivron: { name: 'Poivrons', kind: 'veg', kcal: 26, p: 1, c: 6, f: 0.3, fib: 2.1 },
  courgette: { name: 'Courgettes', kind: 'veg', kcal: 17, p: 1.2, c: 3.1, f: 0.3, fib: 1 },
  brocoli: { name: 'Brocoli', kind: 'veg', kcal: 34, p: 2.8, c: 6.6, f: 0.4, fib: 2.6 },
  haricots_verts: { name: 'Haricots verts', kind: 'veg', kcal: 31, p: 1.8, c: 7, f: 0.2, fib: 2.7 },
  crudites: { name: 'Crudités (salade, concombre)', kind: 'veg', kcal: 15, p: 0.9, c: 3, f: 0.1, fib: 1.2 },
  courge: { name: 'Courge (butternut, giraumon)', kind: 'veg', kcal: 45, p: 1, c: 11.7, f: 0.1, fib: 2 },
  champignons: { name: 'Champignons', kind: 'veg', kcal: 22, p: 3.1, c: 3.3, f: 0.3, fib: 1 },
  aromates: { name: 'Aromates (ail, gingembre, herbes, citron, épices)', kind: 'aroma', kcal: 40, p: 1.5, c: 8, f: 0.3, fib: 2 },

  // Fruits
  mangue: { name: 'Mangue', kind: 'fruit', kcal: 60, p: 0.8, c: 15, f: 0.4, fib: 1.6 },
  banane: { name: 'Bananes', kind: 'fruit', kcal: 89, p: 1.1, c: 23, f: 0.3, fib: 2.6 },
  papaye: { name: 'Papaye', kind: 'fruit', kcal: 43, p: 0.5, c: 11, f: 0.3, fib: 1.7 },
  orange: { name: 'Oranges', kind: 'fruit', kcal: 47, p: 0.9, c: 12, f: 0.1, fib: 2.4 },
  pomme: { name: 'Pommes', kind: 'fruit', kcal: 52, p: 0.3, c: 14, f: 0.2, fib: 2.4 },
  fruits_rouges: { name: 'Fruits rouges', kind: 'fruit', kcal: 45, p: 1, c: 10, f: 0.4, fib: 4 },
  baobab: { name: 'Poudre de bouye (pain de singe)', kind: 'fruit', kcal: 250, p: 2.5, c: 35, f: 0.5, fib: 45 },

  // Bonnes graisses, oléagineux et graines
  huile_olive: { name: 'Huile d’olive', kind: 'fat', kcal: 884, p: 0, c: 0, f: 100, fib: 0 },
  huile_colza: { name: 'Huile de colza', kind: 'fat', kcal: 884, p: 0, c: 0, f: 100, fib: 0, omega3: true },
  avocat: { name: 'Avocat', kind: 'fat', kcal: 160, p: 2, c: 8.5, f: 14.7, fib: 6.7 },
  arachides: { name: 'Arachides grillées non salées', kind: 'nuts', kcal: 585, p: 24, c: 16, f: 50, fib: 8, allergens: ['peanut'] },
  pate_arachide: { name: 'Pâte d’arachide 100 %', kind: 'nuts', kcal: 588, p: 25, c: 20, f: 50, fib: 6, allergens: ['peanut'] },
  amandes: { name: 'Amandes', kind: 'nuts', kcal: 579, p: 21, c: 22, f: 50, fib: 12.5, allergens: ['nuts'] },
  cajou: { name: 'Noix de cajou', kind: 'nuts', kcal: 553, p: 18, c: 30, f: 44, fib: 3.3, allergens: ['nuts'] },
  noix: { name: 'Cerneaux de noix', kind: 'nuts', kcal: 654, p: 15, c: 14, f: 65, fib: 6.7, allergens: ['nuts'], omega3: true },
  tahini: { name: 'Purée de sésame (tahini)', kind: 'nuts', kcal: 595, p: 17, c: 21, f: 54, fib: 9 },
  chia: { name: 'Graines de chia', kind: 'nuts', kcal: 486, p: 17, c: 42, f: 31, fib: 34, omega3: true },
} satisfies Record<string, Food>;

type FoodKey = keyof typeof FOODS;

export interface Ingredient {
  name: string;
  g: number; // grammes à acheter pour la portion de référence
}

export interface PlateItem {
  name: string;
  g: number; // grammes dans l'assiette
  kind: FoodKind;
}

export interface Dish {
  id: string;
  name: string;
  regions: Region[];
  slots: MealSlot[];
  // Pour 100 g de plat
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  portionG: number;
  allergens: Allergen[];
  tags: FoodTag[];
  ingredients: Ingredient[];
  plate: PlateItem[];
  /** Ce que le plat apporte au corps, en clair (« Moitié légumes », « Riche en fibres »…). */
  benefits: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function dish(id: string, name: string, regions: Region[], slots: MealSlot[], items: [FoodKey, number][]): Dish {
  let kcal = 0, p = 0, c = 0, f = 0, fib = 0, total = 0;
  const allergens = new Set<Allergen>();
  const tags = new Set<FoodTag>();
  for (const [key, g] of items) {
    const food: Food = FOODS[key];
    kcal += (food.kcal * g) / 100;
    p += (food.p * g) / 100;
    c += (food.c * g) / 100;
    f += (food.f * g) / 100;
    fib += (food.fib * g) / 100;
    total += g;
    food.allergens?.forEach((a) => allergens.add(a));
    food.tags?.forEach((t) => tags.add(t));
  }
  if ((p * 4) / kcal >= 0.25) tags.add('high_protein');
  if (fib >= 8) tags.add('high_fiber');
  if ((f * 9) / kcal > 0.35) tags.add('fatty');

  const plate: PlateItem[] = items.map(([key, g]) => ({ name: FOODS[key].name, g, kind: FOODS[key].kind }));
  const d: Dish = {
    id, name, regions, slots,
    kcal: Math.round((kcal / total) * 100),
    protein: r1((p / total) * 100),
    carbs: r1((c / total) * 100),
    fat: r1((f / total) * 100),
    fiber: r1((fib / total) * 100),
    portionG: total,
    allergens: [...allergens],
    tags: [...tags],
    ingredients: items.map(([key, g]) => {
      const food: Food = FOODS[key];
      return { name: food.name, g: Math.round(g * (food.raw ?? 1)) };
    }),
    plate,
    benefits: [],
  };
  d.benefits = benefitsOf(d, items.some(([key]) => (FOODS[key] as Food).omega3));
  return d;
}

/** Part des légumes dans l'assiette (en poids, hors matières grasses). */
export function vegShare(d: Dish): number {
  const solid = d.plate.filter((i) => i.kind !== 'fat' || i.name === FOODS.avocat.name);
  const veg = solid.filter((i) => i.kind === 'veg' || i.kind === 'aroma').reduce((s, i) => s + i.g, 0);
  return veg / solid.reduce((s, i) => s + i.g, 0);
}

/** Valeurs pour une portion donnée. */
export function nutrientsFor(d: Dish, grams: number) {
  const k = grams / 100;
  return {
    kcal: Math.round(d.kcal * k),
    protein: Math.round(d.protein * k),
    carbs: Math.round(d.carbs * k),
    fat: Math.round(d.fat * k),
    fiber: Math.round(d.fiber * k),
  };
}

function benefitsOf(d: Dish, omega3: boolean): string[] {
  const has = (k: FoodKind) => d.plate.some((i) => i.kind === k);
  const per = nutrientsFor(d, d.portionG);
  const out: string[] = [];
  const share = vegShare(d);
  if (share >= 0.45) out.push('Moitié légumes');
  else if (share >= 0.3) out.push('Un tiers de légumes');
  if (d.tags.includes('fish') || d.tags.includes('meat') || d.plate.some((i) => i.name === FOODS.tofu.name || i.name === FOODS.oeuf.name)) out.push('Protéines maigres');
  if (has('legume')) out.push('Légumineuses');
  if (has('wholegrain')) out.push('Céréales complètes');
  if (has('starch') && !has('wholegrain')) out.push('Féculent peu transformé');
  if (has('fruit')) out.push('Fruit frais');
  if (has('dairy')) out.push('Calcium');
  if (omega3) out.push('Oméga-3');
  else if (has('nuts') || d.plate.some((i) => i.kind === 'fat')) out.push('Bonnes graisses');
  if (per.fiber >= 8) out.push('Riche en fibres');
  return out;
}

/**
 * Charte « bien-être » : chaque plat proposé doit la respecter. Renvoie la liste des
 * écarts (vide si le plat est conforme). Vérifiée par les tests pour toute la base.
 */
export function wellnessIssues(d: Dish): string[] {
  const n = nutrientsFor(d, d.portionG);
  const pEnergy = (n.protein * 4) / n.kcal;
  const fEnergy = (d.fat * d.portionG * 9) / 100 / n.kcal;
  const issues: string[] = [];
  if (d.tags.some((t) => t === 'fried' || t === 'high_salt' || t === 'high_sugar' || t === 'pork')) issues.push('friture, sel ou sucre ajouté');
  const main = d.slots.some((s) => s === 'lunch' || s === 'dinner');
  if (main) {
    if (vegShare(d) < 0.3) issues.push('moins d’un tiers de légumes');
    if (pEnergy < 0.15) issues.push('protéines < 15 % de l’énergie');
    if (fEnergy > 0.35) issues.push('lipides > 35 % de l’énergie');
    if (n.fiber < 6) issues.push('fibres < 6 g');
    if (n.kcal < 300 || n.kcal > 650) issues.push('portion hors 300–650 kcal');
  }
  if (d.slots.includes('breakfast')) {
    if (n.fiber < 4) issues.push('fibres < 4 g au petit-déjeuner');
    if (n.protein < 10) issues.push('protéines < 10 g au petit-déjeuner');
    if (fEnergy > 0.35) issues.push('lipides > 35 % de l’énergie');
  }
  if (d.slots.includes('snack')) {
    if (n.kcal < 80 || n.kcal > 260) issues.push('collation hors 80–260 kcal');
    if (n.fiber < 3 && n.protein < 6) issues.push('collation sans fibres ni protéines');
  }
  return issues;
}

const B: MealSlot[] = ['breakfast'];
const L: MealSlot[] = ['lunch'];
const D: MealSlot[] = ['dinner'];
const LD: MealSlot[] = ['lunch', 'dinner'];
const S: MealSlot[] = ['snack'];

export const DISHES: Dish[] = [
  // ---------- Sénégal ----------
  dish('mil-caille-bouye', 'Bouillie de mil au lait caillé, bouye et mangue', ['senegal'], B,
    [['mil', 200], ['lait_caille', 150], ['baobab', 10], ['mangue', 80]]),
  dish('oeufs-moringa', 'Œufs brouillés au moringa, pain complet et papaye', ['senegal', 'west_africa'], B,
    [['oeuf', 100], ['moringa', 30], ['pain_complet', 60], ['papaye', 150]]),
  dish('fonio-poisson-legumes', 'Fonio, poisson grillé et légumes vapeur (chou, carotte, aubergine)', ['senegal', 'west_africa'], L,
    [['fonio', 150], ['poisson_blanc', 140], ['chou', 80], ['carotte', 70], ['aubergine', 80], ['aromates', 20], ['huile_olive', 8]]),
  dish('riz-complet-poulet-citron', 'Riz complet, poulet grillé aux oignons citronnés et haricots verts', ['senegal'], LD,
    [['riz_complet', 150], ['poulet', 130], ['oignon', 100], ['haricots_verts', 100], ['aromates', 20], ['huile_olive', 8]]),
  dish('niebe-gombo-mil', 'Ragoût de niébé, gombo et feuilles vertes, mil', ['senegal', 'west_africa'], D,
    [['niebe', 180], ['gombo', 100], ['feuilles', 100], ['tomate', 80], ['mil', 120], ['aromates', 20], ['huile_colza', 8]]),
  dish('sardines-patate-crudites', 'Sardines grillées, patate douce et salade de crudités', ['senegal'], D,
    [['poisson_gras', 100], ['patate_douce', 180], ['crudites', 120], ['tomate', 80], ['aromates', 15], ['huile_olive', 3]]),

  dish('poulet-fonio-legumes', 'Brochettes de poulet, fonio aux légumes et sauce tomate-oignon', ['senegal'], L,
    [['poulet', 120], ['fonio', 140], ['courgette', 80], ['carotte', 70], ['tomate', 80], ['oignon', 40], ['aromates', 15], ['huile_olive', 6]]),
  dish('salade-niebe-poisson', 'Salade tiède de niébé, poisson grillé, tomate et concombre', ['senegal'], L,
    [['niebe', 120], ['poisson_blanc', 110], ['tomate', 100], ['crudites', 100], ['oignon', 30], ['aromates', 15], ['huile_olive', 6]]),
  dish('mil-poisson-legumes', 'Couscous de mil, poisson vapeur et sauce légumes (chou, carotte, gombo)', ['senegal'], D,
    [['mil', 150], ['poisson_blanc', 120], ['chou', 80], ['carotte', 60], ['gombo', 60], ['tomate', 60], ['aromates', 15], ['huile_colza', 5]]),
  dish('mil-soja-mangue', 'Bouillie de mil au lait de soja, mangue et graines de chia', ['senegal', 'west_africa', 'international'], B,
    [['mil', 200], ['lait_soja', 150], ['mangue', 80], ['chia', 10]]),

  // ---------- Afrique de l'Ouest ----------
  dish('bouillie-mil-arachide', 'Bouillie de mil au lait, banane et arachides concassées', ['west_africa', 'senegal'], B,
    [['mil', 200], ['lait', 150], ['arachides', 15], ['banane', 60]]),
  dish('attieke-poisson-crudites', 'Attiéké, poisson braisé sans friture et crudités', ['west_africa'], L,
    [['attieke', 150], ['poisson_blanc', 140], ['crudites', 100], ['tomate', 80], ['oignon', 40], ['poivron', 50], ['aromates', 15], ['huile_colza', 6]]),
  dish('igname-poulet-feuilles', 'Igname vapeur, poulet et sauce feuilles au gombo', ['west_africa', 'central_africa'], L,
    [['igname', 180], ['poulet', 120], ['feuilles', 120], ['gombo', 80], ['tomate', 60], ['aromates', 20], ['huile_colza', 8]]),
  dish('haricots-plantain', 'Haricots rouges aux légumes et plantain vapeur', ['west_africa'], D,
    [['haricots_rouges', 180], ['plantain', 120], ['carotte', 80], ['poivron', 60], ['feuilles', 80], ['tomate', 60], ['aromates', 15], ['huile_colza', 8]]),
  dish('brochettes-poulet-mais', 'Brochettes de poulet épicées, maïs grillé et salade tomate-oignon', ['west_africa'], LD,
    [['poulet', 130], ['mais', 150], ['tomate', 100], ['oignon', 40], ['crudites', 80], ['aromates', 15], ['huile_olive', 5]]),

  // ---------- Afrique centrale ----------
  dish('pain-avocat-oeuf', 'Pain complet, avocat, œuf et papaye', ['central_africa'], B,
    [['pain_complet', 60], ['avocat', 40], ['oeuf', 55], ['papaye', 150]]),
  dish('poisson-feuilles-plantain', 'Poisson à l’étouffée, feuilles vertes à l’arachide légère et plantain', ['central_africa'], L,
    [['poisson_blanc', 140], ['feuilles', 150], ['pate_arachide', 15], ['plantain', 150], ['oignon', 40], ['tomate', 60], ['aromates', 15]]),
  dish('poulet-legumes-plantain', 'Poulet grillé, poêlée de carottes, haricots verts et poivrons, plantain', ['central_africa'], LD,
    [['poulet', 130], ['carotte', 80], ['haricots_verts', 100], ['poivron', 60], ['plantain', 140], ['aromates', 15], ['huile_colza', 8]]),
  dish('soupe-poisson-legumes', 'Soupe de poisson aux légumes et feuilles, riz complet', ['central_africa'], D,
    [['poisson_blanc', 130], ['courgette', 100], ['carotte', 80], ['feuilles', 80], ['tomate', 80], ['riz_complet', 120], ['aromates', 20], ['huile_colza', 5]]),
  dish('lentilles-epinards-igname', 'Lentilles aux épinards et tomate, igname vapeur', ['central_africa'], D,
    [['lentilles', 180], ['feuilles', 120], ['tomate', 80], ['igname', 130], ['aromates', 15], ['huile_colza', 8]]),

  // ---------- Afrique de l'Est ----------
  dish('porridge-sorgho', 'Porridge de sorgho au lait, banane et graines de chia', ['east_africa'], B,
    [['sorgho', 200], ['lait', 150], ['banane', 60], ['chia', 10]]),
  dish('injera-lentilles', 'Injera de teff, lentilles corail épicées et légumes', ['east_africa'], L,
    [['teff', 150], ['lentilles', 150], ['chou', 100], ['carotte', 80], ['feuilles', 60], ['aromates', 15], ['huile_colza', 8]]),
  dish('poisson-chou-vert-mais', 'Poisson grillé, chou vert sauté et maïs', ['east_africa'], LD,
    [['poisson_blanc', 140], ['feuilles', 150], ['tomate', 60], ['oignon', 40], ['mais', 150], ['aromates', 10], ['huile_colza', 6]]),
  dish('riz-epices-poulet', 'Riz complet aux épices, poulet et salade tomate-oignon-carotte', ['east_africa'], D,
    [['riz_complet', 150], ['poulet', 110], ['tomate', 100], ['oignon', 50], ['crudites', 80], ['carotte', 60], ['aromates', 15], ['huile_colza', 6]]),
  dish('haricots-patate-douce', 'Ragoût de haricots aux légumes et patate douce', ['east_africa'], D,
    [['haricots_rouges', 170], ['patate_douce', 150], ['carotte', 80], ['feuilles', 100], ['tomate', 80], ['aromates', 15], ['huile_colza', 6]]),

  // ---------- Afrique australe ----------
  dish('oeufs-epinards-pain', 'Œufs brouillés aux épinards et tomate, pain complet', ['southern_africa'], B,
    [['oeuf', 110], ['feuilles', 80], ['tomate', 80], ['pain_complet', 70]]),
  dish('boeuf-courge-patate', 'Bœuf maigre grillé, haricots verts, courge et patate douce', ['southern_africa'], L,
    [['boeuf', 110], ['haricots_verts', 120], ['courge', 120], ['patate_douce', 120], ['aromates', 10], ['huile_olive', 5]]),
  dish('bouillon-feuilles-poisson', 'Bouillon de brèdes au poisson, riz complet', ['southern_africa'], LD,
    [['poisson_blanc', 130], ['feuilles', 150], ['tomate', 80], ['riz_complet', 140], ['aromates', 20], ['huile_colza', 4]]),
  dish('curry-lentilles-courge', 'Curry doux de lentilles et butternut, riz complet', ['southern_africa'], D,
    [['lentilles', 150], ['courge', 150], ['feuilles', 80], ['riz_complet', 100], ['aromates', 15], ['huile_colza', 6]]),
  dish('poulet-legumes-epices', 'Poulet grillé, poêlée de légumes épicés aux haricots et maïs', ['southern_africa'], L,
    [['poulet', 120], ['carotte', 80], ['poivron', 80], ['haricots_rouges', 60], ['tomate', 60], ['mais', 100], ['aromates', 10], ['huile_colza', 6]]),

  // ---------- Maghreb ----------
  dish('oeufs-tomate-poivron', 'Œufs pochés à la tomate et au poivron, pain complet', ['maghreb', 'middle_east'], B,
    [['oeuf', 110], ['tomate', 120], ['poivron', 80], ['oignon', 40], ['pain_complet', 60], ['aromates', 10]]),
  dish('couscous-complet-poulet', 'Couscous complet aux légumes vapeur, pois chiches et poulet', ['maghreb'], L,
    [['couscous_complet', 160], ['poulet', 110], ['carotte', 80], ['courgette', 100], ['chou', 60], ['pois_chiches', 60], ['aromates', 15], ['huile_olive', 6]]),
  dish('poisson-papillote-boulgour', 'Poisson en papillote tomate-poivron-citron, boulgour', ['maghreb', 'mediterranean'], LD,
    [['poisson_blanc', 140], ['tomate', 100], ['poivron', 80], ['courgette', 80], ['boulgour', 150], ['aromates', 15], ['huile_olive', 7]]),
  dish('soupe-lentilles-pois-chiches', 'Soupe de lentilles, pois chiches et légumes, pain complet', ['maghreb'], D,
    [['lentilles', 120], ['pois_chiches', 60], ['tomate', 120], ['carotte', 60], ['courgette', 60], ['aromates', 20], ['huile_olive', 5], ['pain_complet', 40]]),
  dish('dinde-salade-pois-chiches', 'Brochettes de dinde, salade tomate-concombre et pois chiches', ['maghreb'], D,
    [['dinde', 120], ['tomate', 120], ['crudites', 120], ['pois_chiches', 100], ['aromates', 15], ['huile_olive', 6]]),

  // ---------- Europe ----------
  dish('porridge-fruits-rouges', 'Porridge d’avoine, fruits rouges et noix', ['europe', 'north_america'], B,
    [['avoine', 50], ['lait', 200], ['fruits_rouges', 100], ['noix', 10]]),
  dish('tartine-oeuf-avocat', 'Tartine de pain complet, œuf poché, avocat et tomate', ['europe', 'north_america'], B,
    [['pain_complet', 80], ['oeuf', 60], ['avocat', 30], ['tomate', 80]]),
  dish('saumon-quinoa-brocoli', 'Saumon au four, quinoa et brocoli', ['europe', 'north_america'], LD,
    [['saumon', 100], ['quinoa', 150], ['brocoli', 150], ['aromates', 10]]),
  dish('poulet-lentilles-carottes', 'Poulet rôti, lentilles vertes, carottes et salade', ['europe'], L,
    [['poulet', 110], ['lentilles', 130], ['carotte', 100], ['crudites', 80], ['aromates', 10], ['huile_olive', 6]]),
  dish('omelette-champignons-pdt', 'Omelette aux champignons et épinards, pommes de terre vapeur et salade', ['europe'], D,
    [['oeuf', 110], ['champignons', 80], ['feuilles', 80], ['pdt', 150], ['crudites', 80]]),
  dish('veloute-pois-chiches', 'Velouté de légumes, pois chiches rôtis et pain complet', ['europe'], D,
    [['courge', 150], ['carotte', 80], ['courgette', 100], ['oignon', 40], ['pois_chiches', 100], ['pain_complet', 50], ['huile_olive', 5]]),
  dish('pates-thon-legumes', 'Pâtes complètes au thon, tomates et courgettes', ['europe', 'mediterranean'], LD,
    [['pates_completes', 150], ['thon', 90], ['tomate', 120], ['courgette', 120], ['aromates', 10], ['huile_olive', 6]]),

  // ---------- Méditerranée ----------
  dish('skyr-pomme-avoine', 'Yaourt grec, pomme, flocons d’avoine et noix', ['mediterranean', 'europe'], B,
    [['skyr', 170], ['pomme', 100], ['avoine', 30], ['noix', 10]]),
  dish('bol-boulgour-poulet', 'Bol de boulgour, poulet grillé, crudités et pois chiches', ['mediterranean', 'middle_east'], L,
    [['boulgour', 150], ['poulet', 100], ['tomate', 100], ['crudites', 100], ['poivron', 60], ['pois_chiches', 50], ['aromates', 10], ['huile_olive', 6]]),
  dish('poisson-legumes-grilles', 'Poisson grillé, aubergine, courgette et poivron grillés, pommes de terre', ['mediterranean'], LD,
    [['poisson_blanc', 150], ['aubergine', 100], ['courgette', 100], ['poivron', 80], ['pdt', 150], ['aromates', 10], ['huile_olive', 8]]),
  dish('minestrone-haricots', 'Soupe de légumes aux haricots et pâtes complètes', ['mediterranean', 'europe'], D,
    [['haricots_rouges', 100], ['pates_completes', 60], ['courgette', 100], ['carotte', 80], ['tomate', 100], ['feuilles', 60], ['aromates', 10], ['huile_olive', 6]]),
  dish('crevettes-quinoa', 'Crevettes à l’ail, quinoa et légumes du soleil', ['mediterranean'], D,
    [['crevettes', 130], ['quinoa', 130], ['courgette', 100], ['tomate', 100], ['poivron', 60], ['aromates', 10], ['huile_olive', 6]]),

  // ---------- Amérique du Nord ----------
  dish('avoine-pomme-amandes', 'Flocons d’avoine, pomme à la cannelle, yaourt et amandes', ['north_america'], B,
    [['avoine', 50], ['yaourt', 125], ['pomme', 100], ['amandes', 10]]),
  dish('bol-dinde-patate', 'Bol dinde, patate douce rôtie, brocoli et avocat', ['north_america'], L,
    [['dinde', 110], ['patate_douce', 150], ['brocoli', 120], ['avocat', 30], ['crudites', 50]]),
  dish('salade-kale-quinoa-poulet', 'Salade de chou kale, quinoa, poulet grillé, pomme et noix', ['north_america'], L,
    [['feuilles', 100], ['crudites', 60], ['quinoa', 120], ['poulet', 100], ['pomme', 60], ['noix', 8], ['aromates', 10], ['huile_olive', 6]]),
  dish('saumon-riz-haricots-verts', 'Saumon grillé, riz complet et haricots verts', ['north_america'], D,
    [['saumon', 100], ['riz_complet', 120], ['haricots_verts', 150], ['aromates', 10]]),
  dish('chili-dinde-haricots', 'Chili de dinde aux haricots et légumes, riz complet', ['north_america', 'latin_america'], D,
    [['dinde', 90], ['haricots_rouges', 130], ['tomate', 150], ['poivron', 80], ['oignon', 50], ['riz_complet', 80], ['aromates', 10], ['huile_colza', 4]]),

  // ---------- Amérique latine ----------
  dish('oeufs-haricots-noirs', 'Œufs brouillés, haricots noirs, tomate et tortilla de maïs', ['latin_america'], B,
    [['oeuf', 100], ['haricots_noirs', 80], ['tomate', 80], ['tortilla_mais', 40]]),
  dish('bol-haricots-noirs-poulet', 'Bol haricots noirs, riz complet, poulet et salsa tomate-avocat', ['latin_america'], L,
    [['haricots_noirs', 120], ['riz_complet', 100], ['poulet', 80], ['tomate', 100], ['oignon', 30], ['avocat', 30], ['crudites', 60], ['aromates', 10]]),
  dish('poisson-citron-vert-patate', 'Poisson poché au citron vert, patate douce et maïs', ['latin_america'], LD,
    [['poisson_blanc', 140], ['oignon', 40], ['crudites', 80], ['tomate', 60], ['aromates', 20], ['patate_douce', 150], ['mais', 60]]),
  dish('quinoa-legumes-oeuf', 'Quinoa aux légumes sautés, haricots rouges et œuf', ['latin_america'], D,
    [['quinoa', 120], ['haricots_rouges', 80], ['courgette', 100], ['poivron', 80], ['mais', 50], ['oeuf', 50], ['huile_olive', 5]]),
  dish('tacos-poisson-chou', 'Tacos de poisson grillé, chou croquant et salsa', ['latin_america', 'north_america'], D,
    [['tortilla_mais', 60], ['poisson_blanc', 120], ['chou', 100], ['tomate', 80], ['avocat', 25], ['aromates', 15]]),

  // ---------- Caraïbes ----------
  dish('papaye-yaourt-cajou', 'Bol papaye, yaourt, flocons d’avoine et noix de cajou', ['caribbean'], B,
    [['papaye', 150], ['yaourt', 125], ['avoine', 35], ['cajou', 10]]),
  dish('poisson-court-bouillon', 'Poisson en court-bouillon léger, riz complet, haricots rouges et haricots verts', ['caribbean'], L,
    [['poisson_blanc', 130], ['tomate', 100], ['poivron', 60], ['oignon', 40], ['aromates', 20], ['riz_complet', 100], ['haricots_rouges', 60], ['haricots_verts', 80]]),
  dish('poulet-epices-patate-chou', 'Poulet grillé aux épices, patate douce et chou sauté', ['caribbean'], LD,
    [['poulet', 120], ['patate_douce', 150], ['chou', 120], ['carotte', 60], ['aromates', 15], ['huile_colza', 5]]),
  dish('soupe-giraumon-lentilles', 'Soupe de giraumon, lentilles et feuilles, plantain', ['caribbean'], D,
    [['courge', 150], ['lentilles', 120], ['feuilles', 100], ['gombo', 60], ['tomate', 80], ['plantain', 100], ['aromates', 15], ['huile_colza', 5]]),
  dish('crevettes-riz-legumes', 'Crevettes sautées, riz complet et légumes croquants', ['caribbean', 'southeast_asia'], D,
    [['crevettes', 130], ['riz_complet', 120], ['poivron', 80], ['haricots_verts', 80], ['carotte', 60], ['aromates', 10], ['huile_colza', 5]]),

  // ---------- Moyen-Orient ----------
  dish('feves-oeuf-pita', 'Fèves au citron et cumin, œuf, crudités et pita complète', ['middle_east', 'maghreb'], B,
    [['feves', 120], ['oeuf', 50], ['tomate', 80], ['crudites', 50], ['pita_complet', 40], ['huile_olive', 4]]),
  dish('taboule-poulet', 'Taboulé très vert, poulet grillé et houmous', ['middle_east'], L,
    [['boulgour', 120], ['aromates', 40], ['tomate', 100], ['crudites', 80], ['poulet', 110], ['pois_chiches', 50], ['tahini', 10], ['huile_olive', 5]]),
  dish('lentilles-riz-oignons', 'Lentilles et riz complet aux oignons, salade et yaourt', ['middle_east'], L,
    [['lentilles', 140], ['riz_complet', 90], ['oignon', 60], ['crudites', 100], ['tomate', 80], ['yaourt', 80], ['huile_olive', 6]]),
  dish('poisson-tahini-legumes', 'Poisson au four sauce tahini-citron, légumes rôtis et boulgour', ['middle_east'], D,
    [['poisson_blanc', 140], ['tahini', 10], ['aubergine', 100], ['poivron', 80], ['courgette', 80], ['boulgour', 100], ['aromates', 10]]),
  dish('soupe-lentilles-corail', 'Soupe de lentilles corail au cumin, crudités et pita complète', ['middle_east'], D,
    [['lentilles', 150], ['carotte', 80], ['oignon', 40], ['tomate', 60], ['crudites', 100], ['pita_complet', 40], ['aromates', 10], ['huile_olive', 5]]),

  // ---------- Asie du Sud ----------
  dish('galettes-pois-chiches', 'Galettes de pois chiches aux légumes et yaourt', ['south_asia'], B,
    [['besan', 45], ['oignon', 30], ['tomate', 50], ['feuilles', 40], ['yaourt', 125], ['huile_colza', 4]]),
  dish('dal-riz-legumes', 'Dal de lentilles, riz complet et légumes au curcuma', ['south_asia'], LD,
    [['lentilles', 150], ['riz_complet', 120], ['brocoli', 100], ['feuilles', 80], ['tomate', 60], ['aromates', 15], ['huile_colza', 6]]),
  dish('poulet-yaourt-four', 'Poulet mariné au yaourt et aux épices cuit au four, chapati complet et crudités', ['south_asia'], L,
    [['poulet', 120], ['yaourt', 60], ['chapati', 60], ['crudites', 120], ['tomate', 60], ['aromates', 15], ['feuilles', 60]]),
  dish('pois-chiches-epinards', 'Curry de pois chiches aux épinards, riz complet', ['south_asia'], D,
    [['pois_chiches', 150], ['feuilles', 150], ['tomate', 80], ['oignon', 40], ['riz_complet', 90], ['aromates', 15], ['huile_colza', 6]]),
  dish('poisson-curry-tomate', 'Poisson au curry léger de tomate, riz complet et haricots verts', ['south_asia'], D,
    [['poisson_blanc', 140], ['tomate', 100], ['oignon', 40], ['haricots_verts', 100], ['riz_complet', 110], ['aromates', 15], ['huile_colza', 5]]),

  // ---------- Asie de l'Est ----------
  dish('riz-oeuf-soupe-tofu', 'Riz complet, œuf, soupe de tofu aux épinards et champignons', ['east_asia'], B,
    [['riz_complet', 100], ['oeuf', 50], ['tofu', 60], ['feuilles', 60], ['champignons', 40]]),
  dish('bol-saumon-edamame', 'Bol riz complet, saumon, edamame, concombre et carotte', ['east_asia'], L,
    [['riz_complet', 120], ['saumon', 90], ['edamame', 60], ['crudites', 80], ['carotte', 60], ['aromates', 10]]),
  dish('tofu-legumes-sautes', 'Tofu sauté au brocoli, poivron et champignons, riz complet', ['east_asia', 'southeast_asia'], LD,
    [['tofu', 120], ['brocoli', 120], ['poivron', 80], ['champignons', 80], ['riz_complet', 110], ['aromates', 10], ['huile_colza', 3]]),
  dish('poulet-gingembre-chou', 'Poulet au gingembre, chou chinois sauté et riz complet', ['east_asia'], D,
    [['poulet', 110], ['chou', 150], ['champignons', 60], ['carotte', 50], ['riz_complet', 110], ['aromates', 15], ['huile_colza', 4]]),
  dish('bol-boeuf-legumes-oeuf', 'Bol riz complet, bœuf maigre, épinards, carottes, champignons et œuf', ['east_asia'], D,
    [['riz_complet', 110], ['boeuf', 70], ['feuilles', 80], ['carotte', 60], ['champignons', 60], ['crudites', 50], ['oeuf', 50]]),

  // ---------- Asie du Sud-Est ----------
  dish('riz-saute-oeuf-legumes', 'Riz complet sauté aux légumes et à l’œuf', ['southeast_asia'], B,
    [['riz_complet', 120], ['oeuf', 60], ['chou', 60], ['carotte', 40], ['haricots_verts', 50], ['huile_colza', 3]]),
  dish('salade-tiede-tofu-cacahuete', 'Salade tiède de légumes, tofu et sauce cacahuète légère', ['southeast_asia'], L,
    [['haricots_verts', 100], ['chou', 80], ['carotte', 60], ['crudites', 60], ['tofu', 80], ['pdt', 100], ['pate_arachide', 10]]),
  dish('poisson-citronnelle', 'Poisson vapeur à la citronnelle, riz complet et légumes verts', ['southeast_asia'], LD,
    [['poisson_blanc', 140], ['riz_complet', 110], ['brocoli', 100], ['chou', 80], ['aromates', 20], ['huile_colza', 3]]),
  dish('curry-vert-poulet', 'Curry vert léger de poulet aux légumes, riz complet', ['southeast_asia'], D,
    [['poulet', 110], ['courgette', 80], ['haricots_verts', 80], ['poivron', 60], ['aubergine', 60], ['aromates', 20], ['riz_complet', 100], ['huile_colza', 4]]),
  dish('salade-boeuf-herbes', 'Salade de bœuf maigre aux herbes fraîches, concombre, carotte et riz complet', ['southeast_asia'], D,
    [['boeuf', 90], ['crudites', 120], ['tomate', 60], ['oignon', 30], ['aromates', 30], ['carotte', 60], ['riz_complet', 100]]),

  // ---------- Partout ----------
  dish('yaourt-avoine-fruit', 'Yaourt nature, flocons d’avoine, fruit de saison et graines de chia', ['international'], B,
    [['yaourt', 150], ['avoine', 40], ['pomme', 100], ['chia', 8]]),
  dish('porridge-soja-banane', 'Porridge d’avoine au lait de soja, banane et graines de chia', ['international'], B,
    [['avoine', 50], ['lait_soja', 200], ['banane', 80], ['chia', 8]]),
  dish('bol-lentilles-quinoa', 'Bol de lentilles, quinoa et légumes rôtis', ['international'], LD,
    [['lentilles', 120], ['quinoa', 80], ['carotte', 80], ['courgette', 80], ['brocoli', 80], ['aromates', 10], ['huile_olive', 6]]),
  dish('poulet-legumes-riz', 'Poulet grillé, légumes vapeur et riz complet', ['international'], LD,
    [['poulet', 110], ['brocoli', 100], ['carotte', 80], ['haricots_verts', 80], ['riz_complet', 110], ['aromates', 10], ['huile_olive', 5]]),
  dish('omelette-legumes-patate', 'Omelette aux légumes, patate douce et salade', ['international'], D,
    [['oeuf', 110], ['poivron', 60], ['feuilles', 60], ['champignons', 50], ['patate_douce', 130], ['crudites', 80]]),

  // ---------- Collations ----------
  dish('fruit-amandes', 'Pomme et une poignée d’amandes', ['international'], S, [['pomme', 150], ['amandes', 15]]),
  dish('yaourt-fruits-rouges', 'Yaourt nature et fruits rouges', ['international', 'europe'], S, [['yaourt', 125], ['fruits_rouges', 80]]),
  dish('oeufs-crudites', 'Œuf dur et bâtonnets de crudités', ['international'], S, [['oeuf', 60], ['crudites', 80], ['carotte', 60]]),
  dish('houmous-crudites', 'Houmous maison et bâtonnets de carotte', ['middle_east', 'mediterranean', 'maghreb'], S,
    [['pois_chiches', 60], ['tahini', 8], ['carotte', 100], ['crudites', 60]]),
  dish('caille-mangue-bouye', 'Lait caillé nature, mangue et poudre de bouye', ['senegal', 'west_africa'], S,
    [['lait_caille', 150], ['mangue', 100], ['baobab', 5]]),
  dish('arachides-orange', 'Orange et arachides grillées non salées', ['senegal', 'west_africa', 'central_africa'], S, [['orange', 150], ['arachides', 20]]),
  dish('papaye-cajou', 'Papaye et noix de cajou', ['caribbean', 'west_africa', 'southeast_asia', 'south_asia'], S, [['papaye', 150], ['cajou', 15]]),
  dish('edamame-snack', 'Edamame vapeur', ['east_asia', 'southeast_asia'], S, [['edamame', 120]]),
  dish('orange-amandes', 'Orange à la cannelle et amandes', ['maghreb', 'middle_east', 'mediterranean'], S, [['orange', 150], ['amandes', 15]]),
  dish('skyr-pomme', 'Yaourt grec et pomme', ['europe', 'north_america'], S, [['skyr', 150], ['pomme', 80]]),
  dish('mais-grille', 'Épi de maïs grillé sans beurre', ['latin_america', 'east_africa', 'southern_africa', 'west_africa'], S, [['mais', 150]]),
  dish('banane-arachides', 'Banane et quelques arachides', ['east_africa', 'southern_africa', 'central_africa'], S, [['banane', 100], ['arachides', 10]]),
];

export const REGION_LABEL: Record<Region, string> = {
  senegal: 'Sénégal',
  west_africa: 'Afrique de l’Ouest',
  central_africa: 'Afrique centrale',
  east_africa: 'Afrique de l’Est',
  southern_africa: 'Afrique australe',
  maghreb: 'Maghreb',
  europe: 'Europe',
  mediterranean: 'Méditerranée',
  north_america: 'Amérique du Nord',
  latin_america: 'Amérique latine',
  caribbean: 'Caraïbes',
  americas: 'Amériques',
  middle_east: 'Moyen-Orient',
  south_asia: 'Asie du Sud',
  east_asia: 'Asie de l’Est',
  southeast_asia: 'Asie du Sud-Est',
  asia: 'Asie',
  international: 'International',
};

export type Continent = 'africa' | 'europe' | 'americas' | 'asia' | 'world';

/** Zones proposées à l'inscription, regroupées par continent. */
export const CONTINENTS: { id: Continent; label: string; regions: Region[] }[] = [
  { id: 'africa', label: 'Afrique', regions: ['senegal', 'west_africa', 'central_africa', 'east_africa', 'southern_africa', 'maghreb'] },
  { id: 'europe', label: 'Europe', regions: ['europe', 'mediterranean'] },
  { id: 'americas', label: 'Amériques', regions: ['north_america', 'latin_america', 'caribbean'] },
  { id: 'asia', label: 'Asie et Moyen-Orient', regions: ['middle_east', 'south_asia', 'east_asia', 'southeast_asia'] },
  { id: 'world', label: 'Ailleurs', regions: ['international'] },
];

export function continentOf(r: Region): Continent {
  if (r === 'americas') return 'americas';
  if (r === 'asia') return 'asia';
  return CONTINENTS.find((c) => c.regions.includes(r))?.id ?? 'world';
}
