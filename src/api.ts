import type { SupabaseClient } from '@supabase/supabase-js';
import { triage } from './engine/triage';
import type { Profile } from './engine/types';

export type Role = 'member' | 'professional' | 'admin';

export interface Account {
  id: string;
  name: string;
  role: Role;
}

const today = () => new Date().toISOString().slice(0, 10);

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function toProfile(name: string, a: any, h: any, weights: any[], v: any): Profile {
  return {
    id: a.user_id,
    name,
    createdAt: a.created_at,
    age: a.age,
    sex: a.sex,
    heightCm: Number(a.height_cm),
    weightKg: Number(a.weight_kg),
    waistCm: a.waist_cm === null ? undefined : Number(a.waist_cm),
    goal: a.goal,
    targetWeightKg: a.target_weight_kg === null ? undefined : Number(a.target_weight_kg),
    activity: a.activity,
    sportLevel: a.sport_level,
    sessionsPerWeek: a.sessions_per_week,
    sessionMinutes: a.session_minutes,
    equipment: a.equipment,
    region: a.region,
    diets: a.diets,
    refusedFoods: a.refused_foods,
    mealsPerDay: a.meals_per_day,
    sleepHours: Number(a.sleep_hours),
    conditions: h?.conditions ?? [],
    allergies: h?.allergies ?? [],
    injuries: h?.injuries ?? [],
    medications: h?.medications ?? '',
    healthConsent: !!h?.consent_given_at,
    validation: v
      ? { state: v.state, by: v.professional_name ?? undefined, note: v.note || undefined, at: v.decided_at ?? undefined }
      : undefined,
    weights: weights
      .map((w) => ({ date: w.logged_on as string, kg: Number(w.weight_kg) }))
      .sort((x, y) => x.date.localeCompare(y.date)),
  };
}

export async function loadAccount(db: SupabaseClient, userId: string): Promise<Account> {
  const { data, error } = await db.from('profiles').select('id, display_name, role').eq('id', userId).single();
  fail(error);
  return { id: data!.id, name: data!.display_name, role: data!.role };
}

/** Charge le profil complet d'un membre, ou null s'il n'a pas encore fait son bilan. */
export async function loadProfile(db: SupabaseClient, userId: string, name: string): Promise<Profile | null> {
  const [a, h, w, v] = await Promise.all([
    db.from('assessments').select('*').eq('user_id', userId).maybeSingle(),
    db.from('health_profiles').select('*').eq('user_id', userId).maybeSingle(),
    db.from('weight_logs').select('logged_on, weight_kg').eq('user_id', userId),
    db.from('validation_requests').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  [a, h, w, v].forEach((r) => fail(r.error));
  if (!a.data) return null;
  return toProfile(name, a.data, h.data, w.data ?? [], v.data);
}

/**
 * Enregistre le profil. Sans consentement, aucune donnée de santé n'est conservée
 * (la base le refuse de toute façon).
 */
export async function saveProfile(db: SupabaseClient, p: Profile, prev?: Profile | null): Promise<void> {
  const consent = p.healthConsent;
  const assessment = {
    user_id: p.id,
    age: p.age,
    sex: p.sex,
    height_cm: p.heightCm,
    weight_kg: p.weights.at(-1)?.kg ?? p.weightKg,
    waist_cm: p.waistCm ?? null,
    goal: p.goal,
    target_weight_kg: p.targetWeightKg ?? null,
    activity: p.activity,
    sport_level: p.sportLevel,
    sessions_per_week: p.sessionsPerWeek,
    session_minutes: p.sessionMinutes,
    equipment: p.equipment,
    region: p.region,
    diets: p.diets,
    refused_foods: p.refusedFoods,
    meals_per_day: p.mealsPerDay,
    sleep_hours: p.sleepHours,
    updated_at: new Date().toISOString(),
  };
  const health = {
    user_id: p.id,
    consent_given_at: consent ? (prev?.healthConsent ? undefined : new Date().toISOString()) : null,
    conditions: consent ? p.conditions : [],
    allergies: consent ? p.allergies : [],
    injuries: consent ? p.injuries : [],
    medications: consent ? p.medications : '',
    updated_at: new Date().toISOString(),
  };
  fail((await db.from('assessments').upsert(assessment)).error);
  fail((await db.from('health_profiles').upsert(health)).error);

  // Pesées nouvelles ou modifiées
  const before = new Map((prev?.weights ?? []).map((w) => [w.date, w.kg]));
  const changed = p.weights.filter((w) => before.get(w.date) !== w.kg);
  if (changed.length) {
    const rows = changed.map((w) => ({ user_id: p.id, logged_on: w.date, weight_kg: w.kg }));
    fail((await db.from('weight_logs').upsert(rows, { onConflict: 'user_id,logged_on' })).error);
  }

  // Nouvelle demande de validation
  if (p.validation?.state === 'pending' && prev?.validation?.state !== 'pending') {
    await requestValidation(db, p);
  }
}

export async function requestValidation(db: SupabaseClient, p: Profile): Promise<void> {
  const t = triage(p);
  const { error } = await db.from('validation_requests').insert({
    user_id: p.id,
    triage_status: t.status,
    rules_version: t.rulesVersion,
    reasons: t.reasons,
  });
  fail(error);
}

export async function createProfile(db: SupabaseClient, p: Profile): Promise<void> {
  if (p.weights.length === 0) p = { ...p, weights: [{ date: today(), kg: p.weightKg }] };
  await saveProfile(db, p, null);
}

// ---------- Espace professionnel ----------

export interface ReviewItem {
  requestId: string;
  profile: Profile;
}

/** Demandes en attente et dossiers déjà traités par ce professionnel. */
export async function loadReviews(db: SupabaseClient, proId: string): Promise<ReviewItem[]> {
  const { data: reqs, error } = await db
    .from('validation_requests')
    .select('*')
    .order('created_at', { ascending: false });
  fail(error);
  // Une seule demande (la plus récente) par membre
  const latest = new Map<string, any>();
  for (const r of reqs ?? []) if (!latest.has(r.user_id)) latest.set(r.user_id, r);
  const ids = [...latest.keys()];
  if (ids.length === 0) return [];

  const [names, a, h, w] = await Promise.all([
    db.from('profiles').select('id, display_name').in('id', ids),
    db.from('assessments').select('*').in('user_id', ids),
    db.from('health_profiles').select('*').in('user_id', ids),
    db.from('weight_logs').select('user_id, logged_on, weight_kg').in('user_id', ids),
  ]);
  [names, a, h, w].forEach((r) => fail(r.error));

  // Chaque consultation de dossier est journalisée
  await db.from('access_logs').insert(ids.map((id) => ({ actor_id: proId, subject_id: id, action: 'review_list' })));

  return ids.flatMap((id) => {
    const assessment = a.data?.find((x) => x.user_id === id);
    if (!assessment) return [];
    const name = names.data?.find((x) => x.id === id)?.display_name ?? 'Membre';
    const profile = toProfile(
      name,
      assessment,
      h.data?.find((x) => x.user_id === id),
      (w.data ?? []).filter((x) => x.user_id === id),
      latest.get(id),
    );
    return [{ requestId: latest.get(id)!.id, profile }];
  });
}

export async function decide(db: SupabaseClient, requestId: string, state: 'approved' | 'rejected', note: string): Promise<void> {
  const { error } = await db.from('validation_requests').update({ state, note }).eq('id', requestId);
  fail(error);
}
