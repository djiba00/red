export type Sex = 'female' | 'male';

export type Goal =
  | 'lose'
  | 'gain'
  | 'muscle'
  | 'endurance'
  | 'performance'
  | 'maintain'
  | 'eat_better';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type SportLevel = 'none' | 'beginner' | 'intermediate' | 'advanced' | 'elite';

export type Region =
  // Afrique
  | 'senegal'
  | 'west_africa'
  | 'central_africa'
  | 'east_africa'
  | 'southern_africa'
  | 'maghreb'
  // Europe
  | 'europe'
  | 'mediterranean'
  // Amériques
  | 'north_america'
  | 'latin_america'
  | 'caribbean'
  | 'americas' // ancien choix « Amériques » : couvre les trois zones
  // Asie et Moyen-Orient
  | 'middle_east'
  | 'south_asia'
  | 'east_asia'
  | 'southeast_asia'
  | 'asia' // ancien choix « Asie » : couvre les zones asiatiques
  | 'international';

export type Diet = 'halal' | 'vegetarian' | 'vegan' | 'no_pork' | 'no_fish';

export type Condition =
  | 'diabetes'
  | 'hypertension'
  | 'cholesterol'
  | 'cardiovascular'
  | 'kidney'
  | 'joint'
  | 'pregnancy'
  | 'eating_disorder_history'
  | 'chest_pain_on_effort'
  | 'fainting_on_effort';

export type Allergen = 'peanut' | 'gluten' | 'lactose' | 'fish' | 'shellfish' | 'egg' | 'soy' | 'nuts';

export type Injury = 'knee' | 'back' | 'shoulder' | 'ankle' | 'wrist' | 'hip';

export type Equipment = 'none' | 'dumbbells' | 'gym';

export interface Profile {
  id: string;
  name: string;
  createdAt: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  waistCm?: number;
  goal: Goal;
  targetWeightKg?: number;
  activity: ActivityLevel;
  sportLevel: SportLevel;
  sessionsPerWeek: number;
  sessionMinutes: number;
  equipment: Equipment;
  region: Region;
  diets: Diet[];
  refusedFoods: string[];
  mealsPerDay: 3 | 4 | 5;
  sleepHours: number;
  conditions: Condition[];
  allergies: Allergen[];
  injuries: Injury[];
  medications: string;
  healthConsent: boolean;
  validation?: { state: 'pending' | 'approved' | 'rejected'; by?: string; note?: string; at?: string };
  weights: { date: string; kg: number }[];
}

export type TriageStatus = 'auto' | 'caution' | 'validation_required' | 'medical_first';

export interface TriageReason {
  rule: string;
  status: TriageStatus;
  message: string;
}

export interface TriageResult {
  status: TriageStatus;
  reasons: TriageReason[];
  rulesVersion: string;
}

export interface Indicators {
  bmi: number;
  bmiCategory: string;
  healthyWeightRange: [number, number];
  bmr: number;
  tdee: number;
  targetKcal: number;
  kcalFloorApplied: boolean;
  proteinG: number;
  waterL: number;
  waistToHeight?: number;
  activityMinutes: number;
}
