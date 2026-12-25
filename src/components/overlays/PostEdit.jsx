/* Fenêtre « Poster mon edit » : lien TikTok / Instagram (Reels) / YouTube (Shorts) rattaché à un album et à un son. */
import { useEffect, useRef, useState } from 'react';
import { AL, S, XP, artistLine } from '../../data/index.js';
import { editLink, shortCode } from '../../lib/edit-link.js';
import { projet, supabase } from '../../lib/supabase.js';
import { resolveShort } from '../../lib/tiktok.js';
import { useApp } from '../../store/AppContext.jsx';
import { TITLE_MAX } from '../../store/edits.js';
import { newId } from '../../store/proposals.js';
import { draftEdit } from '../../store/reducer.js';
import { EDA } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

const BAD_LINK = 'Lien non reconnu : colle un lien TikTok, Instagram (Reels) ou YouTube (Shorts).';

/** Refus de la base, gardé à l'écran : quoi faire, puis le message de Supabase tel quel et le projet visé. */
function Refus({ titre, echec }) {
  const ref = useRef(null);
  // entre accolades : certains navigateurs renvoient une promesse, que React prendrait pour une fonction de nettoyage
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [echec]);
  return (
    <div ref={ref} className="pn rc mt-3 text-sm" role="alert" style={{ borderColor: 'var(--err)' }}>
      <p className="font-semibold" style={{ color: 'var(--err)' }}>
        {titre}
      </p>
      <p className="mt-1">{echec.aide}</p>
      {echec.brut ? (
        <p className="mut mt-2 font-mono text-xs break-words select-text">
          {echec.brut}
          {projet ? ' · projet ' + projet : ''}
        </p>
      ) : null}
    </div>
  );
}

