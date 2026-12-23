/* Propositions : annotations de lignes et punchlines proposées, les siennes et celles de la communauté (fiche d'un son), avec leurs votes ▲. */
import { useState } from 'react';
import { O, P, hc } from '../data/index.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { PER_SONG, VALID_AT, isPropKey, kindLabel, propKey } from '../store/proposals.js';
import { explList, isHidden, isValid, propOf, propVotes, songOthers } from '../store/selectors.js';
import ArtistLink from './ArtistLink.jsx';
import { Pcd, Pcw } from './cards/StoryCard.jsx';
import Icon from './ui/Icon.jsx';
import { SpecBadge } from './Prestige.jsx';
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

/** « Signaler » la punchline d'un autre, en deux temps comme « Supprimer ». */
function Report({ id }) {
  const { dispatch } = useApp();
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="flex flex-wrap items-center gap-x-2 text-xs">
      Contenu choquant, faux ou hors sujet ?
      <button className="lnk" style={{ color: 'var(--err)' }} onClick={() => dispatch({ type: 'report', id })}>
        Oui, signaler
      </button>
      <button className="lnk mut" onClick={() => setSure(false)}>
        Annuler
      </button>
    </span>
  ) : (
    <button className="mut text-xs hover:underline" onClick={() => setSure(true)}>
      Signaler
    </button>
  );
}

/** ▲ + compteur d'une punchline proposée (un clic de plus retire le vote). On ne vote pas pour la sienne. */
export function PropVote({ p }) {
  const { st, dispatch } = useApp();
  const v = propVotes(st, p.id),
    n = v + ' vote' + (v > 1 ? 's' : '');
  return (
    <button
      className="upv"
      onClick={() => dispatch({ type: 'pvote', id: p.id })}
      disabled={!p.u}
      aria-pressed={!!st.pv[p.id]}
      aria-label={p.u ? `Voter pour la punchline de @${p.u} (${n})` : `Ta punchline : ${n}`}
      title={p.u ? undefined : 'Tu ne peux pas voter pour ta propre punchline'}
    >
      <Icon n="u" />
      <b>{v}</b>
    </button>
  );
}

/** Badge « Validée » (3 votes de personnes différentes). */
function Valid({ id }) {
  const { st } = useApp();
  return isValid(st, id) && !isHidden(st, id) ? (
    <span className="bdg" title={`Au moins ${VALID_AT} votes de la communauté`}>
      <Icon n="ck" />
      Validée
    </span>
  ) : null;
}

/** Punchline proposée montée dans « Les 3 meilleures punchlines » : même carte que le catalogue, n = son rang. */
export function PropCard({ k, n }) {
  const { st, dispatch } = useApp();
  const p = propOf(st, k),
    top = explList(st, k)[0];
  return (
    <article className="pcw">
      <span className="rkn">{n}</span>
      <button
        className="pch"
        onClick={() => dispatch({ type: 'sty', k })}
        aria-label={`Créer un visuel de « ${p.line} »`}
      >
        <Pcd k={k} />
      </button>
      <div className="pca">
        <PropVote p={p} />
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n={top ? 'e' : 'pl'} size={15} />
          {top ? 'Explication' : 'Expliquer'}
        </button>
      </div>
      <p className="pcm">
        {p.title} · <ArtistLink name={p.artist} />
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <Valid id={p.id} />
        <span className="mut">
          par <b>@{p.u || st.me}</b>
        </span>
        {p.u ? <Report id={p.id} /> : null}
      </p>
    </article>
  );
}

/** Carte d'une punchline, du catalogue ou proposée. */
export const PlCard = ({ k, n }) => (isPropKey(k) ? <PropCard k={k} n={n} /> : <Pcw k={k} n={n} />);

