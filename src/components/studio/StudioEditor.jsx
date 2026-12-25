/* « Modifier mon studio », en direct : chaque réglage change le brouillon (`st.studioEdit`), que la pièce montre aussitôt.
   Sur téléphone, la pièce est épinglée en haut et ce panneau est dessous ; sur grand écran, il est à côté d'elle. On
   choisit une place ici ou en la touchant dans la pièce. Rien n'est gardé avant « Enregistrer ». */
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { AL, artistLine } from '../../data/index.js';
import { pick } from '../../lib/find.js';
import { nz } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { keysOf, nm } from '../../store/selectors.js';
import { albumsOf } from '../../store/selection.js';
import { SLOTS, THEMES, albumOf, cleanKey, place, placeOf, starter, swap } from '../../store/studio.js';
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

export default function StudioEditor() {
  const { st, dispatch } = useApp();
  const { theme, slots: mine, at } = st.studioEdit;
  const [q, setQ] = useState(''),
    [choice, setChoice] = useState(null); // la case, seulement si on y a touché
  const online = !!st.user && !!st.so.rel && st.so.share !== null,
    share = choice ?? st.so.share;
  // la pièce se rapetisse pendant la saisie (clavier ouvert). Elle ne regrandit qu'un peu après : sinon le bouton qu'on
  // touche en quittant le champ se déplacerait sous le doigt, et le clic serait perdu
  const [typing, setTyping] = useState(false),
    leaving = useRef(0);
  const field = {
    onFocus: () => {
      clearTimeout(leaving.current);
      setTyping(true);
    },
    onBlur: () => (leaving.current = setTimeout(() => setTyping(false), 350)),
  };
  useEffect(() => () => clearTimeout(leaving.current), []);
  const slots = mine || starter(), // null : sélection de départ, pas encore touchée
    count = slots.filter(Boolean).length,
    taken = new Set(slots.filter(Boolean).map(albumOf)),
    full = count === SLOTS,
    set = patch => dispatch({ type: 'roomd', patch });

  const needle = useDeferredValue(nz(q.trim()));
  const found = needle
    ? pick(Object.keys(AL), i => nz(AL[i].t + ' ' + artistLine(i)), needle, 12)
    : suggestions(st)
        .filter(a => !taken.has(a))
        .slice(0, 12);

  // le focus entre dans le panneau, puis revient au bouton « Modifier »
  const title = useRef(null);
  useEffect(() => {
    const section = title.current.closest('.st');
    title.current.focus({ preventScroll: true });
    return () => setTimeout(() => section?.querySelector('[data-edit]')?.focus({ preventScroll: true }));
  }, []);

  const here = at === null ? null : slots[at];
  return (
    <section className={typing ? 'se typing' : 'se'} aria-label="Modifier mon studio">
      <header className="se-h">
        <h2 ref={title} tabIndex={-1} className="font-display text-lg font-bold outline-none">
          Mon studio
        </h2>
        <button type="button" className="chip" onClick={() => dispatch({ type: 'roomx' })}>
          Annuler
        </button>
        <button
          type="button"
          className="btn"
          onClick={() =>
            dispatch({
              type: 'roomSave',
              studio: { theme, slots: online && share ? slots : mine },
              share: online ? share : undefined,
            })
          }
        >
          Enregistrer
        </button>
      </header>

      <div className="se-b">
        <div className="se-themes" role="group" aria-label="Ambiance">
          {THEMES.map(([k, nom]) => (
            <button key={k} type="button" aria-pressed={theme === k} onClick={() => set({ theme: k })}>
              <span className="st-sw" data-room={k} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {nom}
            </button>
          ))}
        </div>

        {online ? (
          <label className="se-share">
            <input type="checkbox" checked={share} onChange={e => setChoice(e.target.checked)} />
            <span>
              Mes amis peuvent visiter mon studio
              <span className="mut block text-xs">
                Ils voient l’ambiance et les disques, jamais tes favoris ni ta liste.
              </span>
            </span>
          </label>
        ) : null}

        <h3 className="se-t">
          Places{' '}
          <span className="mut meta">
            {count}/{SLOTS}
          </span>
        </h3>
        <div className="se-places" data-room={theme} role="group" aria-label="Places de la pièce">
          {slots.map((k, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={at === i}
              aria-label={`${placeOf(i)}${i ? ', place ' + (((i - 1) % 3) + 1) : ''} : ${k ? nm(k) : 'libre'}`}
              onClick={() => set({ at: at === i ? null : i })}
            >
              {k ? <Sleeve a={albumOf(k)} /> : <span className="st-hole">+</span>}
            </button>
          ))}
        </div>
        <div className="se-here" aria-live="polite">
          {at === null ? (
            <p className="mut text-xs">
              Touche une place, ici ou dans la pièce, pour la changer
              {full ? '' : ' ; sinon la première libre se remplit'}.
            </p>
          ) : (
            <>
              <p className="min-w-0 text-sm">
                <span className="mut text-xs">{placeOf(at)}</span>
                <b className="block truncate">{here ? nm(here) : 'Libre : choisis un disque'}</b>
              </p>
              {here && at ? (
                <button type="button" className="chip" onClick={() => set({ slots: swap(slots, at), at: 0 })}>
                  Platine
                </button>
              ) : null}
              {here ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => set({ slots: slots.map((k, j) => (j === at ? null : k)) })}
                >
                  Retirer
                </button>
              ) : null}
            </>
          )}
        </div>

        <label htmlFor="st-q" className="se-t">
          {here ? 'Remplacer par' : 'Ajouter un disque'}
        </label>
        <input
          id="st-q"
          type="search"
          className="fi mt-1"
          placeholder="Album ou artiste"
          autoComplete="off"
          enterKeyHint="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Escape' || !q) return;
            e.stopPropagation(); // Échap vide la recherche, sans fermer le réglage
            setQ('');
          }}
          {...field}
        />
        {full && at === null ? (
          <p className="mut mt-1.5 text-xs">Les dix places sont prises : touche d’abord celle à remplacer.</p>
        ) : null}
        <ul className="se-list" data-room={theme} aria-label={needle ? 'Résultats' : 'Suggestions'}>
          {found.map(al => {
            const there = taken.has(al);
            return (
              <li key={al}>
                <button
                  type="button"
                  disabled={there || (full && at === null)}
                  onClick={() => {
                    const next = place(slots, al, at);
                    if (next) set(next);
                  }}
                >
                  <Sleeve a={al} />
                  <span className="min-w-0">
                    <b className="block text-sm break-words">{AL[al].t}</b>
                    <span className="mut block text-xs break-words">{artistLine(al)}</span>
                  </span>
                  <span className="se-add" aria-hidden="true">
                    {there ? 'Déjà là' : <Icon n="pl" size={17} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {needle && !found.length ? <p className="mut mt-2 text-sm">Aucun disque à ce nom.</p> : null}
        {mine ? (
          <button type="button" className="lnk mt-3 text-sm" onClick={() => set({ slots: null, at: null })}>
            Revenir à la sélection de départ (les classiques)
          </button>
        ) : null}
      </div>
    </section>
  );
}
