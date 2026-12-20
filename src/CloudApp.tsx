import { useCallback, useEffect, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import {
  createProfile, decide, loadAccount, loadProfile, loadReviews, saveProfile, type Account, type ReviewItem,
} from './api';
import { Member } from './components/Member';
import { Onboarding } from './components/Onboarding';
import { Pricing } from './components/Pricing';
import { Pro } from './components/Pro';
import { Disclaimer } from './components/ui';
import type { Profile } from './engine/types';

/** Application connectée : données stockées dans Supabase, protégées par RLS. */
export function CloudApp({ db, session }: { db: SupabaseClient; session: Session }) {
  const userId = session.user.id;
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [screen, setScreen] = useState<'app' | 'pricing'>('app');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const acc = await loadAccount(db, userId);
      setAccount(acc);
      if (acc.role === 'member') setProfile(await loadProfile(db, userId, acc.name));
      else setReviews(await loadReviews(db, userId));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [db, userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const run = async (task: () => Promise<void>) => {
    setSaving(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(`Enregistrement impossible : ${(e as Error).message}`);
    } finally {
      await refresh();
      setSaving(false);
    }
  };

  const updateMember = (next: Profile) => {
    const prev = profile ?? null;
    if (prev?.healthConsent && !next.healthConsent) {
      if (!window.confirm('Retirer ton consentement supprimera tes données de santé de Yaram. Continuer ?')) return;
      next = { ...next, conditions: [], allergies: [], injuries: [], medications: '' };
    }
    setProfile(next); // affichage immédiat, puis synchronisation
    void run(() => saveProfile(db, next, prev));
  };

  const decideReview = (p: Profile) => {
    const item = reviews.find((r) => r.profile.id === p.id);
    if (!item || !p.validation || p.validation.state === 'pending') return;
    const { state, note = '' } = p.validation;
    void run(() => decide(db, item.requestId, state, note));
  };

  const signOut = () => void db.auth.signOut();

  let body;
  if (error && account === null) {
    body = <p className="error">{error}</p>;
  } else if (!account || (account.role === 'member' && profile === undefined)) {
    body = <p className="muted center">Chargement…</p>;
  } else if (screen === 'pricing') {
    body = <Pricing />;
  } else if (account.role !== 'member') {
    body = <Pro profiles={reviews.map((r) => r.profile)} onUpdate={decideReview} reviewerName={account.name} />;
  } else if (profile === null) {
    body = (
      <Onboarding
        initialName={account.name}
        cancelLabel="Se déconnecter"
        onCancel={signOut}
        onDone={(p) => void run(() => createProfile(db, { ...p, id: userId }))}
      />
    );
  } else {
    body = <Member profile={profile!} onUpdate={updateMember} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setScreen('app')}>Yaram<span>.</span></button>
        <div className="topbar-actions">
          {account && <span className="pill">{account.role === 'member' ? account.name : `${account.name} · professionnel`}</span>}
          {saving && <span className="muted small">Enregistrement…</span>}
          <button type="button" className="link" onClick={() => setScreen(screen === 'pricing' ? 'app' : 'pricing')}>
            {screen === 'pricing' ? 'Retour' : 'Offres'}
          </button>
          <button type="button" className="link" onClick={signOut}>Déconnexion</button>
        </div>
      </header>
      {error && account && <p className="error" role="alert">{error}</p>}
      <main>{body}</main>
      <footer><Disclaimer /></footer>
    </div>
  );
}
