import { useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Field } from './ui';

type Mode = 'signin' | 'signup' | 'reset' | 'new-password';

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
  'Email not confirmed': 'Confirme d’abord ton adresse e-mail grâce au lien reçu.',
  'User already registered': 'Un compte existe déjà avec cet e-mail.',
};
const translate = (m: string) => ERRORS[m] ?? (m.includes('Password') ? 'Mot de passe trop faible (8 caractères minimum).' : m);

export function Auth({ db, recovery = false, initialMode = 'signup', onBack, onPasswordSet }: {
  db: SupabaseClient; recovery?: boolean; initialMode?: 'signin' | 'signup'; onBack?: () => void; onPasswordSet?: () => void;
}) {
  const [mode, setMode] = useState<Mode>(recovery ? 'new-password' : initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    const redirect = window.location.origin + window.location.pathname;
    try {
      if (mode === 'signin') {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await db.auth.signUp({
          email, password, options: { data: { name: name.trim() }, emailRedirectTo: redirect },
        });
        if (error) throw error;
        if (!data.session) setInfo('Compte créé ! Clique sur le lien envoyé à ' + email + ' pour l’activer.');
      } else if (mode === 'reset') {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: redirect });
        if (error) throw error;
        setInfo('Si un compte existe, un lien de réinitialisation a été envoyé à ' + email + '.');
      } else {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        onPasswordSet?.();
      }
    } catch (err) {
      setError(translate((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const title = { signin: 'Content de te revoir', signup: 'Crée ton compte', reset: 'Mot de passe oublié', 'new-password': 'Choisis un nouveau mot de passe' }[mode];
  const action = { signin: 'Se connecter', signup: 'Créer mon compte', reset: 'Recevoir le lien', 'new-password': 'Enregistrer le mot de passe' }[mode];
  const intro = {
    signin: 'Retrouve ton programme là où tu l’as laissé.',
    signup: 'Ensuite, ton bilan prend cinq minutes. Ton programme s’affiche juste après.',
    reset: 'Indique ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.',
    'new-password': '8 caractères minimum.',
  }[mode];

  return (
    <div className="auth">
      <header className="l-top">
        {onBack ? <button type="button" className="wordmark" onClick={onBack}>Yaram</button> : <span className="wordmark">Yaram</span>}
      </header>
      <form className="auth-form" onSubmit={submit}>
        <h1 className="stretch stretch-sm">{title}</h1>
        <p className="lead">{intro}</p>
        {mode === 'signup' && (
          <Field label="Prénom"><input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></Field>
        )}
        {mode !== 'new-password' && (
          <Field label="E-mail"><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
        )}
        {mode !== 'reset' && (
          <Field label="Mot de passe" hint={mode === 'signin' ? undefined : '8 caractères minimum'}>
            <input
              required type="password" minLength={mode === 'signin' ? undefined : 8} value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </Field>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {info && <p className="note" role="status">{info}</p>}
        <button className="btn btn-large" disabled={busy}>{busy ? 'Un instant…' : action}</button>

        {mode !== 'new-password' && (
          <div className="auth-links">
            {mode === 'signin' ? (
              <>
                <button type="button" className="link-quiet" onClick={() => setMode('signup')}>Pas encore de compte ? Inscris-toi</button>
                <button type="button" className="link-quiet" onClick={() => setMode('reset')}>Mot de passe oublié</button>
              </>
            ) : (
              <button type="button" className="link-quiet" onClick={() => setMode('signin')}>J’ai déjà un compte</button>
            )}
          </div>
        )}
      </form>

    </div>
  );
}
