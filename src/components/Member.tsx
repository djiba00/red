import { useMemo, useState } from 'react';
import { computeIndicators, goalProgress, programDay } from '../engine/indicators';
import { SLOT_LABEL, planDay, planWeek, shoppingList, type PlannedMeal } from '../engine/nutrition';
import { programUnlocked, triage } from '../engine/triage';
import type { Profile } from '../engine/types';
import { DAY_NAMES, PROGRAM_LABEL, weekProgram, type SessionBlock } from '../engine/workouts';
import { CoachDialog } from './Coach';
import { CONDITION_LABEL, GOAL_LABEL } from './Onboarding';
import { Card, Icon, Stat, StatusBadge, type IconName } from './ui';

type Tab = 'dashboard' | 'nutrition' | 'sport' | 'progress' | 'health';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Aujourd’hui', icon: 'home' },
  { id: 'nutrition', label: 'Repas', icon: 'bowl' },
  { id: 'sport', label: 'Séances', icon: 'move' },
  { id: 'progress', label: 'Suivi', icon: 'chart' },
  { id: 'health', label: 'Santé', icon: 'heart' },
];

const fmt = (n: number) => n.toLocaleString('fr-FR');

export function Member({ profile, onUpdate }: { profile: Profile; onUpdate: (p: Profile) => void }) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const t = useMemo(() => triage(profile), [profile]);
  const unlocked = programUnlocked(profile, t);

  return (
    <div className="member">
      <nav className="tabs" aria-label="Sections">
        {TABS.map((x) => (
          <button key={x.id} type="button" className={`tab ${tab === x.id ? 'tab-on' : ''}`} aria-current={tab === x.id ? 'page' : undefined} onClick={() => setTab(x.id)}>
            <Icon name={x.icon} /> <span>{x.label}</span>
          </button>
        ))}
      </nav>
      {tab === 'dashboard' && <Dashboard profile={profile} unlocked={unlocked} onGo={setTab} onUpdate={onUpdate} />}
      {tab === 'nutrition' && (unlocked ? <Nutrition profile={profile} /> : <Locked profile={profile} onUpdate={onUpdate} />)}
      {tab === 'sport' && (unlocked ? <Sport profile={profile} /> : <Locked profile={profile} onUpdate={onUpdate} />)}
      {tab === 'progress' && <Progress profile={profile} onUpdate={onUpdate} />}
      {tab === 'health' && <Health profile={profile} onUpdate={onUpdate} />}
    </div>
  );
}

function Locked({ profile, onUpdate }: { profile: Profile; onUpdate: (p: Profile) => void }) {
  const t = triage(profile);
  return (
    <Card className="locked">
      <StatusBadge status={t.status} />
      {t.status === 'medical_first' ? (
        <p>Ton bilan signale un risque qui nécessite l’avis d’un médecin avant tout programme. Une fois cet avis obtenu, un professionnel Yaram pourra construire ton accompagnement.</p>
      ) : profile.validation?.state === 'pending' ? (
        <p>Ta demande est en cours d’examen par un professionnel de santé. Ton programme apparaîtra ici dès sa validation.</p>
      ) : profile.validation?.state === 'rejected' ? (
        <p>Le professionnel n’a pas validé de programme automatisé : {profile.validation.note || 'un suivi individuel est recommandé.'}</p>
      ) : (
        <>
          <p>Ton profil nécessite la validation d’un professionnel de santé avant de recevoir un programme.</p>
          <button type="button" className="btn" onClick={() => onUpdate({ ...profile, validation: { state: 'pending' } })}>
            Demander la validation
          </button>
        </>
      )}
      <ul className="reasons">
        {t.reasons.filter((r) => r.status !== 'auto').map((r) => <li key={r.rule}>{r.message}</li>)}
      </ul>
    </Card>
  );
}

