import type { Allergen, Region } from './types';

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type FoodTag =
  | 'meat'
  | 'pork'
  | 'fish'
  | 'animal' // lait, œufs, miel… (exclu pour les végans)
  | 'fried'
  | 'high_salt'
  | 'high_sugar'
  | 'fatty'
  | 'high_fiber'
  | 'high_protein';

export interface Ingredient {
  name: string;
  g: number; // grammes pour la portion de référence
}

export interface Dish {
  id: string;
  name: string;
  regions: Region[];
  slots: MealSlot[];
  kcal: number; // pour 100 g
  protein: number;
  carbs: number;
  fat: number;
  portionG: number;
  allergens: Allergen[];
  tags: FoodTag[];
  ingredients: Ingredient[];
}

/**
 * Valeurs INDICATIVES pour le prototype. La version commerciale utilisera des tables
 * reconnues (FAO/INFOODS Afrique de l'Ouest, Ciqual, USDA) et des recettes pesées
 * validées par un nutritionniste.
 */
export const DISHES: Dish[] = [
  // ---------- Sénégal ----------
  {
    id: 'thieboudienne', name: 'Thiéboudiène (riz au poisson et légumes)', regions: ['senegal', 'west_africa'],
    slots: ['lunch'], kcal: 150, protein: 8, carbs: 20, fat: 5, portionG: 400, allergens: ['fish'],
    tags: ['fish', 'high_salt'],
    ingredients: [{ name: 'Riz brisé', g: 120 }, { name: 'Poisson (thiof ou yaboy)', g: 120 }, { name: 'Légumes (chou, carotte, aubergine, manioc)', g: 120 }, { name: 'Huile', g: 15 }, { name: 'Concentré de tomate', g: 15 }],
  },
  {
    id: 'yassa', name: 'Yassa poulet et riz', regions: ['senegal', 'west_africa'],
    slots: ['lunch', 'dinner'], kcal: 140, protein: 11, carbs: 12, fat: 6, portionG: 400, allergens: [],
    tags: ['meat'],
    ingredients: [{ name: 'Riz', g: 110 }, { name: 'Poulet', g: 140 }, { name: 'Oignons', g: 120 }, { name: 'Citron', g: 20 }, { name: 'Huile', g: 12 }],
  },
  {
    id: 'mafe', name: 'Mafé (sauce arachide) et riz', regions: ['senegal', 'west_africa'],
    slots: ['lunch'], kcal: 170, protein: 9, carbs: 15, fat: 9, portionG: 380, allergens: ['peanut'],
    tags: ['meat', 'fatty'],
    ingredients: [{ name: 'Riz', g: 110 }, { name: 'Bœuf', g: 110 }, { name: 'Pâte d’arachide', g: 35 }, { name: 'Légumes (patate douce, carotte, chou)', g: 110 }],
  },
  {
    id: 'ceebu-yapp', name: 'Ceebu yapp (riz à la viande)', regions: ['senegal'],
    slots: ['lunch'], kcal: 160, protein: 9, carbs: 18, fat: 6, portionG: 380, allergens: [],
    tags: ['meat', 'high_salt'],
    ingredients: [{ name: 'Riz brisé', g: 120 }, { name: 'Viande (mouton ou bœuf)', g: 120 }, { name: 'Oignons', g: 60 }, { name: 'Huile', g: 15 }],
  },
  {
    id: 'kandia', name: 'Soupou kandia (gombo) et riz', regions: ['senegal'],
    slots: ['lunch'], kcal: 145, protein: 9, carbs: 17, fat: 5, portionG: 400, allergens: ['fish'],
    tags: ['fish', 'high_fiber'],
    ingredients: [{ name: 'Riz', g: 110 }, { name: 'Gombo', g: 120 }, { name: 'Poisson', g: 110 }, { name: 'Huile de palme', g: 12 }],
  },
  {
    id: 'niebe', name: 'Ragoût de niébé aux légumes', regions: ['senegal', 'west_africa'],
    slots: ['lunch', 'dinner'], kcal: 120, protein: 8, carbs: 18, fat: 2, portionG: 320, allergens: [],
    tags: ['high_fiber', 'high_protein'],
    ingredients: [{ name: 'Niébé', g: 100 }, { name: 'Oignons', g: 50 }, { name: 'Tomates', g: 70 }, { name: 'Huile', g: 8 }],
  },
  {
    id: 'cere-meew', name: 'Couscous de mil au lait caillé (cere ak meew)', regions: ['senegal'],
    slots: ['dinner', 'breakfast'], kcal: 120, protein: 4.5, carbs: 20, fat: 2.5, portionG: 300, allergens: ['lactose'],
    tags: ['animal', 'high_fiber'],
    ingredients: [{ name: 'Couscous de mil (araw / cere)', g: 70 }, { name: 'Lait caillé', g: 200 }],
  },
  {
    id: 'cere-bassi', name: 'Cere bassi (couscous de mil, sauce arachide)', regions: ['senegal'],
    slots: ['dinner'], kcal: 155, protein: 7, carbs: 22, fat: 4.5, portionG: 350, allergens: ['peanut'],
    tags: ['meat', 'high_fiber'],
    ingredients: [{ name: 'Couscous de mil (cere)', g: 90 }, { name: 'Pâte d’arachide', g: 20 }, { name: 'Viande', g: 60 }, { name: 'Niébé', g: 40 }],
  },
  {
    id: 'lakh', name: 'Lakh (bouillie de mil au lait caillé)', regions: ['senegal'],
    slots: ['breakfast', 'dinner'], kcal: 110, protein: 3.5, carbs: 20, fat: 2, portionG: 280, allergens: ['lactose'],
    tags: ['animal'],
    ingredients: [{ name: 'Farine de mil', g: 60 }, { name: 'Lait caillé', g: 150 }],
  },
  {
    id: 'ruy', name: 'Bouillie de mil (ruy)', regions: ['senegal', 'west_africa'],
    slots: ['breakfast'], kcal: 80, protein: 2.5, carbs: 16, fat: 1, portionG: 300, allergens: [],
    tags: [],
    ingredients: [{ name: 'Farine de mil', g: 45 }, { name: 'Sucre', g: 8 }],
  },
  {
    id: 'thiakry', name: 'Thiakry (dégué au lait caillé)', regions: ['senegal', 'west_africa'],
    slots: ['snack', 'breakfast'], kcal: 130, protein: 4, carbs: 20, fat: 3.5, portionG: 180, allergens: ['lactose'],
    tags: ['animal', 'high_sugar'],
    ingredients: [{ name: 'Semoule de mil', g: 40 }, { name: 'Lait caillé', g: 130 }, { name: 'Sucre', g: 10 }],
  },
  {
    id: 'pain-omelette', name: 'Pain et omelette aux oignons', regions: ['senegal', 'west_africa', 'europe'],
    slots: ['breakfast'], kcal: 220, protein: 10, carbs: 25, fat: 9, portionG: 190, allergens: ['gluten', 'egg'],
    tags: ['animal'],
    ingredients: [{ name: 'Pain', g: 90 }, { name: 'Œufs', g: 100 }, { name: 'Oignons', g: 30 }],
  },
  {
    id: 'poisson-braise', name: 'Poisson braisé, salade et patate douce', regions: ['senegal', 'west_africa', 'international'],
    slots: ['dinner', 'lunch'], kcal: 115, protein: 12, carbs: 11, fat: 3, portionG: 380, allergens: ['fish'],
    tags: ['fish', 'high_protein'],
    ingredients: [{ name: 'Poisson', g: 160 }, { name: 'Patate douce', g: 130 }, { name: 'Salade, tomate, concombre', g: 90 }],
  },
  {
    id: 'mangue', name: 'Mangue', regions: ['senegal', 'west_africa', 'central_africa', 'americas', 'asia'],
    slots: ['snack'], kcal: 60, protein: 0.8, carbs: 15, fat: 0.4, portionG: 200, allergens: [],
    tags: ['high_fiber'], ingredients: [{ name: 'Mangue', g: 200 }],
  },
  {
    id: 'arachides', name: 'Arachides grillées', regions: ['senegal', 'west_africa', 'central_africa'],
    slots: ['snack'], kcal: 570, protein: 26, carbs: 16, fat: 48, portionG: 30, allergens: ['peanut'],
    tags: ['high_protein'], ingredients: [{ name: 'Arachides', g: 30 }],
  },
  {
    id: 'sow', name: 'Lait caillé (sow) nature', regions: ['senegal', 'west_africa'],
    slots: ['snack'], kcal: 65, protein: 3.5, carbs: 5, fat: 3.5, portionG: 200, allergens: ['lactose'],
    tags: ['animal'], ingredients: [{ name: 'Lait caillé', g: 200 }],
  },

  // ---------- Afrique de l'Ouest ----------
  {
    id: 'attieke', name: 'Attiéké et poisson grillé', regions: ['west_africa', 'senegal'],
    slots: ['lunch', 'dinner'], kcal: 155, protein: 9, carbs: 23, fat: 3.5, portionG: 400, allergens: ['fish'],
    tags: ['fish'],
    ingredients: [{ name: 'Attiéké', g: 200 }, { name: 'Poisson', g: 140 }, { name: 'Tomates et oignons', g: 60 }],
  },
  {
    id: 'foutou', name: 'Foutou banane, sauce graine', regions: ['west_africa'],
    slots: ['lunch'], kcal: 150, protein: 5, carbs: 22, fat: 5, portionG: 450, allergens: [],
    tags: ['meat', 'fatty'],
    ingredients: [{ name: 'Banane plantain', g: 250 }, { name: 'Graines de palme (sauce)', g: 120 }, { name: 'Viande', g: 70 }],
  },
  {
    id: 'alloco', name: 'Alloco et œuf', regions: ['west_africa', 'central_africa'],
    slots: ['dinner', 'breakfast'], kcal: 200, protein: 5, carbs: 28, fat: 8, portionG: 280, allergens: ['egg'],
    tags: ['fried', 'animal'],
    ingredients: [{ name: 'Banane plantain', g: 220 }, { name: 'Œufs', g: 50 }, { name: 'Huile de friture', g: 15 }],
  },
  {
    id: 'igname', name: 'Igname bouillie, sauce tomate au poulet', regions: ['west_africa', 'central_africa'],
    slots: ['lunch', 'dinner'], kcal: 125, protein: 8, carbs: 18, fat: 2.5, portionG: 400, allergens: [],
    tags: ['meat'],
    ingredients: [{ name: 'Igname', g: 220 }, { name: 'Poulet', g: 100 }, { name: 'Sauce tomate', g: 80 }],
  },
  {
    id: 'garba', name: 'Garba (attiéké, thon frit)', regions: ['west_africa'],
    slots: ['lunch'], kcal: 210, protein: 8, carbs: 26, fat: 9, portionG: 380, allergens: ['fish'],
    tags: ['fish', 'fried'],
    ingredients: [{ name: 'Attiéké', g: 220 }, { name: 'Thon', g: 120 }, { name: 'Huile de friture', g: 20 }],
  },
  {
    id: 'jollof', name: 'Riz jollof au poulet', regions: ['west_africa'],
    slots: ['lunch'], kcal: 160, protein: 7, carbs: 23, fat: 4.5, portionG: 400, allergens: [],
    tags: ['meat'],
    ingredients: [{ name: 'Riz', g: 130 }, { name: 'Poulet', g: 110 }, { name: 'Tomates, poivrons, oignons', g: 120 }, { name: 'Huile', g: 12 }],
  },
  {
    id: 'koko', name: 'Bouillie de maïs (koko) et arachides', regions: ['west_africa'],
    slots: ['breakfast'], kcal: 95, protein: 3, carbs: 16, fat: 2.5, portionG: 320, allergens: ['peanut'],
    tags: [],
    ingredients: [{ name: 'Farine de maïs', g: 50 }, { name: 'Arachides', g: 15 }, { name: 'Sucre', g: 8 }],
  },

  // ---------- Afrique centrale ----------
  {
    id: 'ndole', name: 'Ndolé et plantain', regions: ['central_africa'],
    slots: ['lunch'], kcal: 170, protein: 10, carbs: 14, fat: 9, portionG: 400, allergens: ['peanut', 'shellfish'],
    tags: ['fish', 'fatty'],
    ingredients: [{ name: 'Feuilles de ndolé', g: 120 }, { name: 'Arachides', g: 40 }, { name: 'Crevettes', g: 80 }, { name: 'Banane plantain', g: 160 }],
  },
  {
    id: 'poisson-manioc', name: 'Poisson à la braise et bâton de manioc', regions: ['central_africa'],
    slots: ['dinner', 'lunch'], kcal: 140, protein: 10, carbs: 18, fat: 3, portionG: 380, allergens: ['fish'],
    tags: ['fish'],
    ingredients: [{ name: 'Poisson', g: 150 }, { name: 'Bâton de manioc (chikwangue)', g: 180 }, { name: 'Piment, oignon', g: 30 }],
  },

  // ---------- Maghreb ----------
  {
    id: 'couscous-poulet', name: 'Couscous aux légumes et poulet', regions: ['maghreb', 'europe'],
    slots: ['lunch'], kcal: 140, protein: 9, carbs: 18, fat: 4, portionG: 420, allergens: ['gluten'],
    tags: ['meat', 'high_fiber'],
    ingredients: [{ name: 'Semoule de blé', g: 90 }, { name: 'Poulet', g: 110 }, { name: 'Légumes (courgette, carotte, navet)', g: 180 }, { name: 'Pois chiches', g: 40 }],
  },
  {
    id: 'harira', name: 'Harira et pain', regions: ['maghreb'],
    slots: ['dinner'], kcal: 90, protein: 5, carbs: 13, fat: 2, portionG: 450, allergens: ['gluten'],
    tags: ['meat', 'high_fiber'],
    ingredients: [{ name: 'Lentilles et pois chiches', g: 70 }, { name: 'Tomates', g: 120 }, { name: 'Viande', g: 40 }, { name: 'Pain', g: 50 }],
  },
  {
    id: 'msemen', name: 'Msemen, fromage frais et thé', regions: ['maghreb'],
    slots: ['breakfast'], kcal: 250, protein: 8, carbs: 33, fat: 9, portionG: 150, allergens: ['gluten', 'lactose'],
    tags: ['animal'],
    ingredients: [{ name: 'Msemen', g: 100 }, { name: 'Fromage frais', g: 50 }],
  },

  // ---------- Europe ----------
  {
    id: 'pates-bolo', name: 'Pâtes à la bolognaise et salade', regions: ['europe', 'international'],
    slots: ['lunch', 'dinner'], kcal: 150, protein: 7.5, carbs: 20, fat: 4.5, portionG: 380, allergens: ['gluten'],
    tags: ['meat'],
    ingredients: [{ name: 'Pâtes', g: 90 }, { name: 'Bœuf haché 5 %', g: 90 }, { name: 'Sauce tomate', g: 120 }, { name: 'Salade', g: 60 }],
  },
  {
    id: 'saumon-pdt', name: 'Poisson, pommes de terre et légumes vapeur', regions: ['europe', 'international'],
    slots: ['dinner', 'lunch'], kcal: 110, protein: 9, carbs: 10, fat: 4, portionG: 420, allergens: ['fish'],
    tags: ['fish', 'high_protein'],
    ingredients: [{ name: 'Poisson (saumon ou cabillaud)', g: 130 }, { name: 'Pommes de terre', g: 180 }, { name: 'Haricots verts, brocoli', g: 120 }],
  },
  {
    id: 'poulet-riz-legumes', name: 'Poulet grillé, riz et légumes', regions: ['international', 'europe', 'americas', 'asia', 'west_africa', 'senegal', 'central_africa', 'maghreb'],
    slots: ['lunch', 'dinner'], kcal: 130, protein: 12, carbs: 14, fat: 3, portionG: 400, allergens: [],
    tags: ['meat', 'high_protein'],
    ingredients: [{ name: 'Poulet', g: 140 }, { name: 'Riz', g: 90 }, { name: 'Légumes de saison', g: 160 }],
  },
  {
    id: 'flocons-avoine', name: 'Flocons d’avoine, lait et fruit', regions: ['europe', 'americas', 'international'],
    slots: ['breakfast'], kcal: 110, protein: 4.5, carbs: 16, fat: 3, portionG: 320, allergens: ['gluten', 'lactose'],
    tags: ['animal', 'high_fiber'],
    ingredients: [{ name: 'Flocons d’avoine', g: 50 }, { name: 'Lait', g: 200 }, { name: 'Banane', g: 70 }],
  },
  {
    id: 'soupe-legumes', name: 'Soupe de légumes, pain complet et fromage', regions: ['europe'],
    slots: ['dinner'], kcal: 75, protein: 3.5, carbs: 9, fat: 2.5, portionG: 450, allergens: ['gluten', 'lactose'],
    tags: ['animal', 'high_fiber'],
    ingredients: [{ name: 'Légumes à soupe', g: 330 }, { name: 'Pain complet', g: 60 }, { name: 'Fromage', g: 25 }],
  },
  {
    id: 'omelette-legumes', name: 'Omelette aux légumes et pain complet', regions: ['europe', 'international', 'americas'],
    slots: ['dinner', 'breakfast'], kcal: 150, protein: 10, carbs: 9, fat: 8, portionG: 280, allergens: ['egg', 'gluten'],
    tags: ['animal', 'high_protein'],
    ingredients: [{ name: 'Œufs', g: 120 }, { name: 'Légumes (poivron, épinards)', g: 100 }, { name: 'Pain complet', g: 50 }],
  },

  // ---------- Amériques ----------
  {
    id: 'rice-beans', name: 'Riz, haricots rouges et poulet', regions: ['americas'],
    slots: ['lunch'], kcal: 140, protein: 9, carbs: 19, fat: 3, portionG: 420, allergens: [],
    tags: ['meat', 'high_fiber'],
    ingredients: [{ name: 'Riz', g: 90 }, { name: 'Haricots rouges', g: 100 }, { name: 'Poulet', g: 100 }, { name: 'Légumes', g: 80 }],
  },
  {
    id: 'tortilla-wrap', name: 'Wrap de tortilla aux haricots et légumes', regions: ['americas', 'international'],
    slots: ['dinner', 'lunch'], kcal: 165, protein: 7, carbs: 24, fat: 4.5, portionG: 300, allergens: ['gluten'],
    tags: ['high_fiber'],
    ingredients: [{ name: 'Tortillas de blé', g: 90 }, { name: 'Haricots noirs', g: 100 }, { name: 'Légumes, avocat', g: 110 }],
  },

  // ---------- Asie ----------
  {
    id: 'riz-tofu', name: 'Riz sauté aux légumes et tofu', regions: ['asia', 'international'],
    slots: ['lunch', 'dinner'], kcal: 140, protein: 7, carbs: 19, fat: 4, portionG: 380, allergens: ['soy'],
    tags: ['high_protein'],
    ingredients: [{ name: 'Riz', g: 90 }, { name: 'Tofu', g: 110 }, { name: 'Légumes sautés', g: 160 }, { name: 'Sauce soja', g: 10 }],
  },
  {
    id: 'dal', name: 'Dal de lentilles et riz', regions: ['asia', 'international'],
    slots: ['lunch', 'dinner'], kcal: 130, protein: 6, carbs: 22, fat: 2, portionG: 400, allergens: [],
    tags: ['high_fiber'],
    ingredients: [{ name: 'Lentilles corail', g: 80 }, { name: 'Riz', g: 80 }, { name: 'Tomates, oignons, épices', g: 120 }],
  },

  // ---------- Collations internationales ----------
  {
    id: 'banane', name: 'Banane', regions: ['international'], slots: ['snack'],
    kcal: 89, protein: 1.1, carbs: 23, fat: 0.3, portionG: 120, allergens: [], tags: [],
    ingredients: [{ name: 'Banane', g: 120 }],
  },
  {
    id: 'yaourt', name: 'Yaourt nature et fruit', regions: ['international'], slots: ['snack', 'breakfast'],
    kcal: 70, protein: 3.5, carbs: 10, fat: 2, portionG: 250, allergens: ['lactose'], tags: ['animal'],
    ingredients: [{ name: 'Yaourt nature', g: 125 }, { name: 'Fruit de saison', g: 125 }],
  },
  {
    id: 'oeufs-durs', name: 'Œufs durs', regions: ['international'], slots: ['snack'],
    kcal: 155, protein: 13, carbs: 1, fat: 11, portionG: 100, allergens: ['egg'], tags: ['animal', 'high_protein'],
    ingredients: [{ name: 'Œufs', g: 100 }],
  },
  {
    id: 'orange', name: 'Orange ou agrume de saison', regions: ['international'], slots: ['snack'],
    kcal: 47, protein: 0.9, carbs: 12, fat: 0.1, portionG: 180, allergens: [], tags: ['high_fiber'],
    ingredients: [{ name: 'Oranges', g: 180 }],
  },
];

export const REGION_LABEL: Record<Region, string> = {
  senegal: 'Sénégal',
  west_africa: 'Afrique de l’Ouest',
  central_africa: 'Afrique centrale',
  maghreb: 'Maghreb',
  europe: 'Europe',
  americas: 'Amériques',
  asia: 'Asie',
  international: 'International',
};
