import { bmi } from './indicators';
import type { Injury, Profile } from './types';

export type ProgramType = 'gentle' | 'mobility' | 'strength' | 'endurance' | 'performance' | 'balanced';

export const PROGRAM_LABEL: Record<ProgramType, string> = {
  gentle: 'Débutant et perte de poids',
  mobility: 'Mobilité et remise en forme',
  strength: 'Musculation et prise de masse',
  endurance: 'Endurance',
  performance: 'Préparation physique haut niveau',
  balanced: 'Forme générale',
};

type Category = 'cardio' | 'strength' | 'mobility' | 'power' | 'core';

interface Exercise {
  id: string;
  name: string;
  category: Category;
  highImpact: boolean;
  heavy: boolean; // charge lourde / blocage respiratoire
  joints: Injury[];
  equipment: 'none' | 'dumbbells' | 'gym';
  cue: string;
}

export const EXERCISES: Exercise[] = [
  { id: 'walk', name: 'Marche active', category: 'cardio', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Pouvoir parler sans chanter : intensité modérée.' },
  { id: 'brisk-walk-intervals', name: 'Marche rapide fractionnée', category: 'cardio', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: '2 min rapide, 1 min tranquille.' },
  { id: 'run', name: 'Course à pied', category: 'cardio', highImpact: true, heavy: false, joints: ['knee', 'ankle', 'hip'], equipment: 'none', cue: 'Allure confortable, foulée courte.' },
  { id: 'intervals', name: 'Fractionné court (30 s / 30 s)', category: 'cardio', highImpact: true, heavy: false, joints: ['knee', 'ankle'], equipment: 'none', cue: 'Effort intense puis récupération active.' },
  { id: 'bike', name: 'Vélo ou vélo d’appartement', category: 'cardio', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Cadence régulière, résistance modérée.' },
  { id: 'swim', name: 'Natation', category: 'cardio', highImpact: false, heavy: false, joints: ['shoulder'], equipment: 'none', cue: 'Sans impact, idéal en cas de surpoids.' },

  { id: 'chair-squat', name: 'Assis-debout sur chaise', category: 'strength', highImpact: false, heavy: false, joints: ['knee'], equipment: 'none', cue: 'Se relever sans les mains, dos droit.' },
  { id: 'squat', name: 'Squat', category: 'strength', highImpact: false, heavy: false, joints: ['knee', 'hip'], equipment: 'none', cue: 'Genoux dans l’axe des pieds.' },
  { id: 'glute-bridge', name: 'Pont fessier', category: 'strength', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Serrer les fessiers en haut, 2 s.' },
  { id: 'wall-pushup', name: 'Pompes contre un mur', category: 'strength', highImpact: false, heavy: false, joints: ['wrist'], equipment: 'none', cue: 'Corps gainé, descente lente.' },
  { id: 'pushup', name: 'Pompes', category: 'strength', highImpact: false, heavy: false, joints: ['shoulder', 'wrist'], equipment: 'none', cue: 'Coudes à 45°, gainage constant.' },
  { id: 'row-db', name: 'Rowing haltère', category: 'strength', highImpact: false, heavy: false, joints: [], equipment: 'dumbbells', cue: 'Tirer le coude vers la hanche.' },
  { id: 'band-row', name: 'Tirage avec élastique ou serviette', category: 'strength', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Omoplates serrées.' },
  { id: 'shoulder-press', name: 'Développé épaules', category: 'strength', highImpact: false, heavy: false, joints: ['shoulder', 'back'], equipment: 'dumbbells', cue: 'Ne pas cambrer le bas du dos.' },
  { id: 'lunge', name: 'Fentes', category: 'strength', highImpact: false, heavy: false, joints: ['knee'], equipment: 'none', cue: 'Genou arrière vers le sol, buste droit.' },
  { id: 'step-up', name: 'Montées sur marche', category: 'strength', highImpact: false, heavy: false, joints: ['knee'], equipment: 'none', cue: 'Pousser par le talon.' },
  { id: 'back-squat', name: 'Squat barre', category: 'strength', highImpact: false, heavy: true, joints: ['knee', 'back', 'hip'], equipment: 'gym', cue: 'Charge progressive, technique validée par un coach.' },
  { id: 'deadlift', name: 'Soulevé de terre', category: 'strength', highImpact: false, heavy: true, joints: ['back', 'hip'], equipment: 'gym', cue: 'Dos neutre, barre proche des jambes.' },
  { id: 'bench', name: 'Développé couché', category: 'strength', highImpact: false, heavy: true, joints: ['shoulder', 'wrist'], equipment: 'gym', cue: 'Omoplates serrées, pieds ancrés.' },
  { id: 'pullup', name: 'Tractions (ou tirage vertical)', category: 'strength', highImpact: false, heavy: false, joints: ['shoulder'], equipment: 'gym', cue: 'Amplitude complète, sans élan.' },
  { id: 'goblet-squat', name: 'Squat gobelet', category: 'strength', highImpact: false, heavy: false, joints: ['knee'], equipment: 'dumbbells', cue: 'Haltère contre la poitrine.' },
  { id: 'hip-hinge-db', name: 'Soulevé de terre jambes tendues haltères', category: 'strength', highImpact: false, heavy: false, joints: ['back'], equipment: 'dumbbells', cue: 'Charnière de hanche, dos plat.' },

  { id: 'plank', name: 'Gainage planche', category: 'core', highImpact: false, heavy: false, joints: ['shoulder', 'wrist'], equipment: 'none', cue: 'Respirer normalement, ne pas bloquer.' },
  { id: 'dead-bug', name: 'Dead bug', category: 'core', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Bas du dos collé au sol.' },
  { id: 'side-plank', name: 'Gainage latéral', category: 'core', highImpact: false, heavy: false, joints: ['shoulder'], equipment: 'none', cue: 'Bassin aligné.' },

  { id: 'box-jump', name: 'Sauts sur box', category: 'power', highImpact: true, heavy: false, joints: ['knee', 'ankle'], equipment: 'none', cue: 'Réception silencieuse, genoux souples.' },
  { id: 'sprint', name: 'Sprints courts (6 × 30 m)', category: 'power', highImpact: true, heavy: false, joints: ['knee', 'ankle', 'hip'], equipment: 'none', cue: 'Récupération complète entre les sprints.' },
  { id: 'med-ball', name: 'Lancers de médecine-ball', category: 'power', highImpact: false, heavy: false, joints: ['shoulder', 'back'], equipment: 'gym', cue: 'Explosif, contrôle à la réception.' },
  { id: 'skipping', name: 'Montées de genoux / corde à sauter', category: 'power', highImpact: true, heavy: false, joints: ['knee', 'ankle'], equipment: 'none', cue: 'Sur l’avant du pied.' },

  { id: 'mobility-flow', name: 'Mobilité articulaire (nuque à chevilles)', category: 'mobility', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Mouvements lents, sans douleur.' },
  { id: 'balance', name: 'Équilibre sur un pied (appui possible)', category: 'mobility', highImpact: false, heavy: false, joints: ['ankle'], equipment: 'none', cue: 'Près d’un mur ou d’une chaise.' },
  { id: 'stretch', name: 'Étirements doux', category: 'mobility', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: '20–30 s par position, respirer.' },
  { id: 'cat-cow', name: 'Dos rond / dos creux', category: 'mobility', highImpact: false, heavy: false, joints: [], equipment: 'none', cue: 'Au rythme de la respiration.' },
];

export function programType(p: Profile): ProgramType {
  const b = bmi(p.weightKg, p.heightCm);
  if (p.age >= 65 || p.conditions.includes('joint')) return 'mobility';
  if (p.goal === 'performance' || p.sportLevel === 'elite') return 'performance';
  if (p.sportLevel === 'none' || b >= 35) return 'gentle';
  if (p.goal === 'muscle' || p.goal === 'gain') return 'strength';
  if (p.goal === 'endurance') return 'endurance';
  if (p.goal === 'lose') return p.sportLevel === 'beginner' ? 'gentle' : 'balanced';
  return 'balanced';
}

const TEMPLATES: Record<ProgramType, Category[][]> = {
  gentle: [['cardio', 'strength', 'strength', 'mobility'], ['cardio', 'core', 'strength', 'mobility']],
  mobility: [['mobility', 'mobility', 'strength', 'cardio'], ['mobility', 'core', 'strength', 'mobility']],
  strength: [['strength', 'strength', 'strength', 'core'], ['strength', 'strength', 'strength', 'core'], ['strength', 'strength', 'core', 'mobility']],
  endurance: [['cardio', 'core', 'mobility'], ['cardio', 'strength', 'core'], ['cardio', 'mobility']],
  performance: [['power', 'strength', 'strength', 'core'], ['cardio', 'power', 'core', 'mobility'], ['strength', 'strength', 'power', 'mobility']],
  balanced: [['cardio', 'strength', 'strength', 'core'], ['cardio', 'strength', 'core', 'mobility']],
};

export interface SessionBlock {
  exercise: Exercise;
  prescription: string;
  substitutedFor?: string;
}

export interface Session {
  dayIndex: number; // 0 = lundi
  title: string;
  minutes: number;
  blocks: SessionBlock[];
}

export interface WeekProgram {
  type: ProgramType;
  sessions: Session[];
  restDayAdvice: string;
  restrictions: string[];
}

function restrictionsFor(p: Profile): { excluded: (e: Exercise) => boolean; notes: string[] } {
  const b = bmi(p.weightKg, p.heightCm);
  const noImpact = p.conditions.includes('joint') || b >= 35 || p.injuries.some((i) => ['knee', 'ankle', 'hip'].includes(i)) || p.age >= 65;
  const noHeavy = p.conditions.includes('hypertension') || p.sportLevel === 'none' || p.sportLevel === 'beginner' || p.age >= 65;
  const notes: string[] = [];
  if (noImpact) notes.push('Exercices à impact (sauts, course) remplacés par des alternatives sans impact.');
  if (noHeavy) notes.push('Pas de charges lourdes ni de blocage respiratoire.');
  if (p.injuries.length) notes.push(`Exercices sollicitant : ${p.injuries.map(injuryLabel).join(', ')} exclus.`);
  return {
    notes,
    excluded: (e) =>
      (noImpact && e.highImpact) ||
      (noHeavy && e.heavy) ||
      e.joints.some((j) => p.injuries.includes(j)) ||
      (e.equipment === 'gym' && p.equipment !== 'gym') ||
      (e.equipment === 'dumbbells' && p.equipment === 'none'),
  };
}

export function injuryLabel(i: Injury): string {
  return { knee: 'genou', back: 'dos', shoulder: 'épaule', ankle: 'cheville', wrist: 'poignet', hip: 'hanche' }[i];
}

function prescription(e: Exercise, p: Profile, type: ProgramType, minutes: number): string {
  const lvl = p.sportLevel;
  if (e.category === 'cardio') {
    const m = Math.round(minutes * 0.4);
    return `${m} min`;
  }
  if (e.category === 'mobility') return type === 'mobility' ? '8 min' : '5 min';
  if (e.category === 'core') return lvl === 'none' || lvl === 'beginner' ? '3 × 20 s' : '3 × 40 s';
  if (e.category === 'power') return lvl === 'elite' ? '5 × 5' : '4 × 5';
  // force
  if (type === 'strength') return lvl === 'advanced' || lvl === 'elite' ? '4 × 6–10' : '3 × 8–12';
  if (type === 'performance') return '4 × 4–6';
  return lvl === 'none' || lvl === 'beginner' ? '2 × 10' : '3 × 12';
}

const DAY_SLOTS: Record<number, number[]> = {
  1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5],
};

export function weekProgram(p: Profile): WeekProgram {
  const type = programType(p);
  const { excluded, notes } = restrictionsFor(p);
  const sessionsCount = Math.max(1, Math.min(6, p.sessionsPerWeek));
  const days = DAY_SLOTS[sessionsCount];
  const templates = TEMPLATES[type];
  const minutes = Math.max(20, Math.min(90, p.sessionMinutes));

  const sessions: Session[] = days.map((dayIndex, si) => {
    const cats = templates[si % templates.length];
    const used = new Set<string>(['mobility-flow', 'stretch']); // déjà en échauffement / retour au calme
    const blocks: SessionBlock[] = [];
    cats.forEach((cat, ci) => {
      const ofCat = EXERCISES.filter((e) => e.category === cat);
      // Variation selon la séance et la position
      const ordered = [...ofCat.slice((si + ci) % ofCat.length), ...ofCat.slice(0, (si + ci) % ofCat.length)];
      const preferred = ordered.find((e) => !used.has(e.id) && fitsType(e, type, p));
      const chosen =
        preferred && !excluded(preferred)
          ? preferred
          : (ordered.find((e) => !used.has(e.id) && !excluded(e) && fitsType(e, type, p)) ??
            ordered.find((e) => !used.has(e.id) && !excluded(e)));
      if (!chosen) return;
      used.add(chosen.id);
      blocks.push({
        exercise: chosen,
        prescription: prescription(chosen, p, type, minutes),
        substitutedFor: preferred && preferred.id !== chosen.id ? preferred.name : undefined,
      });
    });
    return {
      dayIndex,
      title: `Séance ${si + 1} — ${PROGRAM_LABEL[type]}`,
      minutes,
      blocks: [
        { exercise: EXERCISES.find((e) => e.id === 'mobility-flow')!, prescription: 'Échauffement 5 min' },
        ...blocks,
        { exercise: EXERCISES.find((e) => e.id === 'stretch')!, prescription: 'Retour au calme 5 min' },
      ],
    };
  });

  return {
    type,
    sessions,
    restrictions: notes,
    restDayAdvice:
      type === 'performance'
        ? 'Jours sans séance : récupération active (marche, mobilité), sommeil de 8 h visé.'
        : 'Jours sans séance : 20 à 30 min de marche et quelques minutes de mobilité.',
  };
}

/** Exercices les plus adaptés à chaque type de programme. */
function fitsType(e: Exercise, type: ProgramType, p: Profile): boolean {
  const beginner = p.sportLevel === 'none' || p.sportLevel === 'beginner';
  switch (type) {
    case 'gentle':
    case 'mobility':
      return !e.highImpact && !e.heavy && (e.category !== 'strength' || ['chair-squat', 'glute-bridge', 'wall-pushup', 'band-row', 'step-up'].includes(e.id));
    case 'endurance':
      return e.category !== 'cardio' || ['run', 'bike', 'intervals', 'swim'].includes(e.id);
    case 'strength':
      return !beginner || !e.heavy;
    case 'performance':
      return e.category !== 'cardio' || ['intervals', 'run', 'bike'].includes(e.id);
    default:
      return !beginner || (!e.heavy && !e.highImpact);
  }
}

export const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