function Dashboard({ profile, unlocked, onGo, onUpdate }: {
  profile: Profile; unlocked: boolean; onGo: (t: Tab) => void; onUpdate: (p: Profile) => void;
}) {
  const ind = computeIndicators(profile);
  const t = triage(profile);
  const progress = goalProgress(profile);
  const day = programDay(profile);
  const current = profile.weights.at(-1)?.kg ?? profile.weightKg;
  const plan = unlocked ? planDay(profile, day) : null;
  const week = unlocked ? weekProgram(profile) : null;
  const todayIdx = (new Date().getDay() + 6) % 7;
  const session = week?.sessions.find((s) => s.dayIndex === todayIdx);
  const mealOf = (slot: string) => plan?.meals.find((m) => m.slot === slot);

  return (
    <div className="grid">
      <Card className="hero">
        <div className="hero-top">
          <div>
            <p className="muted">Bonjour {profile.name}</p>
            <StatusBadge status={t.status} />
            {profile.validation?.state === 'approved' && (
              <p className="muted validated">✓ Programme validé par {profile.validation.by ?? 'un professionnel'}{profile.validation.note ? ` : « ${profile.validation.note} »` : ''}</p>
            )}
          </div>
          <div className="day-pill">Jour {day}<small>/ 90</small></div>
        </div>
        <p className="goal-label">Objectif : {GOAL_LABEL[profile.goal].toLowerCase()}</p>
        <h2 className="goal">
          {profile.targetWeightKg ? <>{fmt(profile.weights[0]?.kg ?? profile.weightKg)} → {fmt(profile.targetWeightKg)} kg</> : `${fmt(current)} kg`}
        </h2>
        {progress !== undefined && (
          <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-bar" style={{ width: `${progress}%` }} />
            <span>{progress} % · actuellement {fmt(current)} kg</span>
          </div>
        )}
      </Card>

      <div className="stats">
        <Stat value={fmt(ind.targetKcal)} label="Calories / jour" hint={`Dépense estimée ${fmt(ind.tdee)}`} />
        <Stat value={`${ind.proteinG} g`} label="Protéines / jour" />
        <Stat value={`${ind.activityMinutes} min`} label="Activité physique" />
        <Stat value={`${fmt(ind.waterL)} L`} label="Repère d’hydratation" />
      </div>

      {unlocked ? (
        <Card title="Mon programme du jour">
          <ul className="timeline">
            <li><b>Matin</b><MealLine meal={mealOf('breakfast')} /></li>
            <li><b>Midi</b><MealLine meal={mealOf('lunch')} /></li>
            <li><b>Après-midi</b><span>{session ? `${session.title} (${session.minutes} min)` : week?.restDayAdvice}</span></li>
            <li><b>Soir</b><MealLine meal={mealOf('dinner')} /></li>
          </ul>
          <div className="actions">
            <button type="button" className="btn-ghost" onClick={() => onGo('nutrition')}>Voir mes menus</button>
            <button type="button" className="btn-ghost" onClick={() => onGo('sport')}>Voir mes séances</button>
          </div>
        </Card>
      ) : (
        <Locked profile={profile} onUpdate={onUpdate} />
      )}

      <Card title="Mes indicateurs">
        <dl className="kv">
          <dt>IMC</dt><dd>{ind.bmi} — {ind.bmiCategory}</dd>
          <dt>Poids de référence</dt><dd>{ind.healthyWeightRange[0]} – {ind.healthyWeightRange[1]} kg</dd>
          <dt>Métabolisme de base</dt><dd>{fmt(ind.bmr)} kcal</dd>
          {ind.waistToHeight && <><dt>Tour de taille / taille</dt><dd>{ind.waistToHeight} {ind.waistToHeight > 0.5 ? '(au-dessus de 0,5)' : ''}</dd></>}
        </dl>
      </Card>
    </div>
  );
}

function MealLine({ meal }: { meal?: ReturnType<typeof planDay>['meals'][number] }) {
  if (!meal) return <span>—</span>;
  return <span className="meal-line">{meal.dish.name}<small>{meal.grams} g</small></span>;
}

/** Répartition de l'énergie du repas entre protéines, glucides et lipides. */
function Macros({ meal }: { meal: PlannedMeal }) {
  const parts = [
    { key: 'p', label: 'Protéines', g: meal.protein, kcal: meal.protein * 4 },
    { key: 'c', label: 'Glucides', g: meal.carbs, kcal: meal.carbs * 4 },
    { key: 'f', label: 'Lipides', g: meal.fat, kcal: meal.fat * 9 },
  ];
  const total = parts.reduce((s, x) => s + x.kcal, 0) || 1;
  return (
    <div className="macros">
      <div className="macro-bar" aria-hidden="true">
        {parts.map((x) => <span key={x.key} className={`mb-${x.key}`} style={{ flexGrow: x.kcal / total }} />)}
      </div>
      <dl>
        {parts.map((x) => (
          <div key={x.key}><dt><i className={`mb-${x.key}`} />{x.label}</dt><dd>{x.g} g</dd></div>
        ))}
        <div><dt>Fibres</dt><dd>{meal.fiber} g</dd></div>
      </dl>
    </div>
  );
}

