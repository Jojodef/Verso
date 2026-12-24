/* Fenêtre « Poster mon edit » : lien TikTok / Instagram (Reels) / YouTube (Shorts) rattaché à un album et à un son. */
import { useEffect, useRef, useState } from 'react';
import { AL, S, XP } from '../../data/index.js';
import { editLink } from '../../lib/edit-link.js';
import { oembed } from '../../lib/tiktok.js';
import { useApp } from '../../store/AppContext.jsx';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

const BAD_LINK = 'Lien non reconnu : colle un lien TikTok, Instagram (Reels) ou YouTube (Shorts).';

function PostBody({ init }) {
  const { dispatch } = useApp();
  const [f, setF] = useState(() => ({ p: 'TikTok', al: init.al, s: init.s || AL[init.al].tr[0], u: '', h: '' }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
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
    let { vid } = link;
    if (link.p === 'TikTok') {
      setBusy(true);
      const o = await oembed(link.url);
      if (!ouvert.current) return;
      setBusy(false);
      // TikTok ne répond pas : on publie quand même. Les photos ne sont pas toujours connues de l'oEmbed.
      if (o?.missing && !link.url.includes('/photo/'))
        return setErr('TikTok ne trouve pas cette vidéo : est-elle publique et toujours en ligne ?');
      vid = vid || o?.vid || null;
    }
    dispatch({ type: 'postEdit', f: { al: f.al, s: f.s }, url: link.url, vid, h: f.h.trim() });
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
                {AL[i].ar} · {AL[i].t}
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
        maxLength={48}
        placeholder="Ex : Le drop de Tchoin"
        value={f.h}
        onChange={e => set({ h: e.target.value })}
      />
      <p className="xpl mt-3">
        Tu gagnes <b>+{XP.ed} XP</b> (une fois par son) et le badge <b>Monteur</b>. Avec un lien TikTok, ta vraie vidéo
        s’affiche et se lit ici.
      </p>
      <button className="btn mt-3 w-full justify-center" onClick={submit} disabled={busy} aria-busy={busy}>
        {busy ? 'Vérification sur TikTok…' : 'Publier l’edit'}
      </button>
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
