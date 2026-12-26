/* « Profil → Notes & avis » : filtres (Tout / Albums / Sons, note, artiste), tri et pages de 20. La logique est dans
   store/notes.js ; les réglages restent dans le reducer (st.nt), pour retrouver sa page en revenant d'une fiche. */
import { useMemo, useRef } from 'react';
import { artistNamesOf } from '../data/index.js';
import { fmt } from '../lib/format.js';
import { PALIERS, TRIS, dateAvis, dateNote, paginer, trier } from '../store/notes.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { keysOf } from '../store/selectors.js';
import { NoteRow } from './cards/SongRow.jsx';
import Icon from './ui/Icon.jsx';
import { Empty } from './ui/Media.jsx';
import MaDate, { Jour } from './ui/NoteDate.jsx';
import { Vin } from './ui/Vinyl.jsx';

/** Ligne d'un avis : la note, le texte, sa date (et celle de l'écoute), puis la suite. */
function Avis({ k }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const x = st.sr[k],
    v = st.r[k];
  return (
    <NoteRow k={k}>
      {v ? (
        <span className="mt-1 flex items-center gap-1.5">
          <Vin v={v} z=".9rem" />
          <span className="meta text-xs">{fmt(v)}</span>
        </span>
      ) : null}
      <p className="so-txt mt-1.5 text-sm">{x.text}</p>
      <p className="so-acts">
        {x.at ? <Jour mot="Avis" iso={x.at} /> : <MaDate k={k} />}
        <Jour mot="Écouté" iso={x.date} />
        <button
          type="button"
          className="so-act"
          onClick={() =>
            k[0] === 's' ? dispatch({ type: 'rvo', s: k.slice(2) }) : nav({ v: 'al', al: k.slice(2), tb: 'a' })
          }
        >
          {k[0] === 's' ? 'Modifier' : 'Voir les réactions'}
        </button>
      </p>
    </NoteRow>
  );
}

/** `vue` : 'r' mes notes, 'v' mes avis écrits. */
export default function NotesList({ vue }) {
  const { st, dispatch } = useApp();
  const haut = useRef(null);
  const avis = vue === 'v',
    nom = avis ? 'avis' : 'notes';
  const keys = useMemo(
    () => (avis ? Object.keys(st.sr).filter(k => st.sr[k].text) : keysOf(st, 'r')),
    [avis, st.r, st.sr] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const artistes = useMemo(
    () => [...new Set(keys.flatMap(k => artistNamesOf(k.slice(2))))].sort((a, b) => a.localeCompare(b, 'fr')),
    [keys]
  );
  if (!keys.length)
    return avis ? (
      <Empty title="Aucun avis pour l’instant">
        Écris-en un depuis la page d’un album, ou en notant un son : les autres membres pourront y réagir.
      </Empty>
    ) : (
      <Empty title="Aucune note pour l’instant">Note un album ou un son : il apparaît ici.</Empty>
    );

  const nt = st.nt;
  const liste = trier(st, st.pk === 'all' ? keys : keys.filter(k => k[0] === st.pk), nt, avis ? dateAvis : dateNote),
    P = paginer(liste, nt.vue === vue ? nt.page : 1),
    filtre = st.pk !== 'all' || !!nt.note || !!nt.art;
  // tout changement de filtre ou de tri revient à la première page
  const regler = (patch, plus) => dispatch({ type: 'set', patch: { nt: { ...nt, ...patch, page: 1, vue }, ...plus } });
  const tourner = page => {
    dispatch({ type: 'set', patch: { nt: { ...nt, page, vue } } });
    if (window.scrollY) haut.current.scrollIntoView(); // la page suivante se lit depuis son début
  };
  const albums = keys.filter(k => k[0] === 'a').length;

  return (
    <>
      <div className="pf-fs" role="group" aria-label="Albums ou sons">
        {[
          ['all', 'Tout', keys.length],
          ['a', 'Albums', albums],
          ['s', 'Sons', keys.length - albums],
        ].map(([f, t, n]) => (
          <button
            key={f}
            className={'pf-f' + (st.pk === f ? ' on' : '')}
            onClick={() => regler(null, { pk: f })}
            aria-pressed={st.pk === f}
          >
            {t} <span className="meta opacity-70">{n}</span>
          </button>
        ))}
      </div>

      <div className="pf-barre">
        {[
          ['tri', 'Trier', TRIS],
          ['note', 'Filtrer par note', PALIERS],
        ].map(([champ, label, choix]) => (
          <span key={champ} className={'fsel' + (champ === 'note' && nt.note ? ' on' : '')}>
            <select value={nt[champ]} aria-label={label} onChange={e => regler({ [champ]: e.target.value })}>
              {choix.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
            <Icon n="d" size={14} />
          </span>
        ))}
        <input
          type="search"
          className="fi pf-art"
          aria-label="Filtrer par artiste"
          placeholder="Chercher un artiste"
          list="pf-artistes"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={60}
          value={nt.art}
          onChange={e => regler({ art: e.target.value })}
        />
        <datalist id="pf-artistes">
          {artistes.map(a => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </div>

      <div ref={haut} className="pf-liste">
        <p className="sr-only" role="status">
          {liste.length} résultat{liste.length > 1 ? 's' : ''}
        </p>
        {liste.length ? (
          <ul className={avis ? 'slist un max-w-3xl' : 'slist'}>
            {P.lignes.map(k => (avis ? <Avis key={k} k={k} /> : <NoteRow key={k} k={k} />))}
          </ul>
        ) : (
          <Empty
            title="Rien avec ces filtres"
            action={
              filtre ? (
                <button className="btn s" onClick={() => regler({ note: '', art: '' }, { pk: 'all' })}>
                  Effacer les filtres
                </button>
              ) : null
            }
          >
            Change de note ou d’artiste pour retrouver tes {nom}.
          </Empty>
        )}
      </div>

      {P.pages > 1 ? (
        <nav className="pf-pages" aria-label={'Pages de tes ' + nom}>
          <button type="button" className="btn o s" disabled={P.page === 1} onClick={() => tourner(P.page - 1)}>
            Précédent
          </button>
          <p>
            <span className="num">
              {P.page} / {P.pages}
            </span>
            <span className="mut">
              {P.debut + 1}–{P.fin} sur {liste.length}
            </span>
          </p>
          <button type="button" className="btn o s" disabled={P.page === P.pages} onClick={() => tourner(P.page + 1)}>
            Suivant
          </button>
        </nav>
      ) : null}
    </>
  );
}
