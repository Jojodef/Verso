/* Mes notes et mes avis. Dans le profil, `NotesApercu` n'en montre que les derniers et mène à « Voir tout (X) » ;
   `NotesList`, sur cette page (views/Notes.jsx), les donne tous avec les filtres (Tout / Albums / Sons, note, artiste), le
   tri et trois vues : liste, grille et groupes par album ou par artiste. La logique est dans store/notes.js ; les réglages
   restent dans le reducer (st.nt), pour retrouver sa page en revenant d'une fiche. */
import { useMemo, useRef } from 'react';
import { AL, S, artistLine, artistNamesOf, typeOf } from '../data/index.js';
import { fmt } from '../lib/format.js';
import {
  APERCU,
  NOTRI,
  PALIERS,
  TRIS,
  VUES,
  dateAvis,
  dateNote,
  grouper,
  moyenne,
  paginer,
  trier,
} from '../store/notes.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { keysOf, nm } from '../store/selectors.js';
import { NoteRow } from './cards/SongRow.jsx';
import Icon from './ui/Icon.jsx';
import { Cover, Empty } from './ui/Media.jsx';
import MaDate, { Jour } from './ui/NoteDate.jsx';
import { Vin } from './ui/Vinyl.jsx';

/** Ligne d'un avis : la note, le texte, sa date (et celle de l'écoute), puis la suite. */
function Avis({ k, dans, de }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const x = st.sr[k],
    v = st.r[k];
  return (
    <NoteRow k={k} dans={dans} de={de}>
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

/** La ligne d'un titre dans la liste : ma note, ou mon avis. `ou` : { dans, de }, quand elle est dans une section. */
const ligne = (avis, k, ou) => (avis ? <Avis key={k} k={k} {...ou} /> : <NoteRow key={k} k={k} {...ou} />);

/** Case de la grille : la pochette nue, le titre (deux lignes au plus) et ma note dessous. `genre` : dire si c'est un son. */
function Case({ k, genre }) {
  const { st } = useApp();
  const nav = useNav();
  const son = k[0] === 's',
    id = k.slice(2),
    al = son ? S[id].al : id,
    v = st.r[k];
  return (
    <li>
      <button type="button" className="nt-c" onClick={() => nav(son ? { v: 'tr', s: id } : { v: 'al', al: id })}>
        <Cover a={al} alt={false} />
        <span className="nt-ct" title={nm(k)}>
          {nm(k).replaceAll('&', '&\u200B')}
        </span>
        <span className="sr-only">, {artistLine(id)}. </span>
        {v ? <Vin v={v} z=".75rem" /> : <span className="mut text-xs">Sans note</span>}
        {genre ? <span className={son ? 'kmark son' : 'kmark'}>{son ? 'Son' : typeOf(al)}</span> : null}
      </button>
    </li>
  );
}

/** Une section repliable : un album ou un artiste, et ses titres. */
function Groupe({ g, par, avis, ouvert, onPick }) {
  const { st } = useApp();
  const n = g.keys.length,
    m = moyenne(st, g.keys),
    album = par === 'album',
    nom = album ? AL[g.cle].t : g.cle;
  const li = useRef(null),
    tete = useRef(null);
  // replié de loin dans la section : la page remonte pour que son en-tête reste sous les yeux, au même endroit
  const replier = () => {
    onPick();
    requestAnimationFrame(() => {
      const bas = document.querySelector('.hd').getBoundingClientRect().bottom,
        haut = li.current.getBoundingClientRect().top;
      if (haut < bas) window.scrollBy({ top: haut - bas, behavior: 'instant' });
    });
  };
  return (
    <li ref={li} className="nt-g">
      <button ref={tete} type="button" className="nt-gh" aria-expanded={ouvert} onClick={ouvert ? replier : onPick}>
        <span className="nt-gc" aria-hidden="true">
          {g.al ? <Cover a={g.al} alt={false} /> : null}
        </span>
        <span className="min-w-0">
          <span className="nt-gt">{nom.replaceAll('&', '&\u200B')}</span>
          {album ? <span className="nt-gs">{artistLine(g.cle)}</span> : null}
          <span className="nt-gs">
            <span className="meta">{n}</span> {avis ? 'avis' : 'notes'}
            {m ? (
              <>
                {' · moyenne '}
                <span className="meta">{fmt(m)}</span>
              </>
            ) : null}
          </span>
        </span>
        <Icon n="d" size={16} />
      </button>
      {ouvert ? (
        <>
          <ul className="nt-gl">
            {g.keys.map(k => ligne(avis, k, album ? { dans: g.cle, de: artistLine(g.cle) } : { de: g.cle }))}
          </ul>
          <button
            type="button"
            className="nt-plier"
            onClick={() => {
              replier();
              tete.current.focus({ preventScroll: true }); // ce bouton disparaît avec la liste
            }}
          >
            <span className="min-w-0 truncate">Replier {nom}</span>
            <Icon n="u" size={14} />
          </button>
        </>
      ) : null}
    </li>
  );
}

/** Les titres que j'ai notés ('r') ou sur lesquels j'ai écrit un avis ('v'). */
function useCles(vue) {
  const { st } = useApp();
  return useMemo(
    () => (vue === 'v' ? Object.keys(st.sr).filter(k => st.sr[k].text) : keysOf(st, 'r')),
    [vue, st.r, st.sr] // eslint-disable-line react-hooks/exhaustive-deps
  );
}

/** Rien à montrer : pas encore lu (compte en cours de lecture), ou rien d'écrit. */
function Rien({ avis }) {
  const { st } = useApp();
  if (st.cpt === 'lecture')
    return (
      <p className="mut text-sm" role="status">
        Lecture de ton compte…
      </p>
    );
  return avis ? (
    <Empty title="Aucun avis pour l’instant">
      Écris-en un depuis la page d’un album, ou en notant un son : les autres membres pourront y réagir.
    </Empty>
  ) : (
    <Empty title="Aucune note pour l’instant">Note un album ou un son : il apparaît ici.</Empty>
  );
}

/** Profil → Notes & avis : les derniers seulement, et « Voir tout (X) ». */
export function NotesApercu({ vue }) {
  const { st } = useApp();
  const nav = useNav();
  const keys = useCles(vue);
  const avis = vue === 'v';
  if (!keys.length) return <Rien avis={avis} />;
  return (
    <section className={avis ? 'max-w-3xl' : undefined}>
      <div className="nt-tete">
        <h2 className="sec-h">{avis ? 'Derniers avis' : 'Dernières notes'}</h2>
        <button type="button" className="btn s" onClick={() => nav({ v: 'notes', vn: vue })}>
          Voir tout ({keys.length})
        </button>
      </div>
      <ul className={avis ? 'slist un nt-l' : 'slist nt-l'}>
        {trier(st, keys, NOTRI, avis ? dateAvis : dateNote)
          .slice(0, APERCU)
          .map(k => ligne(avis, k))}
      </ul>
    </section>
  );
}

/** « Voir tout » : `vue` = 'r' mes notes, 'v' mes avis écrits. */
export default function NotesList({ vue }) {
  const { st, dispatch } = useApp();
  const avis = vue === 'v',
    nom = avis ? 'avis' : 'notes';
  const keys = useCles(vue);
  const artistes = useMemo(
    () => [...new Set(keys.flatMap(k => artistNamesOf(k.slice(2))))].sort((a, b) => a.localeCompare(b, 'fr')),
    [keys]
  );
  if (!keys.length) return <Rien avis={avis} />;

  const nt = st.nt,
    { mode, par } = nt;
  const liste = trier(st, st.pk === 'all' ? keys : keys.filter(k => k[0] === st.pk), nt, avis ? dateAvis : dateNote),
    groupes = mode === 'groupes' ? grouper(liste, par) : null,
    items = groupes || liste,
    P = paginer(items, nt.vue === vue ? nt.page : 1, VUES.find(x => x[0] === mode)[3]),
    filtre = st.pk !== 'all' || !!nt.note || !!nt.art;
  const poser = patch => dispatch({ type: 'set', patch: { nt: { ...nt, ...patch, vue } } });
  // tout changement de filtre, de tri ou de vue revient à la première page
  const regler = (patch, plus) => dispatch({ type: 'set', patch: { nt: { ...nt, ...patch, page: 1, vue }, ...plus } });
  const tourner = page => {
    poser({ page });
    window.scrollTo(0, 0); // la page suivante se lit depuis son début
  };
  const albums = keys.filter(k => k[0] === 'a').length;

  // les sections repliables de la page affichée : un groupe d'un seul titre reste une simple ligne
  const cle = g => par + '|' + g.cle,
    pliables = groupes ? P.lignes.filter(g => g.keys.length > 1).map(cle) : [],
    ouverts = new Set(nt.ouverts),
    deplies = pliables.filter(c => ouverts.has(c)).length,
    tout = pliables.length > 0 && deplies === pliables.length;
  const basculer = (cles, ouvrir) => {
    for (const c of cles) ouvrir ? ouverts.add(c) : ouverts.delete(c);
    poser({ ouverts: [...ouverts] });
  };

  return (
    <>
      <div className="nt-outils">
        <div className="pf-fs" role="group" aria-label="Albums ou sons">
          {[
            ['all', 'Tout', keys.length],
            ['a', 'Albums', albums],
            ['s', 'Sons', keys.length - albums],
          ].map(([f, t, n]) => (
            <button
              key={f}
              type="button"
              className={'pf-f' + (st.pk === f ? ' on' : '')}
              onClick={() => regler(null, { pk: f })}
              aria-pressed={st.pk === f}
            >
              {t} <span className="meta opacity-70">{n}</span>
            </button>
          ))}
        </div>
        <div className="nt-vues" role="group" aria-label="Affichage">
          {VUES.map(([m, t, icone]) => (
            <button
              key={m}
              type="button"
              aria-label={t}
              title={t}
              aria-pressed={mode === m}
              onClick={() => mode !== m && regler({ mode: m })}
            >
              <Icon n={icone} size={18} />
            </button>
          ))}
        </div>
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

      {groupes && liste.length ? (
        <div className="nt-par">
          <div className="pf-sub" role="group" aria-label="Regrouper">
            {[
              ['album', 'Par album'],
              ['artiste', 'Par artiste'],
            ].map(([k, t]) => (
              <button key={k} type="button" aria-pressed={par === k} onClick={() => par !== k && regler({ par: k })}>
                {t}
              </button>
            ))}
          </div>
          {pliables.length ? (
            <span className="flex flex-wrap gap-x-3">
              {tout ? null : (
                <button type="button" className="so-act" onClick={() => basculer(pliables, true)}>
                  Tout déplier
                </button>
              )}
              {tout || deplies > 1 ? (
                <button type="button" className="so-act" onClick={() => basculer(pliables, false)}>
                  Tout replier
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
      ) : null}

      <p className="sr-only" role="status">
        {liste.length} résultat{liste.length > 1 ? 's' : ''}
      </p>
      {!liste.length ? (
        <Empty
          title="Rien avec ces filtres"
          action={
            filtre ? (
              <button type="button" className="btn s" onClick={() => regler({ note: '', art: '' }, { pk: 'all' })}>
                Effacer les filtres
              </button>
            ) : null
          }
        >
          Change de note ou d’artiste pour retrouver tes {nom}.
        </Empty>
      ) : groupes ? (
        <ul className="nt-gs-l">
          {P.lignes.map(g =>
            g.keys.length > 1 ? (
              <Groupe
                key={cle(g)}
                g={g}
                par={par}
                avis={avis}
                ouvert={ouverts.has(cle(g))}
                onPick={() => basculer([cle(g)], !ouverts.has(cle(g)))}
              />
            ) : (
              ligne(avis, g.keys[0])
            )
          )}
        </ul>
      ) : mode === 'grille' ? (
        <ul className="nt-gr">
          {P.lignes.map(k => (
            <Case key={k} k={k} genre={st.pk === 'all'} />
          ))}
        </ul>
      ) : (
        <ul className={avis ? 'slist un nt-l' : 'slist nt-l'}>{P.lignes.map(k => ligne(avis, k))}</ul>
      )}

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
              {P.debut + 1}–{P.fin} sur {items.length}
              {groupes ? (par === 'album' ? ' albums' : ' artistes') : ''}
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
