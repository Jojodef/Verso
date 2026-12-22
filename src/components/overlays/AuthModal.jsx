/* Connexion / inscription (e-mail + mot de passe) et menu du compte, via Supabase Auth. */
import { useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { Avatar } from '../ui/Media.jsx';
import { Err, Field, FormBox, FormModal } from './forms.jsx';

const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PSEUDO = /^[a-z0-9_]{3,20}$/;

/** Traduit les erreurs de Supabase Auth en messages clairs (sans détail technique). */
const explain = e => {
  const m = String(e?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('email not confirmed')) return 'Confirme d’abord ton e-mail : le lien t’a été envoyé à l’inscription.';
  if (m.includes('already registered')) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Trop d’essais. Attends quelques minutes puis réessaie.';
  if (m.includes('password')) return 'Mot de passe refusé : choisis-en un plus long ou moins courant.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
};

function Account() {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const out = async () => {
    setBusy(true);
    await supabase.auth.signOut();
    dispatch({ type: 'aux' });
    dispatch({ type: 'toast', m: 'Tu es déconnecté·e' });
  };
  return (
    <FormBox title="Mon compte" onClose={() => dispatch({ type: 'aux' })}>
      <div className="mt-4 flex items-center gap-3">
        <Avatar u={st.me} z="3rem" />
        <div className="min-w-0">
          <p className="truncate font-semibold">@{st.me}</p>
          <p className="mut truncate text-sm">{st.user.email}</p>
        </div>
      </div>
      <p className="mut mt-3 text-sm">
        Tes notes, tes avis, tes favoris, ta liste, tes explications, tes XP et tes punchlines proposées sont
        enregistrés sur ton compte.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn grow justify-center" onClick={() => nav({ v: 'prof', tab: 'a' })}>
          Voir mon profil
        </button>
        <button className="ab" onClick={out} disabled={busy}>
          Se déconnecter
        </button>
      </div>
    </FormBox>
  );
}

function Form() {
  const { dispatch } = useApp();
  const nav = useNav();
  const [mode, setMode] = useState('in'); // 'in' connexion, 'up' inscription
  const [f, setF] = useState({ pseudo: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const up = mode === 'up';
  const set = p => setF(x => ({ ...x, ...p }));
  const close = () => dispatch({ type: 'aux' });

  const submit = async e => {
    e.preventDefault();
    const email = f.email.trim(),
      pseudo = f.pseudo.trim().toLowerCase();
    setInfo('');
    if (!EMAIL.test(email)) return setErr('Cette adresse e-mail n’a pas l’air valide.');
    if (f.password.length < MIN_PASSWORD) return setErr(`Le mot de passe fait ${MIN_PASSWORD} caractères minimum.`);
    if (up && !PSEUDO.test(pseudo))
      return setErr('Pseudo : 3 à 20 caractères, lettres sans accent, chiffres ou « _ ».');
    setErr('');
    setBusy(true);
    try {
      if (up) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: f.password,
          options: { data: { username: pseudo } },
        });
        if (error) return setErr(explain(error));
        // pas de session : le projet demande de confirmer l'e-mail avant la première connexion
        if (!data.session) {
          setInfo('Compte créé. Ouvre le lien reçu par e-mail pour le confirmer, puis connecte-toi.');
          setMode('in');
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: f.password });
        if (error) return setErr(explain(error));
      }
      dispatch({ type: 'toast', m: up ? 'Compte créé : bienvenue sur Verso' : 'Connecté' });
      close();
    } catch {
      setErr('Connexion impossible : vérifie ta connexion internet.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormBox
      title={up ? 'Créer un compte' : 'Se connecter'}
      intro="Avec un compte, tes notes et tes punchlines sont gardées et visibles sur ton profil."
      step={mode}
      onClose={close}
    >
      <form onSubmit={submit} noValidate>
        {up ? (
          <Field id="au-pseudo" label="Pseudo" hint="Lettres minuscules, chiffres et « _ ».">
            <input
              id="au-pseudo"
              className="fi"
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={f.pseudo}
              onChange={e => set({ pseudo: e.target.value })}
              aria-describedby="au-pseudo-h"
            />
          </Field>
        ) : null}
        <Field id="au-email" label="E-mail">
          <input
            id="au-email"
            className="fi"
            type="email"
            autoComplete="email"
            value={f.email}
            onChange={e => set({ email: e.target.value })}
          />
        </Field>
        <Field id="au-pw" label="Mot de passe" hint={up ? `${MIN_PASSWORD} caractères minimum.` : undefined}>
          <input
            id="au-pw"
            className="fi"
            type="password"
            autoComplete={up ? 'new-password' : 'current-password'}
            value={f.password}
            onChange={e => set({ password: e.target.value })}
            aria-describedby={up ? 'au-pw-h' : undefined}
          />
        </Field>
        <Err>{err}</Err>
        {info ? (
          <p className="xpl mt-3" role="status">
            {info}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn grow justify-center" type="submit" disabled={busy}>
            {busy ? 'Un instant…' : up ? 'Créer mon compte' : 'Me connecter'}
          </button>
          <button
            className="ab"
            type="button"
            onClick={() => {
              setMode(up ? 'in' : 'up');
              setErr('');
              setInfo('');
            }}
          >
            {up ? 'J’ai déjà un compte' : 'Créer un compte'}
          </button>
        </div>
      </form>
      <p className="mut mt-4 text-xs">
        Sans compte, tu peux explorer avec le profil de démonstration ; rien n’est gardé sur un serveur.{' '}
        <button
          className="underline"
          type="button"
          onClick={() => {
            close();
            nav({ v: 'prof', tab: 'a' });
          }}
        >
          Voir le profil de démonstration
        </button>
      </p>
    </FormBox>
  );
}

function Unavailable() {
  const { dispatch } = useApp();
  return (
    <FormBox title="Comptes indisponibles" onClose={() => dispatch({ type: 'aux' })}>
      <p className="mt-3 text-sm">
        La connexion n’est pas configurée. Ajoute <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code>{' '}
        dans <code>.env.local</code>, puis relance <code>npm run dev</code>.
      </p>
    </FormBox>
  );
}

export default function AuthModal() {
  const { st } = useApp();
  return (
    <FormModal id="aum" open={st.au} label="Compte Verso">
      {st.au ? !supabase ? <Unavailable /> : st.user ? <Account /> : <Form /> : null}
    </FormModal>
  );
}
