import { useState } from 'react';
import { computeIndicators } from '../engine/indicators';
import { triage } from '../engine/triage';
import type { Profile } from '../engine/types';
import { CONDITION_LABEL, GOAL_LABEL } from './Onboarding';
import { Card, StatusBadge } from './ui';

export function Pro({ profiles, onUpdate, reviewerName = 'Dr. démo (nutritionniste)' }: {
  profiles: Profile[]; onUpdate: (p: Profile) => void; reviewerName?: string;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const flagged = profiles
    .map((p) => ({ p, t: triage(p) }))
    .filter(({ t }) => t.status === 'validation_required' || t.status === 'medical_first');
  const pending = flagged.filter(({ p }) => p.validation?.state === 'pending');
  const others = flagged.filter(({ p }) => p.validation?.state !== 'pending');

  const decide = (p: Profile, state: 'approved' | 'rejected') =>
    onUpdate({
      ...p,
      validation: { state, by: reviewerName, note: notes[p.id] ?? '', at: new Date().toISOString() },
    });

  const row = ({ p, t }: (typeof flagged)[number], actionable: boolean) => {
    const ind = computeIndicators(p);
    return (
      <Card key={p.id} title={<>{p.name} <small className="muted">· {p.age} ans · {GOAL_LABEL[p.goal]}</small></>}>
        <StatusBadge status={t.status} />
        {p.validation && <span className="muted"> · demande {{ pending: 'en attente', approved: 'validée', rejected: 'refusée' }[p.validation.state]}</span>}
        <dl className="kv">
          <dt>Indicateurs</dt><dd>IMC {ind.bmi} · cible {ind.targetKcal} kcal · {ind.proteinG} g protéines</dd>
          <dt>Pathologies</dt><dd>{p.conditions.map((c) => CONDITION_LABEL[c]).join(', ') || '—'}</dd>
          <dt>Traitements</dt><dd>{p.medications || '—'}</dd>
        </dl>
        <ul className="reasons">{t.reasons.map((r) => <li key={r.rule}><span className={`dot dot-${r.status}`} />{r.message}</li>)}</ul>
        {actionable && t.status === 'validation_required' && (
          <>
            <textarea
              placeholder="Note pour le membre (ajustements, consignes, suivi demandé…)"
              value={notes[p.id] ?? ''}
              onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
            />
            <div className="actions">
              <button type="button" className="btn" onClick={() => decide(p, 'approved')}>Valider le programme</button>
              <button type="button" className="btn-ghost" onClick={() => decide(p, 'rejected')}>Refuser / suivi individuel</button>
            </div>
          </>
        )}
        {t.status === 'medical_first' && <p className="note">Consultation médicale requise : aucune validation possible sur la plateforme.</p>}
      </Card>
    );
  };

  return (
    <div className="grid">
      <Card title="Espace professionnel">
        <p className="muted">
          Vous ne voyez que les membres dont le profil nécessite une validation. Chaque consultation de dossier est
          journalisée. Les décisions médicales restent sous votre responsabilité professionnelle.
        </p>
      </Card>
      <h3 className="section">À valider ({pending.length})</h3>
      {pending.length === 0 && <p className="muted">Aucune demande en attente.</p>}
      {pending.map((x) => row(x, true))}
      {others.length > 0 && <h3 className="section">Autres profils signalés</h3>}
      {others.map((x) => row(x, false))}
    </div>
  );
}
