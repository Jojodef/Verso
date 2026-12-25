/* « Noter / Donner mon avis » : note (demi-points), date d'écoute, avis écrit et coup de cœur d'un son, tout facultatif.
   Ouverte par la pastille de note d'une ligne de tracklist (action `rvo`) ; se ferme avec la croix, Échap ou un clic à côté. */
import { useState } from 'react';
import { AL, S, artistLine } from '../../data/index.js';
import { cap, fmt } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import Icon from '../ui/Icon.jsx';
import { Cover } from '../ui/Media.jsx';
import { Vin } from '../ui/Vinyl.jsx';
import { Err, Field, FormBox, FormModal } from './forms.jsx';

const MAX_REVIEW = 600;
/** date du jour au format AAAA-MM-JJ, dans le fuseau de l'utilisateur */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function Body({ s }) {
  const { st, dispatch } = useApp();
  const k = 's:' + s,
    song = S[s],
    al = AL[song.al],
    saved = st.sr[k];
  const had = !!(st.r[k] || saved?.text || saved?.date);
  const [f, setF] = useState({
    v: st.r[k] || 0,
    date: saved?.date || '',
    text: saved?.text || '',
    fav: !!st.f[k],
  });
  const [err, setErr] = useState('');
  const set = patch => {
    setF(x => ({ ...x, ...patch }));
    setErr('');
  };
  const close = () => dispatch({ type: 'rvx' });
  const step = d => set({ v: Math.max(0, Math.min(5, f.v + d)) });

  const save = e => {
    e.preventDefault();
    if (f.date && !(/^\d{4}-\d{2}-\d{2}$/.test(f.date) && f.date >= '2000-01-01' && f.date <= today()))
      return setErr('Date d’écoute invalide : elle ne peut pas être dans le futur.');
    const changed =
      f.v !== (st.r[k] || 0) ||
      f.date !== (saved?.date || '') ||
      f.text.trim() !== (saved?.text || '') ||
      f.fav !== !!st.f[k];
    if (!changed) return close();
    dispatch({ type: 'rsave', s, v: f.v, date: f.date, text: f.text, fav: f.fav });
  };

  return (
    <FormBox title="Noter · Donner mon avis" onClose={close}>
      <div className="mt-3 flex items-center gap-3">
        <div className="rm-cv">
          <Cover a={song.al} alt={false} />
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{song.t}</p>
          <p className="mut truncate text-sm">{artistLine(s)}</p>
        </div>
      </div>
      <p className="mut mt-2 text-xs">Tout est facultatif : renseigne seulement ce que tu veux.</p>

      <form onSubmit={save} noValidate>
        <div className="mt-4">
          <p className="text-sm font-semibold" id="rm-note">
            Ta note
          </p>
          <div className="rm-note mt-1" role="group" aria-labelledby="rm-note">
            <Vin v={f.v} z="2.3rem" onPick={val => set({ v: val === f.v ? 0 : val })} />
            <span className="rm-step">
              <button
                type="button"
                className="vb"
                onClick={() => step(-0.5)}
                disabled={!f.v}
                aria-label="Retirer un demi-point"
              >
                −
              </button>
              <button
                type="button"
                className="vb"
                onClick={() => step(0.5)}
                disabled={f.v >= 5}
                aria-label="Ajouter un demi-point"
              >
                +
              </button>
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm" aria-live="polite">
            <span className="font-semibold" style={{ color: f.v ? 'var(--ot)' : 'var(--mut)' }}>
              {f.v ? cap(f.v) : 'Pas encore noté'}
            </span>
            {f.v ? (
              <button type="button" className="lnk text-xs" onClick={() => set({ v: 0 })}>
                Retirer la note
              </button>
            ) : (
              <span className="mut text-xs">Touche la moitié gauche d’un vinyle pour un demi-point.</span>
            )}
          </p>
        </div>

        <Field id="rm-date" label="Date d’écoute">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="rm-date"
              className="fi"
              type="date"
              min="2000-01-01"
              max={today()}
              value={f.date}
              onChange={e => set({ date: e.target.value })}
              style={{ width: 'auto' }}
            />
            <button type="button" className="lnk text-xs" onClick={() => set({ date: today() })}>
              Aujourd’hui
            </button>
            {f.date ? (
              <button type="button" className="lnk text-xs" onClick={() => set({ date: '' })}>
                Effacer
              </button>
            ) : null}
          </div>
        </Field>

        <Field id="rm-text" label="Ton avis" count={f.text.length} max={MAX_REVIEW}>
          <textarea
            id="rm-text"
            className="fi"
            rows={4}
            maxLength={MAX_REVIEW}
            placeholder="Ton ressenti, une prod marquante, un couplet… (facultatif)"
            value={f.text}
            onChange={e => set({ text: e.target.value })}
          />
        </Field>

        <button
          type="button"
          className={'rm-fav' + (f.fav ? ' on' : '')}
          aria-pressed={f.fav}
          onClick={() => set({ fav: !f.fav })}
        >
          <Icon n="h" fill={f.fav} />
          Coup de cœur
        </button>

        <Err>{err}</Err>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn grow justify-center" type="submit">
            Enregistrer
          </button>
          <button className="ab" type="button" onClick={close}>
            Annuler
          </button>
          {had ? (
            <button
              className="lnk ml-auto text-sm"
              type="button"
              onClick={() => dispatch({ type: 'rdel', s })}
              title="Supprimer ma note, mon avis et ma date d’écoute"
            >
              Supprimer
            </button>
          ) : null}
        </div>
      </form>
    </FormBox>
  );
}

export default function RateModal() {
  const { st, dispatch } = useApp();
  return (
    <FormModal id="rmm" open={!!st.rm} label="Noter et donner mon avis" onBackdrop={() => dispatch({ type: 'rvx' })}>
      {st.rm ? <Body key={st.rm.s} s={st.rm.s} /> : null}
    </FormModal>
  );
}
