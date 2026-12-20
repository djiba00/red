import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { CloudApp } from './CloudApp';
import { DemoApp } from './DemoApp';
import { Auth } from './components/Auth';
import { Landing } from './components/Landing';
import { supabase } from './supabase';

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [recovery, setRecovery] = useState(false);
  const [demo, setDemo] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (demo) return <DemoApp onExit={() => setDemo(false)} />;
  // Sans Supabase configuré (vitrine hors ligne) : accueil, puis tous les boutons mènent à la démo.
  if (!supabase) {
    const open = () => setDemo(true);
    return <Landing onSignup={open} onSignin={open} onDemo={open} />;
  }
  if (session === undefined) return <p className="muted center">Chargement…</p>;
  if (recovery || (!session && authMode)) {
    return (
      <Auth
        key={authMode ?? 'recovery'}
        db={supabase}
        recovery={recovery}
        initialMode={authMode ?? 'signin'}
        onBack={() => setAuthMode(null)}
        onPasswordSet={() => setRecovery(false)}
      />
    );
  }
  if (!session) {
    return <Landing onSignup={() => setAuthMode('signup')} onSignin={() => setAuthMode('signin')} onDemo={() => setDemo(true)} />;
  }
  return <CloudApp key={session.user.id} db={supabase} session={session} />;
}