function Nutrition({ profile }: { profile: Profile }) {
  const [view, setView] = useState<'day' | 'week' | 'shopping'>('day');
  const day = programDay(profile);
  const ind = computeIndicators(profile);
  const today = planDay(profile, day);
  const week = planWeek(profile, day);
  const shopping = shoppingList(week);
  const proteinGap = today.protein < ind.proteinG * 0.85;

  return (
    <div className="grid">
      <div className="segmented">
        {(['day', 'week', 'shopping'] as const).map((v) => (
          <button key={v} type="button" className={view === v ? 'seg-on' : ''} onClick={() => setView(v)}>
            {{ day: 'Aujourd’hui', week: 'Semaine', shopping: 'Liste de courses' }[v]}
          </button>
        ))}
      </div>

      {view === 'day' && (
        <>
          <div className="stats">
            <Stat value={`${fmt(today.kcal)} / ${fmt(ind.targetKcal)}`} label="kcal prévues / cible" />
            <Stat value={`${today.protein} / ${ind.proteinG} g`} label="Protéines prévues / cible" />
            <Stat value={`${today.fiber} g`} label="Fibres prévues (repère 25–30 g)" />
          </div>
          {proteinGap && (
            <p className="note">Pour atteindre ta cible de protéines, ajoute une source simple : œufs, poisson, niébé, lait caillé ou arachides (selon tes allergies).</p>
          )}
          {today.meals.map((m, i) => (
            <Card key={i} title={<>{SLOT_LABEL[m.slot]} <small className="muted">{m.kcal} kcal</small></>}>
              <p className="dish">{m.dish.name}</p>
              <p className="muted">Portion : {m.grams} g</p>
              <Macros meal={m} />
              {m.dish.benefits.length > 0 && (
                <ul className="benefits" aria-label="Ce que ce repas t’apporte">
                  {m.dish.benefits.map((b) => <li key={b}>{b}</li>)}
                </ul>
              )}
              <details className="plate-detail">
                <summary>Dans l’assiette</summary>
                <ul>
                  {[...m.dish.plate].sort((a, b) => b.g - a.g).map((it) => (
                    <li key={it.name}><span>{it.name.replace(/ \(.*\)$/, '')}</span><span>{Math.max(5, Math.round((it.g * m.grams) / m.dish.portionG / 5) * 5)} g</span></li>
                  ))}
                </ul>
              </details>
              {m.alternatives.length > 0 && (
                <p className="alts">Alternatives : {m.alternatives.map((a) => a.name).join(' · ')}</p>
              )}
            </Card>
          ))}
        </>
      )}

      {view === 'week' && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Jour</th>{today.meals.map((m, i) => <th key={i}>{SLOT_LABEL[m.slot]}</th>)}<th>kcal</th></tr></thead>
            <tbody>
              {week.map((d) => (
                <tr key={d.day}>
                  <td>J{d.day}</td>
                  {d.meals.map((m, i) => <td key={i}>{m.dish.name}<br /><small className="muted">{m.grams} g</small></td>)}
                  <td>{fmt(d.kcal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'shopping' && (
        <Card title={`Courses pour 7 jours (J${day} à J${day + 6})`}>
          <ul className="shopping">
            {shopping.map((s) => (
              <li key={s.name}>
                <label><input type="checkbox" /> {s.name}</label>
                <span>{s.grams >= 1000 ? `${fmt(s.grams / 1000)} kg` : `${s.grams} g`}</span>
              </li>
            ))}
          </ul>
          <p className="muted">Quantités pour une personne, arrondies aux 50 g supérieurs.</p>
        </Card>
      )}
    </div>
  );
}

function Sport({ profile }: { profile: Profile }) {
  const w = weekProgram(profile);
  const [demo, setDemo] = useState<SessionBlock | null>(null);
  return (
    <div className="grid">
      {demo && (
        <CoachDialog id={demo.exercise.id} name={demo.exercise.name} cue={demo.exercise.cue}
          prescription={demo.prescription} onClose={() => setDemo(null)} />
      )}
      <Card title={PROGRAM_LABEL[w.type]}>
        <p className="muted">{w.sessions.length} séance(s) par semaine · {w.restDayAdvice}</p>
        {w.restrictions.length > 0 && (
          <ul className="reasons">{w.restrictions.map((r) => <li key={r}>{r}</li>)}</ul>
        )}
        <p className="note">Arrête immédiatement en cas de douleur thoracique, d’essoufflement anormal, de vertige ou de douleur articulaire vive.</p>
      </Card>
      {w.sessions.map((s) => (
        <Card key={s.dayIndex} title={<>{DAY_NAMES[s.dayIndex]} <small className="muted">· {s.minutes} min</small></>}>
          <ol className="exercises">
            {s.blocks.map((b, i) => (
              <li key={i}>
                <div className="ex-row">
                  <div>
                    <div><b>{b.exercise.name}</b> <span className="presc">{b.prescription}</span></div>
                    <small className="muted">{b.exercise.cue}{b.substitutedFor ? ` · remplace « ${b.substitutedFor} »` : ''}</small>
                  </div>
                  <button type="button" className="demo-btn" onClick={() => setDemo(b)} aria-label={`Voir le mouvement : ${b.exercise.name}`}>
                    <Icon name="play" size={14} /> Voir
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}

function Progress({ profile, onUpdate }: { profile: Profile; onUpdate: (p: Profile) => void }) {
  const [kg, setKg] = useState('');
  const ws = profile.weights;
  const add = () => {
    const v = Number(kg.replace(',', '.'));
    if (!v || v < 25 || v > 350) return;
    const date = new Date().toISOString().slice(0, 10);
    const weights = [...ws.filter((w) => w.date !== date), { date, kg: v }].sort((a, b) => a.date.localeCompare(b.date));
    onUpdate({ ...profile, weights, weightKg: v });
    setKg('');
  };
  const first = ws[0]?.kg;
  const last = ws.at(-1)?.kg;
  const delta = first !== undefined && last !== undefined ? Math.round((last - first) * 10) / 10 : 0;

  return (
    <div className="grid">
      <Card title="Ma courbe de poids">
        <WeightChart profile={profile} />
        <p className="muted">
          {ws.length} pesée(s) · évolution {delta > 0 ? '+' : ''}{fmt(delta)} kg
          {ws.length >= 3 && Math.abs(ws.at(-1)!.kg - ws.at(-3)!.kg) < 0.2 && ' · palier détecté : c’est normal, garde le cap une à deux semaines.'}
        </p>
      </Card>
      <Card title="Nouvelle pesée">
        <div className="row">
          <input inputMode="decimal" placeholder="Poids du jour (kg)" value={kg} onChange={(e) => setKg(e.target.value)} />
          <button type="button" className="btn" onClick={add}>Enregistrer</button>
        </div>
        <p className="muted">Conseil : pèse-toi le matin, à jeun, une fois par semaine.</p>
      </Card>
    </div>
  );
}

function WeightChart({ profile }: { profile: Profile }) {
  const ws = profile.weights;
  if (ws.length < 2) return <p className="muted">Ajoute une deuxième pesée pour voir ta courbe.</p>;
  const values = [...ws.map((w) => w.kg), ...(profile.targetWeightKg ? [profile.targetWeightKg] : [])];
  const min = Math.min(...values) - 1;
  const max = Math.max(...values) + 1;
  const W = 320, H = 140, P = 24;
  const x = (i: number) => P + (i * (W - 2 * P)) / (ws.length - 1);
  const y = (v: number) => P + ((max - v) * (H - 2 * P)) / (max - min);
  const pts = ws.map((w, i) => `${x(i)},${y(w.kg)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Évolution du poids">
      {profile.targetWeightKg && (
        <>
          <line x1={P} x2={W - P} y1={y(profile.targetWeightKg)} y2={y(profile.targetWeightKg)} className="chart-target" />
          <text x={W - P} y={y(profile.targetWeightKg) - 4} textAnchor="end" className="chart-label">objectif {fmt(profile.targetWeightKg)} kg</text>
        </>
      )}
      <polyline points={pts} className="chart-line" />
      {ws.map((w, i) => <circle key={w.date} cx={x(i)} cy={y(w.kg)} r={3.5} className="chart-dot"><title>{w.date} : {w.kg} kg</title></circle>)}
    </svg>
  );
}

function Health({ profile, onUpdate }: { profile: Profile; onUpdate: (p: Profile) => void }) {
  const t = triage(profile);
  return (
    <div className="grid">
      <Card title="Mon statut d’accompagnement">
        <StatusBadge status={t.status} />
        {t.reasons.length === 0 ? (
          <p>Aucune contrainte particulière déclarée : ton programme est entièrement automatisé.</p>
        ) : (
          <ul className="reasons">{t.reasons.map((r) => <li key={r.rule}><span className={`dot dot-${r.status}`} />{r.message}</li>)}</ul>
        )}
        <p className="muted">Règles de triage version {t.rulesVersion}. En cas de doute, le niveau le plus prudent s’applique.</p>
      </Card>
      <Card title="Ce que j’ai déclaré">
        <dl className="kv">
          <dt>Pathologies</dt><dd>{profile.conditions.map((c) => CONDITION_LABEL[c]).join(', ') || 'Aucune'}</dd>
          <dt>Allergies</dt><dd>{profile.allergies.join(', ') || 'Aucune'}</dd>
          <dt>Blessures</dt><dd>{profile.injuries.join(', ') || 'Aucune'}</dd>
          <dt>Traitements</dt><dd>{profile.medications || 'Aucun'}</dd>
        </dl>
      </Card>
      <Card title="Mes données">
        <label className="consent">
          <input type="checkbox" checked={profile.healthConsent} onChange={(e) => onUpdate({ ...profile, healthConsent: e.target.checked })} />
          <span>Consentement au traitement de mes données de santé (révocable à tout moment).</span>
        </label>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `yaram-${profile.name}.json`;
            a.click();
          }}
        >
          Exporter mes données
        </button>
      </Card>
    </div>
  );
}
