/* Fenêtre « Poster mon edit » : lien TikTok / Instagram (Reels) / YouTube (Shorts) rattaché à un album et à un son. */
import { useState } from 'react';
import { AL, S, XP } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

const BAD_LINK = 'Ce lien ne marche pas : il doit commencer par https://';

/** Plateforme d'après le lien, ou null si non reconnue. */
const platform = u => {
  const h = u.hostname.replace(/^www\./, '');
  return /(^|\.)tiktok\.com$/.test(h)
    ? 'TikTok'
    : /(^|\.)instagram\.com$/.test(h)
      ? 'Reels'
      : /(^|\.)(youtube\.com|youtu\.be)$/.test(h)
        ? 'Shorts'
        : null;
};

function PostBody({ init }) {
  const { dispatch } = useApp();
  const [f, setF] = useState(() => ({ p: 'TikTok', al: init.al, s: init.s || AL[init.al].tr[0], u: '', h: '' }));
  const [err, setErr] = useState('');
  const set = patch => setF(x => ({ ...x, ...patch }));

  const submit = () => {
    let u;
    try {
      u = new URL(f.u.trim());
    } catch {
      return setErr(BAD_LINK);
    }
    if (!/^https?:$/.test(u.protocol)) return setErr(BAD_LINK);
    const p = platform(u);
    if (!p) return setErr('Lien non reconnu : colle un lien TikTok, Instagram (Reels) ou YouTube (Shorts).');
    dispatch({
      type: 'postEdit',
      f: { al: f.al, s: f.s },
      p,
      h: f.h.trim(),
      d: '0:' + String(14 + Math.floor(Math.random() * 20)).padStart(2, '0'),
    });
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
        onChange={e => set({ u: e.target.value })}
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
        Tu gagnes <b>+{XP.ed} XP</b> (une fois par son) et le badge <b>Monteur</b>. Pour l’instant, le lien n’est pas
        vérifié en ligne.
      </p>
      <button className="btn mt-3 w-full justify-center" onClick={submit}>
        Publier l’edit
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
