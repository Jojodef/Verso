/* Fenêtre « Modifier » du Studio d'écoute : l'ambiance de la pièce et les dix disques exposés (1 sur la platine, 3 sur
   l'étagère, 6 dans le bac). Rien n'est gardé avant « Enregistrer ». */
import { useState } from 'react';
import { AL, artistLine } from '../../data/index.js';
import { pick } from '../../lib/find.js';
import { nz } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { keysOf } from '../../store/selectors.js';
import { albumsOf } from '../../store/selection.js';
import { SLOTS, THEMES, albumOf, cleanKey, placeOf, starter, swap } from '../../store/studio.js';
import { FormBox, FormModal } from '../overlays/forms.jsx';
import Icon from '../ui/Icon.jsx';
import Sleeve from './Sleeve.jsx';

/** Albums à proposer avant toute recherche : mes favoris, mes mieux notés, puis les classiques. */
function suggestions(st) {
  const notes = keysOf(st, 'r')
    .filter(k => k[0] === 'a')
    .sort((a, b) => st.r[b] - st.r[a]);
  const fav = keysOf(st, 'f').reverse();
  return [
    ...new Set([
      ...fav.map(cleanKey).filter(Boolean).map(albumOf),
      ...notes.map(cleanKey).filter(Boolean).map(albumOf),
      ...albumsOf('cl'),
    ]),
  ];
}

/** Une ligne : la pochette nue, l'album et son artiste, et à droite ce qu'on peut en faire. */
function Row({ al, place, children }) {
  return (
    <li className="st-pick">
      <Sleeve a={al} />
      <div className="min-w-0">
        {place ? <p className="mut text-xs">{place}</p> : null}
        <p className="text-sm font-semibold break-words">{AL[al].t}</p>
        <p className="mut text-xs break-words">{artistLine(al)}</p>
      </div>
      <div className="flex items-center gap-1.5">{children}</div>
    </li>
  );
}

function Editor() {
  const { st, dispatch } = useApp();
  const [theme, setTheme] = useState(st.studio.theme);
  // null : sélection de départ, pas encore touchée
  const [mine, setMine] = useState(st.studio.slots);
  const [q, setQ] = useState('');
  const slots = mine || starter();
  const count = slots.filter(Boolean).length;
  const taken = new Set(slots.filter(Boolean).map(albumOf));
  const free = slots.indexOf(null);

  const needle = nz(q.trim());
  const found = needle
    ? pick(Object.keys(AL), i => nz(AL[i].t + ' ' + artistLine(i)), needle, 6)
    : suggestions(st)
        .filter(a => !taken.has(a))
        .slice(0, 6);

  const add = al => setMine(slots.map((k, i) => (i === free ? 'a:' + al : k)));
  const remove = i => setMine(slots.map((k, j) => (j === i ? null : k)));

  return (
    <FormBox title="Modifier mon studio" onClose={() => dispatch({ type: 'roomx' })}>
      <h3 className="mt-3 mb-2 text-sm font-semibold" id="st-th">
        Ambiance
      </h3>
      <div className="st-themes" role="group" aria-labelledby="st-th">
        {THEMES.map(([k, nom]) => (
          <button key={k} type="button" className="st-theme" aria-pressed={theme === k} onClick={() => setTheme(k)}>
            <span className="st-sw" data-room={k} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {nom}
          </button>
        ))}
      </div>

      <h3 className="mt-4 text-sm font-semibold">
        Mes disques{' '}
        <span className="mut meta">
          {count}/{SLOTS}
        </span>
      </h3>
      <ul data-room={theme}>
        {slots.map((k, i) =>
          k ? (
            <Row key={k} al={albumOf(k)} place={placeOf(i)}>
              {i ? (
                <button type="button" className="chip" onClick={() => setMine(swap(slots, i))}>
                  Platine
                </button>
              ) : null}
              <button
                type="button"
                className="vb"
                onClick={() => remove(i)}
                aria-label={`Retirer « ${AL[albumOf(k)].t} »`}
              >
                <Icon n="x" size={16} />
              </button>
            </Row>
          ) : (
            <li key={'vide' + i} className="st-pick">
              <span className="st-hole" />
              <p className="mut text-sm">{placeOf(i)} : libre</p>
            </li>
          )
        )}
      </ul>

      <label htmlFor="st-q" className="mt-4 block text-sm font-semibold">
        Ajouter un disque
      </label>
      <input
        id="st-q"
        type="search"
        className="fi mt-1"
        placeholder="Album ou artiste"
        autoComplete="off"
        value={q}
        onChange={e => setQ(e.target.value)}
      />
      {free < 0 ? (
        <p className="mut mt-1.5 text-xs">Les dix places sont prises : retire un disque pour en ajouter un.</p>
      ) : null}
      <ul data-room={theme} aria-label={needle ? 'Résultats' : 'Suggestions'}>
        {found.map(al => (
          <Row key={al} al={al}>
            {taken.has(al) ? (
              <span className="mut text-xs">Déjà là</span>
            ) : (
              <button
                type="button"
                className="chip"
                disabled={free < 0}
                onClick={() => add(al)}
                aria-label={`Ajouter « ${AL[al].t} »`}
              >
                Ajouter
              </button>
            )}
          </Row>
        ))}
      </ul>
      {needle && !found.length ? <p className="mut mt-2 text-sm">Aucun disque à ce nom.</p> : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn"
          onClick={() => dispatch({ type: 'roomSave', studio: { theme, slots: mine } })}
        >
          Enregistrer
        </button>
        <button type="button" className="btn o" onClick={() => dispatch({ type: 'roomx' })}>
          Annuler
        </button>
      </div>
      {mine ? (
        <button type="button" className="lnk mt-3 text-sm" onClick={() => setMine(null)}>
          Revenir à la sélection de départ (les classiques)
        </button>
      ) : null}
    </FormBox>
  );
}

export default function StudioEditor() {
  const { st } = useApp();
  return (
    <FormModal id="stm" open={st.studioEdit} label="Modifier mon studio">
      <Editor />
    </FormModal>
  );
}
