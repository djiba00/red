import { bmi, computeIndicators } from './indicators';
import type { Profile, TriageReason, TriageResult, TriageStatus } from './types';

/**
 * Règles de triage. Elles sont écrites, versionnées et doivent être signées par
 * des professionnels de santé avant toute mise en production.
 * En cas de doute, le niveau le plus prudent l'emporte.
 */
export const RULES_VERSION = '2026.12-proto';

const SEVERITY: Record<TriageStatus, number> = {
  auto: 0,
  caution: 1,
  validation_required: 2,
  medical_first: 3,
};

export const STATUS_LABEL: Record<TriageStatus, string> = {
  auto: 'Programme automatisé',
  caution: 'Programme automatisé avec précautions',
  validation_required: 'Validation professionnelle requise',
  medical_first: 'Consultation médicale d’abord',
};

interface Rule {
  id: string;
  status: TriageStatus;
  test: (p: Profile, b: number) => boolean;
  message: string;
}

const RULES: Rule[] = [
  {
    id: 'cardio-symptoms',
    status: 'medical_first',
    test: (p) => p.conditions.includes('chest_pain_on_effort') || p.conditions.includes('fainting_on_effort'),
    message: 'Douleur thoracique ou malaise à l’effort : consultez un médecin avant toute activité physique.',
  },
  {
    id: 'cardiovascular',
    status: 'medical_first',
    test: (p) => p.conditions.includes('cardiovascular'),
    message: 'Maladie cardiovasculaire déclarée : un avis médical est nécessaire avant tout programme.',
  },
  {
    id: 'minor',
    status: 'validation_required',
    test: (p) => p.age < 18,
    message: 'Utilisateur mineur : programme soumis à un professionnel et à l’accord d’un parent.',
  },
  {
    id: 'pregnancy',
    status: 'validation_required',
    test: (p) => p.conditions.includes('pregnancy'),
    message: 'Grossesse : les besoins sont spécifiques, un professionnel doit valider le programme.',
  },
  {
    id: 'diabetes',
    status: 'validation_required',
    test: (p) => p.conditions.includes('diabetes'),
    message: 'Diabète : la répartition des glucides et l’effort doivent être validés (risque d’hypoglycémie).',
  },
  {
    id: 'kidney',
    status: 'validation_required',
    test: (p) => p.conditions.includes('kidney'),
    message: 'Problème rénal : apports en protéines, sel et potassium à valider par un professionnel.',
  },
  {
    id: 'eating-disorder',
    status: 'validation_required',
    test: (p) => p.conditions.includes('eating_disorder_history'),
    message: 'Antécédent de trouble du comportement alimentaire : accompagnement professionnel indispensable.',
  },
  {
    id: 'bmi-very-low',
    status: 'validation_required',
    test: (_p, b) => b < 17,
    message: 'IMC inférieur à 17 : un bilan professionnel est nécessaire avant tout programme.',
  },
  {
    id: 'underweight-losing',
    status: 'validation_required',
    test: (p, b) => b < 18.5 && p.goal === 'lose',
    message: 'Perte de poids demandée avec un IMC déjà bas : objectif à revoir avec un professionnel.',
  },
  {
    id: 'bmi-40',
    status: 'validation_required',
    test: (_p, b) => b >= 40,
    message: 'IMC supérieur ou égal à 40 : programme à valider (articulations, cœur, métabolisme).',
  },
  {
    id: 'medications',
    status: 'validation_required',
    test: (p) => p.medications.trim().length > 0 && p.conditions.length > 0,
    message: 'Traitement en cours associé à une pathologie : interactions avec l’alimentation et l’effort à vérifier.',
  },
  {
    id: 'kcal-floor',
    status: 'validation_required',
    test: (p) => computeIndicators(p).kcalFloorApplied && p.goal === 'lose',
    message: 'Le déficit calculé passerait sous le seuil de sécurité : un professionnel doit fixer la cible.',
  },
  {
    id: 'elite-with-condition',
    status: 'validation_required',
    test: (p) => p.sportLevel === 'elite' && p.conditions.length > 0,
    message: 'Sportif de haut niveau avec pathologie : supervision par un médecin du sport requise.',
  },
  {
    id: 'hypertension',
    status: 'caution',
    test: (p) => p.conditions.includes('hypertension'),
    message: 'Hypertension : sel réduit, efforts modérés, pas de blocage respiratoire. Suivez votre tension.',
  },
  {
    id: 'cholesterol',
    status: 'caution',
    test: (p) => p.conditions.includes('cholesterol'),
    message: 'Cholestérol : graisses saturées et fritures limitées, fibres et poisson privilégiés.',
  },
  {
    id: 'joint',
    status: 'caution',
    test: (p) => p.conditions.includes('joint') || p.injuries.length > 0,
    message: 'Problèmes articulaires ou blessures : exercices à impact exclus ou remplacés.',
  },
  {
    id: 'bmi-35',
    status: 'caution',
    test: (_p, b) => b >= 35 && b < 40,
    message: 'IMC entre 35 et 40 : reprise très progressive, activités sans impact privilégiées.',
  },
  {
    id: 'waist',
    status: 'caution',
    test: (p) => !!p.waistCm && p.waistCm / p.heightCm > 0.6,
    message: 'Tour de taille élevé : un contrôle de la tension et de la glycémie est conseillé.',
  },
  {
    id: 'senior',
    status: 'caution',
    test: (p) => p.age >= 65,
    message: '65 ans et plus : équilibre et mobilité intégrés, intensité progressive.',
  },
  {
    id: 'sleep',
    status: 'caution',
    test: (p) => p.sleepHours < 6,
    message: 'Moins de 6 h de sommeil : la récupération et la gestion de la faim en pâtissent.',
  },
];

export function triage(p: Profile): TriageResult {
  const b = bmi(p.weightKg, p.heightCm);
  const reasons: TriageReason[] = RULES.filter((r) => r.test(p, b)).map((r) => ({
    rule: r.id,
    status: r.status,
    message: r.message,
  }));

  // Sans consentement santé, les données santé ne peuvent pas être traitées : prudence maximale
  if (!p.healthConsent) {
    reasons.push({
      rule: 'no-consent',
      status: 'validation_required',
      message: 'Consentement au traitement des données de santé non donné : le programme ne peut pas être personnalisé.',
    });
  }

  const status = reasons.reduce<TriageStatus>(
    (acc, r) => (SEVERITY[r.status] > SEVERITY[acc] ? r.status : acc),
    'auto',
  );
  return { status, reasons, rulesVersion: RULES_VERSION };
}

/** Le programme est-il affichable ? */
export function programUnlocked(p: Profile, t: TriageResult = triage(p)): boolean {
  if (t.status === 'auto' || t.status === 'caution') return true;
  if (t.status === 'validation_required') return p.validation?.state === 'approved';
  return false;
}
