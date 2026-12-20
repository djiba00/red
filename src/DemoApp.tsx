import { useEffect, useState } from 'react';
import { GOAL_LABEL, Onboarding } from './components/Onboarding';
import { Member } from './components/Member';
import { Pricing } from './components/Pricing';
import { Pro } from './components/Pro';
import { Disclaimer, StatusBadge } from './components/ui';
import { triage } from './engine/triage';
import type { Profile } from './engine/types';
import { load, reset, save, type AppState } from './store';

/** Démo hors ligne : profils fictifs stockés dans le navigateur. */
export function DemoApp({ onExit }: { onExit?: () => void }) {
  const [state, setState] = useState<AppState>(load);
  const [screen, setScreen] = useState<'home' | 'onboarding' | 'pricing'>('home');
  useEffect(() => save(state), [state]);

  const current = state.profiles.find((p) => p.id === state.currentId) ?? null;
  const update = (p: Profile) => setState((s) => ({ ...s, profiles: s.profiles.map((x) => (x.id === p.id ? p : x)) }));
  const goHome = () => { setState((s) => ({ ...s, currentId: null, mode: 'member' })); setScreen('home'); };

  let body;
  if (screen === 'onboarding') {
    body = (
      <Onboarding
        onCancel={() => setScreen('home')}
        onDone={(p) => { setState((s) => ({ ...s, profiles: [...s.profiles, p], currentId: p.id, mode: 'member' })); setScreen('home'); }}
      />
    );
  } else if (screen === 'pricing') {
    body = <Pricing />;
  } else if (state.mode === 'professional') {
    body = <Pro profiles={state.profiles} onUpdate={update} />;
  } else if (current) {
    body = <Member key={current.id} profile={current} onUpdate={update} />;
  } else {
    body = (
      <div className="home">
        <section className="intro">
          <span className="pill demo-pill">Démo · profils fictifs</span>
          <h1>Mon programme.<br />Mon corps.<br /><span>Mes résultats.</span></h1>
          <p>Nutrition personnalisée avec la cuisine que tu connais, sport adapté à ton niveau, suivi intelligent — et des limites médicales clairement définies.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setScreen('onboarding')}>Faire mon bilan</button>
            <button type="button" className="btn-ghost" onClick={() => setState((s) => ({ ...s, mode: 'professional' }))}>Espace professionnel</button>
          </div>
        </section>
        <h3 className="section">Profils enregistrés sur cet appareil</h3>
        <div className="profiles">
          {state.profiles.map((p) => (
            <button key={p.id} type="button" className="profile-card" onClick={() => setState((s) => ({ ...s, currentId: p.id }))}>
              <span className="avatar" aria-hidden>{p.name.slice(0, 1)}</span>
              <span>
                <b>{p.name}</b>
                <small>{GOAL_LABEL[p.goal]}</small>
                <StatusBadge status={triage(p).status} />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={goHome}>Yaram<span>.</span></button>
        <div className="topbar-actions">
          {state.mode === 'professional' && <span className="pill">Mode professionnel</span>}
          {current && state.mode === 'member' && screen === 'home' && <span className="pill">{current.name}</span>}
          <button type="button" className="link" onClick={() => setScreen(screen === 'pricing' ? 'home' : 'pricing')}>
            {screen === 'pricing' ? 'Retour' : 'Offres'}
          </button>
          {(current || state.mode === 'professional') && <button type="button" className="link" onClick={goHome}>Changer de profil</button>}
        </div>
      </header>
      <main>{body}</main>
      <footer>
        <Disclaimer />
        <button type="button" className="link small" onClick={() => { setState(reset()); setScreen('home'); }}>
          Réinitialiser la démo
        </button>
        {onExit && (
          <> · <button type="button" className="link small" onClick={onExit}>Quitter la démo</button></>
        )}
      </footer>
    </div>
  );
}