function PostBody({ init }) {
  const { st, dispatch, publishEdit } = useApp();
  const [f, setF] = useState(() => ({ p: 'TikTok', al: init.al, s: init.s || AL[init.al].tr[0], u: '', h: '' }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(''); // '', 'lien' (lien court) ou 'envoi' (vers la base)
  const [echec, setEchec] = useState(null);
  // session ouverte mais compte pas encore lu : publier ne garderait l'edit que sur cet appareil, sans le dire
  const attente = !st.user && !!st.cpt;
  const set = patch => setF(x => ({ ...x, ...patch }));
  // fenêtre fermée pendant la vérification : on ne publie rien
  const ouvert = useRef(true);
  useEffect(() => {
    ouvert.current = true;
    return () => {
      ouvert.current = false;
    };
  }, []);

  const submit = async () => {
    const link = editLink(f.u);
    if (!link) return setErr(BAD_LINK);
    if (!link.url)
      return setErr('Ce lien TikTok n’est pas celui d’une vidéo : ouvre-la, puis Partager → Copier le lien.');
    setErr('');
    setEchec(null);
    let { url } = link;
    const code = link.p === 'TikTok' && !link.vid ? shortCode(url) : null;
    if (code) {
      setBusy('lien');
      const found = await resolveShort(code);
      if (!ouvert.current) return;
      setBusy('');
      if (found?.missing) return setErr('Ce lien court ne mène à aucune vidéo : copie-le à nouveau depuis TikTok.');
      // l'edit est gardé : on n'enregistre pas un lien qu'on ne saurait pas afficher
      if (!found)
        return setErr('Impossible de lire ce lien court pour le moment : réessaie, ou colle l’adresse complète.');
      url = found.url;
    }
    if (EDA(st).some(e => e.u === '*' && e.url === url)) return setErr('Tu as déjà posté ce lien.');
    const post = { type: 'postEdit', id: newId(), f: { s: f.s }, url, h: f.h.trim() };
    if (st.user) {
      const edit = draftEdit(st, { id: post.id, s: f.s, url, title: post.h });
      if (!edit) return setErr(BAD_LINK);
      setBusy('envoi');
      const refus = await publishEdit(edit);
      if (refus) {
        if (!ouvert.current) return dispatch({ type: 'toast', m: 'Edit non enregistré : ' + refus.aide });
        setBusy('');
        return setEchec(refus);
      }
      // il est dans la base : on l'affiche même si la fenêtre a été fermée entre-temps
    }
    dispatch(post);
  };

  return (
    <div className="sbx pn">
      <button className="vb x" data-close onClick={() => dispatch({ type: 'npx' })} aria-label="Fermer">
        <Icon n="x" />
      </button>
      <h2 className="dp pr-10 text-2xl">Poster mon edit</h2>
      <p className="mut text-sm">
        Colle le lien de ton edit TikTok, Reels ou Shorts et rattache-le à un album ou à un son.
      </p>
      <p className="mt-4 mb-1 text-sm font-semibold">Plateforme</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Plateforme">
        {['TikTok', 'Reels', 'Shorts'].map(p => (
          <button
            key={p}
            className={'chip' + (f.p === p ? ' on' : '')}
            onClick={() => set({ p })}
            aria-pressed={f.p === p}
          >
            {p}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-semibold" htmlFor="edu">
        Lien de l’edit
      </label>
      <input
        id="edu"
        className="fi mt-1"
        type="url"
        inputMode="url"
        placeholder="https://www.tiktok.com/@toi/video/…"
        value={f.u}
        onChange={e => {
          const l = editLink(e.target.value); // la plateforme suit le lien collé
          set({ u: e.target.value, ...(l && { p: l.p }) });
        }}
      />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="block text-sm font-semibold" htmlFor="eda">
            Album
          </label>
          <select
            id="eda"
            className="fi mt-1"
            value={f.al}
            onChange={e => set({ al: e.target.value, s: AL[e.target.value].tr[0] })}
          >
            {Object.keys(AL).map(i => (
              <option key={i} value={i}>
                {artistLine(i)} · {AL[i].t}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label className="block text-sm font-semibold" htmlFor="eds">
            Son
          </label>
          <select id="eds" className="fi mt-1" value={f.s} onChange={e => set({ s: e.target.value })}>
            {AL[f.al].tr.map(i => (
              <option key={i} value={i}>
                {S[i].t}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="mt-3 block text-sm font-semibold" htmlFor="edh">
        Titre de l’edit (facultatif)
      </label>
      <input
        id="edh"
        className="fi mt-1"
        maxLength={TITLE_MAX}
        placeholder="Ex : Le drop de Tchoin"
        value={f.h}
        onChange={e => set({ h: e.target.value })}
      />
      <p className="xpl mt-3">
        Tu gagnes <b>+{XP.ed} XP</b> (une fois par son) et le badge <b>Monteur</b>. Avec un lien TikTok, ta vraie vidéo
        s’affiche et se lit ici.
      </p>
      {st.user ? (
        <p className="mut mt-2 text-sm">Il sera visible par tout le monde, sous ton pseudo @{st.me}.</p>
      ) : st.cpt === 'lecture' ? (
        <p className="mut mt-2 text-sm">Verso lit ton compte, encore un instant.</p>
      ) : st.cpt ? (
        <Refus
          titre="Tu es connecté, mais Verso n’arrive pas à lire ton compte : rien ne peut être publié."
          echec={st.cpt}
        />
      ) : supabase ? (
        <p className="mut mt-2 text-sm">
          Tu n’es pas connecté : ton edit restera sur cet appareil.{' '}
          <button
            className="lnk"
            onClick={() => {
              dispatch({ type: 'npx' });
              dispatch({ type: 'auo' });
            }}
          >
            Connecte-toi
          </button>{' '}
          pour que tout le monde le voie.
        </p>
      ) : (
        <p className="mut mt-2 text-sm">Ton edit reste sur cet appareil.</p>
      )}
      <button
        className="btn mt-3 w-full justify-center disabled:opacity-60"
        onClick={submit}
        disabled={!!busy || attente}
        aria-busy={!!busy}
      >
        {busy === 'lien' ? 'Lecture du lien…' : busy === 'envoi' ? 'Publication…' : 'Publier l’edit'}
      </button>
      {echec ? <Refus titre="Ton edit n’a pas été enregistré." echec={echec} /> : null}
      {err ? (
        <p className="mt-2 text-sm" style={{ color: 'var(--err)' }} role="alert">
          {err}
        </p>
      ) : null}
    </div>
  );
}

export default function PostEdit() {
  const { st, dispatch } = useApp();
  const ref = useModalFocus(!!st.nf);
  return (
    <div
      id="edn"
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label="Poster mon edit"
      hidden={!st.nf}
      onClick={e => e.target === e.currentTarget && dispatch({ type: 'npx' })}
    >
      {st.nf ? <PostBody init={st.nf} /> : null}
    </div>
  );
}