/** Une annotation proposée. `line` : affiche aussi la ligne annotée (page du profil). */
export function AnnItem({ a, line }) {
  const nav = useNav();
  const { st } = useApp();
  return (
    <li className="pn rc">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="bdg">{kindLabel(a.kind)}</span>
        <span className="mut text-xs">
          {day(a.d)} · sur {st.user ? 'ton compte' : 'cet appareil'}
        </span>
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

/** Une punchline proposée : la sienne, ou celle d'un autre (`p.u`, son pseudo) avec « Signaler » au lieu de « Supprimer ». */
export function PlItem({ p, link }) {
  const nav = useNav();
  const { st, dispatch } = useApp();
  const k = propKey(p.id),
    top = explList(st, k)[0];
  return (
    <li className="pn rc">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="bdg">{p.tag}</span>
        <span className="mut text-xs">
          {p.u ? (
            <>
              par <b>@{p.u}</b> · {day(p.d)}
            </>
          ) : (
            `${day(p.d)} · sur ${st.user ? 'ton compte' : 'cet appareil'}`
          )}
        </span>
        {p.u ? <SpecBadge u={p.u} ar={p.artist} /> : null}
        <Valid id={p.id} />
      </p>
      <blockquote
        className="lyr my-2 pl-3"
        style={{ fontSize: '1.2rem', lineHeight: 1.6, borderLeft: '4px solid var(--or)' }}
      >
        {p.line}
      </blockquote>
      {p.u ? null : (
        <p className="text-sm">
          <b>{p.title}</b> <span className="mut">· {p.artist}</span>
        </p>
      )}
      {p.context ? <p className="mut mt-1 text-sm whitespace-pre-line">{p.context}</p> : null}
      {isHidden(st, p.id) ? (
        <p className="mt-2 text-sm">Masquée après 3 signalements, en attente de vérification : toi seul la vois.</p>
      ) : null}
      {top ? null : <p className="mut mt-2 text-sm">Pas encore d’explication : dis ce que la ligne veut dire.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {/* pas de vote tant qu'elle n'est pas publiée : sans compte, ou son absent du catalogue */}
        {p.u || (st.user && p.s) ? <PropVote p={p} /> : null}
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n={top ? 'e' : 'pl'} size={15} />
          {top ? 'Lire l’explication' + (top.v ? ' · ▲ ' + top.v : '') : 'Expliquer cette punchline'}
        </button>
        {link && p.s ? (
          <button className="lnk text-sm" onClick={() => nav({ v: 'tr', s: p.s })}>
            Voir le son
          </button>
        ) : null}
        <button className="btn s" onClick={() => dispatch({ type: 'sty', k })}>
          <Icon n="im" size={15} />
          Créer un visuel
        </button>
        {p.u ? <Report id={p.id} /> : <Del kind="pl" id={p.id} />}
      </div>
    </li>
  );
}

/** Fiche d'un son : les punchlines que tu as proposées, puis celles des autres (rien s'il n'y en a pas). */
export function SongProposals({ id }) {
  const { st } = useApp();
  const mine = st.prop.pl.filter(p => p.s === id),
    com = songOthers(st, id);
  return (
    <>
      {mine.length ? <MyProposals mine={mine} /> : null}
      {com.length ? (
        <div className="mt-6">
          <h3 className="font-semibold">Proposées par la communauté</h3>
          <p className="mut mb-2 text-sm">
            À {VALID_AT} votes ▲, une punchline est validée et peut entrer dans les 3 meilleures.
          </p>
          <ul className="max-w-2xl space-y-3">
            {com.map(p => (
              <PlItem key={p.id} p={p} />
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

function MyProposals({ mine }) {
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

/** Onglet « Propositions » du profil. */
export function ProposalsTab() {
  const { st, dispatch } = useApp();
  const { ann, pl } = st.prop;
  return (
    <div className="max-w-2xl">
      <p className="xpl mb-5">
        {st.user ? (
          <>
            Tes propositions sont enregistrées sur <b>ton compte</b>. Une punchline d’un son du catalogue est visible
            par tous sur la fiche du son.
          </>
        ) : (
          <>
            Tes propositions sont gardées dans <b>ce navigateur</b> : elles ne sont pas encore envoyées à la communauté,
            et disparaissent si tu vides les données du site.
          </>
        )}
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
      {/* on n’annote plus depuis le tiroir : la section ne montre que les annotations déjà écrites */}
      {ann.length ? (
        <>
          <h2 className="sec-t mt-10 mb-3">Annotations de lignes</h2>
          <ul className="space-y-4">
            {ann.map(a => (
              <AnnItem key={a.id} a={a} line />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
