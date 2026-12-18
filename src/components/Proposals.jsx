/* Propositions de l'utilisateur gardées sur l'appareil : annotations de lignes et punchlines proposées. */
import { useState } from 'react';
import { O, P, hc } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { PER_SONG, kindLabel } from '../store/proposals.js';
import Icon from './ui/Icon.jsx';
import { Empty } from './ui/Media.jsx';

const day = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Bouton « Supprimer » en deux temps : un premier clic demande confirmation. */
function Del({ kind, id }) {
  const { dispatch } = useApp();
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="flex items-center gap-2 text-sm">
      <button className="lnk" style={{ color: 'var(--err)' }} onClick={() => dispatch({ type: 'propDel', kind, id })}>
        Oui, supprimer
      </button>
      <button className="lnk mut" onClick={() => setSure(false)}>
        Annuler
      </button>
    </span>
  ) : (
    <button className="lnk mut text-sm" onClick={() => setSure(true)}>
      Supprimer
    </button>
  );
}

/** Une annotation proposée. `line` : affiche aussi la ligne annotée (page du profil). */
export function AnnItem({ a, line }) {
  const nav = useNav();
  return (
    <li className="pn rc">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="bdg">{kindLabel(a.kind)}</span>
        <span className="mut text-xs">{day(a.d)} · sur cet appareil</span>
      </p>
      {line ? (
        <blockquote
          className={`lyr ${hc(a.k)} mt-2 pl-3 text-base`}
          style={{ lineHeight: 1.6, borderLeft: '4px solid var(--u)' }}
        >
          {P[a.k]}
        </blockquote>
      ) : null}
      {a.q ? (
        <p className="lyr mt-2 pl-3 text-sm italic" style={{ borderLeft: '2px solid var(--line)' }}>
          Passage : « {a.q} »
        </p>
      ) : null}
      <p className="mt-2 leading-relaxed whitespace-pre-line">{a.text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {line ? (
          <button className="lnk text-sm" onClick={() => nav({ v: 'tr', s: O[a.k], k: a.k })}>
            Voir la ligne
          </button>
        ) : null}
        <Del kind="ann" id={a.id} />
      </div>
    </li>
  );
}

/** Une punchline proposée. */
export function PlItem({ p, link }) {
  const nav = useNav();
  return (
    <li className="pn rc">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="bdg">{p.tag}</span>
        <span className="mut text-xs">{day(p.d)} · sur cet appareil</span>
      </p>
      <blockquote
        className="lyr my-2 pl-3"
        style={{ fontSize: '1.2rem', lineHeight: 1.6, borderLeft: '4px solid var(--or)' }}
      >
        {p.line}
      </blockquote>
      <p className="text-sm">
        <b>{p.title}</b> <span className="mut">· {p.artist}</span>
      </p>
      {p.context ? <p className="mut mt-1 text-sm whitespace-pre-line">{p.context}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {link && p.s ? (
          <button className="lnk text-sm" onClick={() => nav({ v: 'tr', s: p.s })}>
            Voir le son
          </button>
        ) : null}
        <Del kind="pl" id={p.id} />
      </div>
    </li>
  );
}

/** Fiche d'un son : les punchlines que tu as proposées pour ce son (rien si tu n'en as pas). */
export function SongProposals({ id }) {
  const { st } = useApp();
  const mine = st.prop.pl.filter(p => p.s === id);
  if (!mine.length) return null;
  return (
    <div className="mt-6">
      <h3 className="mb-2 font-semibold">
        Tes punchlines proposées pour ce son{' '}
        <span className="mut text-sm font-normal">
          {mine.length}/{PER_SONG}
        </span>
      </h3>
      <ul className="max-w-2xl space-y-3">
        {mine.map(p => (
          <PlItem key={p.id} p={p} />
        ))}
      </ul>
    </div>
  );
}

/** Dans le tiroir, sous la citation : bouton qui ouvre le formulaire d'annotation de la ligne. */
export function AnnotateButton({ k }) {
  const { dispatch } = useApp();
  const open = () => {
    // passage sélectionné dans la citation du tiroir, s'il y en a un
    const sel = window.getSelection();
    const quote = document.querySelector('#panel blockquote');
    const q = sel && !sel.isCollapsed && quote && quote.contains(sel.anchorNode) ? sel.toString() : '';
    dispatch({ type: 'afo', k, q });
  };
  return (
    <div className="mt-3">
      <button className="ab" onClick={open}>
        <Icon n="c" />
        Annoter cette ligne
      </button>
      <p className="mut mt-1 text-xs">Sélectionne d’abord un passage de la citation pour le viser.</p>
    </div>
  );
}

/** Dans le tiroir : tes annotations sur cette ligne (rien si tu n'en as pas encore écrit). */
export function MyAnnotations({ k }) {
  const { st } = useApp();
  const mine = st.prop.ann.filter(a => a.k === k);
  if (!mine.length) return null;
  return (
    <section className="mt-6 pt-4" style={{ borderTop: '1.5px dashed var(--line)' }} aria-label="Tes annotations">
      <p className="mb-2 text-sm font-semibold">Tes annotations sur cette ligne ({mine.length})</p>
      <ul className="space-y-3">
        {mine.map(a => (
          <AnnItem key={a.id} a={a} />
        ))}
      </ul>
    </section>
  );
}

/** Onglet « Propositions » du profil. */
export function ProposalsTab() {
  const { st, dispatch } = useApp();
  const { ann, pl } = st.prop;
  return (
    <div className="max-w-2xl">
      <p className="xpl mb-5">
        Tes propositions sont gardées dans <b>ce navigateur</b> : elles ne sont pas encore envoyées à la communauté, et
        disparaissent si tu vides les données du site.
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="sec-t">Punchlines proposées</h2>
        <button className="btn s ml-auto" onClick={() => dispatch({ type: 'pfo' })}>
          <Icon n="pl" size={14} />
          Proposer une punchline
        </button>
      </div>
      {pl.length ? (
        <ul className="space-y-4">
          {pl.map(p => (
            <PlItem key={p.id} p={p} link />
          ))}
        </ul>
      ) : (
        <Empty title="Aucune punchline proposée">
          Une phrase qui claque et qui n’est pas encore sur Verso ? Propose-la avec le titre, l’artiste et un thème.
        </Empty>
      )}
      <h2 className="sec-t mt-10 mb-3">Annotations de lignes</h2>
      {ann.length ? (
        <ul className="space-y-4">
          {ann.map(a => (
            <AnnItem key={a.id} a={a} line />
          ))}
        </ul>
      ) : (
        <Empty title="Aucune annotation">
          Ouvre une punchline, puis « Annoter cette ligne » pour expliquer une ligne et donner son sens.
        </Empty>
      )}
    </div>
  );
}
