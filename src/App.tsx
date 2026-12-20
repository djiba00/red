import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { CloudApp } from './CloudApp';
import { DemoApp } from './DemoApp';
import { Auth } from './components/Auth';
import { Disclaimer } from './components/ui';
import { supabase } from './supabase';

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [recovery, setRecovery] = useState(false);
  const [demo, setDemo] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (demo || !supabase) return <DemoApp onExit={supabase ? () => setDemo(false) : undefined} />;
  if (session === undefined) return <p className="muted center">Chargement…</p>;
  if (!session || recovery) {
    return (
      <div className="app">
        <header className="topbar"><span className="brand">Yaram<span>.</span></span></header>
        <Auth db={supabase} recovery={recovery} onDemo={() => setDemo(true)} onPasswordSet={() => setRecovery(false)} />
        <footer><Disclaimer /></footer>
      </div>
    );
  }
  return <CloudApp key={session.user.id} db={supabase} session={session} />;
}
