/* Tiroir d'annotation : explication d'une punchline, ou demande à décrypter. */
import { useEffect, useRef, useState } from 'react';
import { AL, S, P, O, U, XP, hc, ks } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { supabase } from '../../lib/supabase.js';
import { isPropKey, matchSong, newId } from '../../store/proposals.js';
import { useNav } from '../../store/useNav.js';
import ArtistLink from '../ArtistLink.jsx';
import { explList, getA, hasBest, nu, propOf, sc } from '../../store/selectors.js';
import { SpecBadge } from '../Prestige.jsx';
import Icon from '../ui/Icon.jsx';
import { Avatar, Bdg, Hb } from '../ui/Media.jsx';
import { Mini, RateRow, Vin } from '../ui/Vinyl.jsx';
import { useModalFocus } from './useModalFocus.js';

const ERR = { color: 'var(--err)' };

function Head({ k, label }) {
  const { dispatch } = useApp();
  const kk = ks(O[k]),
    i = kk.indexOf(k),
    go = d => dispatch({ type: 'openDr', k: kk[(i + d + kk.length) % kk.length] });
  return (
    <div className="mb-2 flex items-center gap-2">
      {label}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button className="vb" onClick={() => go(-1)} aria-label="Punchline précédente">
          <Icon n="l" />
        </button>
        <span className="mut meta w-9 text-center text-xs">
          {i + 1}/{kk.length}
        </span>
        <button className="vb" onClick={() => go(1)} aria-label="Punchline suivante">
          <Icon n="r" />
        </button>
        <button
          className="vb ml-1"
          data-close
          onClick={() => dispatch({ type: 'closeDr' })}
          aria-label="Fermer l’annotation"
        >
          <Icon n="x" />
        </button>
      </div>
    </div>
  );
}

function Source({ id }) {
  const nav = useNav();
  const s = S[id],
    al = AL[s.al];
  return (
    <p className="text-sm">
      <button className="lnk" onClick={() => nav({ v: 'tr', s: id })}>
        {s.t}
      </button>{' '}
      <span className="mut">
        · <ArtistLink name={al.ar} /> · {al.t}
      </span>
    </p>
  );
}

/** Punchline sans explication : on peut la demander ou l'expliquer. */
function Undecoded({ k }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const A = getA(st, k),
    asked = st.rq[k];
  const publish = () => {
    const t = text.trim().slice(0, 400);
    if (t.length < 12) return setErr('Écris une phrase ou deux : au moins 12 caractères.');
    dispatch({ type: 'expl', text: t, id: newId() });
  };
  return (
    <>
      <Head k={k} label={<span className="bdg">À décrypter</span>} />
      <blockquote
        className="lyr my-3 pl-3"
        style={{ fontSize: '1.2rem', lineHeight: 1.7, borderLeft: '4px solid var(--or)' }}
      >
        <span className="ask" style={{ pointerEvents: 'none' }} data-q={A.q}>
          {P[k]}
        </span>
      </blockquote>
      <Source id={O[k]} />
      <p className="mt-3 font-semibold">
        {A.q} personne{A.q > 1 ? 's veulent' : ' veut'} comprendre cette ligne.
      </p>
      <button className={'ab mt-2' + (asked ? ' on' : '')} onClick={() => dispatch({ type: 'me2' })} disabled={!!asked}>
        <Icon n="ex" />
        {asked ? 'Tu l’as demandé' : 'Moi aussi, je veux comprendre · +' + XP.me2 + ' XP'}
      </button>
      <div className="mt-5 pt-4" style={{ borderTop: '1.5px dashed var(--line)' }}>
        <p className="font-semibold">Explique cette ligne en deux phrases.</p>
        <label className="sr-only" htmlFor="ex">
          Ton explication
        </label>
        <textarea
          id="ex"
          className="fi mt-2"
          rows={3}
          maxLength={400}
          placeholder="Ex : ici, il veut dire que… et il joue sur…"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <p className="xpl mt-3">
          Tu gagnes <b>+{XP.txt + XP.bty} XP</b>, dont {XP.bty} de prime pour avoir répondu à une demande.
        </p>
        {supabase && !st.user ? (
          <p className="mut mt-2 text-xs">Sans compte, ton explication disparaît quand tu recharges la page.</p>
        ) : null}
        <button className="btn mt-3" onClick={publish}>
          Publier l’explication
        </button>
        {err ? (
          <p className="mt-2 text-sm" style={ERR} role="alert">
            {err}
          </p>
        ) : null}
      </div>
    </>
  );
}

/** Vidéo déjà associée à une punchline du catalogue (on n'en ajoute plus) : carte cliquable. */
function VideoCard({ A, al }) {
  const { st } = useApp();
  return (
    <a className="vc" href={A.vid.url} target="_blank" rel="noopener noreferrer">
      <span className="vct">
        <img src={al.cl[0]} alt="" />
        <i>
          <Icon n="p" fill />
        </i>
      </span>
      <span className="min-w-0">
        <span className="src">{A.vid.src}</span>
        <span className="mt-1 block text-sm leading-snug font-semibold">{A.vid.t}</span>
        <span className="mut mt-0.5 block text-xs">ajoutée par @{nu(st, A.vid.u)}</span>
      </span>
    </a>
  );
}

/** Texte d'une explication ; son auteur peut la modifier ou la supprimer. */
function Explanation({ k, text, mine }) {
  const { st, dispatch } = useApp();
  const [mode, setMode] = useState(''); // '' lecture, 'edit' modification, 'del' confirmation
  const [draft, setDraft] = useState(text);
  const [err, setErr] = useState('');
  const lost = (st.xe['txt:' + k] ? XP.txt : 0) + (st.xe['bty:' + k] ? XP.bty : 0);
  if (mode === 'edit') {
    const save = () => {
      if (draft.trim().length < 12) return setErr('Écris une phrase ou deux : au moins 12 caractères.');
      dispatch({ type: 'explUp', k, text: draft });
      setMode('');
    };
    return (
      <div className="mt-3">
        <label className="sr-only" htmlFor="exu">
          Modifier ton explication
        </label>
        <textarea
          id="exu"
          className="fi"
          rows={4}
          maxLength={400}
          autoFocus
          value={draft}
          onChange={e => {
            setDraft(e.target.value);
            setErr('');
          }}
        />
        {err ? (
          <p className="mt-2 text-sm" style={ERR} role="alert">
            {err}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn s" onClick={save}>
            Enregistrer
          </button>
          <button className="ab" onClick={() => setMode('')}>
            Annuler
          </button>
        </div>
      </div>
    );
  }
  return (
    <>
      <p className="mt-3 leading-relaxed">{text}</p>
      {!mine ? null : mode === 'del' ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <button className="lnk" style={ERR} onClick={() => dispatch({ type: 'explDel', k })}>
            Oui, supprimer{lost ? ` (−${lost} XP)` : ''}
          </button>
          <button className="lnk mut" onClick={() => setMode('')}>
            Annuler
          </button>
        </p>
      ) : (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <button
            className="lnk"
            onClick={() => {
              setDraft(text);
              setErr('');
              setMode('edit');
            }}
          >
            Modifier mon explication
          </button>
          <button className="lnk mut" onClick={() => setMode('del')}>
            Supprimer
          </button>
        </p>
      )}
    </>
  );
}

/** ▲ + compteur : voter pour une explication (un clic de plus retire le vote). On ne vote pas pour la sienne. */
function ExplVote({ k, x }) {
  const { st, dispatch } = useApp();
  const on = !!st.ev[x.id],
    n = x.v + ' vote' + (x.v > 1 ? 's' : '');
  return (
    <button
      className="upv"
      onClick={() => dispatch({ type: 'evote', k, id: x.id })}
      disabled={!!x.mine}
      aria-pressed={on}
      aria-label={x.mine ? `Ton explication : ${n}` : `Voter pour l’explication de @${nu(st, x.u)} (${n})`}
      title={x.mine ? 'Tu ne peux pas voter pour ta propre explication' : undefined}
    >
      <Icon n="u" />
      <b>{x.v}</b>
    </button>
  );
}

/** « Proposer une autre explication » : une version par personne, publiée tout de suite et soumise au vote. */
function ProposeOther({ k }) {
  const { st, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  if (st.my[k])
    return <p className="mut mt-4 text-xs">Tu as déjà proposé ta version : tu peux la modifier ou la supprimer.</p>;
  if (!open)
    return (
      <button className="btn s o mt-4" onClick={() => setOpen(true)}>
        <Icon n="pl" size={14} />
        Proposer une autre explication
      </button>
    );
  const publish = () => {
    const t = text.trim().slice(0, 400);
    if (t.length < 12) return setErr('Écris une phrase ou deux : au moins 12 caractères.');
    dispatch({ type: 'expl', text: t, id: newId() });
  };
  return (
    <div className="mt-4 pt-4" style={{ borderTop: '1.5px dashed var(--line)' }}>
      <label className="font-semibold" htmlFor="exo">
        Ta version de l’explication
      </label>
      <p className="mut text-xs">La plus votée par la communauté passe en premier.</p>
      <textarea
        id="exo"
        className="fi mt-2"
        rows={3}
        maxLength={400}
        autoFocus
        placeholder="Ex : pour moi, il veut plutôt dire que…"
        value={text}
        onChange={e => {
          setText(e.target.value);
          setErr('');
        }}
      />
      {supabase && !st.user ? (
        <p className="mut mt-2 text-xs">
          Sans compte, ton explication et tes votes disparaissent quand tu recharges la page.
        </p>
      ) : null}
      {err ? (
        <p className="mt-2 text-sm" style={ERR} role="alert">
          {err}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn s" onClick={publish}>
          Publier ma version
        </button>
        <button className="ab" onClick={() => setOpen(false)}>
          Annuler
        </button>
      </div>
    </div>
  );
}

/** Les autres explications, par votes décroissants, puis le bouton pour proposer la sienne. */
function OtherExplanations({ k, list, ar }) {
  const { st } = useApp();
  return (
    <section aria-label="Autres explications">
      {list.length ? (
        <>
          <p className="mt-5 mb-2 font-semibold">Autres explications ({list.length})</p>
          <ul className="space-y-3">
            {list.map(x => (
              <li key={x.id} className="pn rc">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <b className="min-w-0 truncate">@{nu(st, x.u)}</b> <Bdg u={x.u} />
                  {x.cat ? null : <SpecBadge u={x.u} ar={ar} />}
                  <span className="ml-auto shrink-0">
                    <ExplVote k={k} x={x} />
                  </span>
                </div>
                <Explanation k={k} text={x.text} mine={x.mine} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <ProposeOther k={k} />
    </section>
  );
}

/** Annotation complète d'une punchline expliquée. */
function Decoded({ k }) {
  const { st, dispatch } = useApp();
  const A = getA(st, k),
    id = O[k],
    s = S[id],
    al = AL[s.al];
  const list = explList(st, k),
    top = list[0],
    au = A.u,
    mine = au === '*',
    who = nu(st, au),
    nr = A.n + (st.pr[k] ? 1 : 0),
    rr = mine ? st.r['s:' + id] || 0 : A.r,
    fb = !mine && U[au] && U[au].b;
  return (
    <>
      <Head
        k={k}
        label={
          <span className="text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--ot)' }}>
            Annotation
          </span>
        }
      />
      <blockquote
        className={`lyr ${hc(k)} my-3 pl-3`}
        style={{ fontSize: '1.2rem', lineHeight: 1.7, borderLeft: '4px solid var(--u)' }}
      >
        <Hb k={k} />
      </blockquote>
      <Source id={id} />
      <div className="au mt-4">
        <Avatar u={who} z="2.6rem" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">
            @{who} <Bdg u={au} />
          </p>
          <p className="mut flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            {rr == null ? null : rr ? (
              <>
                a noté le son <Vin v={rr} z=".8rem" />
              </>
            ) : (
              'n’a pas noté le son'
            )}
            {top.cat ? null : <SpecBadge u={au} ar={al.ar} />}
            {fb ? (
              <span className="bdg" style={{ borderStyle: 'solid' }}>
                {fb}
              </span>
            ) : null}
          </p>
        </div>
        <ExplVote k={k} x={top} />
      </div>
      {hasBest(list) ? (
        <p className="mt-3">
          <span className="bdg cert">
            <Icon n="ck" size={12} /> Meilleure explication
          </span>
        </p>
      ) : null}
      <Explanation key={top.id} k={k} text={A.e} mine={mine} />
      <OtherExplanations k={k} list={list.slice(1)} ar={al.ar} />
      {A.vid ? (
        <>
          <p className="mt-4 mb-2 font-semibold">Vidéo</p>
          <VideoCard A={A} al={al} />
        </>
      ) : null}
      <p className="mt-5 font-semibold">Note cette punchline</p>
      <p className="mut mb-2 text-xs">
        {nr ? (
          <>
            Moyenne <Mini v={sc(st, k)} />
          </>
        ) : (
          'Pas encore notée : lance la première note'
        )}
      </p>
      <RateRow k={k} z="1.7rem" act="prate" />
      <button className="btn mt-6 w-full justify-center" onClick={() => dispatch({ type: 'sty', k })}>
        <Icon n="p" fill size={16} />
        Créer la vidéo
      </button>
    </>
  );
}

/** Punchline proposée (par l'utilisateur ou un autre) : ses explications et leurs votes, ou une invitation à l'expliquer. */
function Proposed({ k }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const p = propOf(st, k);
  if (!p) return null; // supprimée ou signalée
  const list = explList(st, k),
    top = list[0],
    s = p.s || matchSong(p.title, p.artist);
  const publish = () => {
    if (text.trim().length < 12) return setErr('Écris une phrase ou deux : au moins 12 caractères.');
    dispatch({ type: 'expl', text, id: newId() });
  };
  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <span className="bdg">{top ? 'Punchline proposée' : 'À décrypter'}</span>
        <button
          className="vb ml-auto"
          data-close
          onClick={() => dispatch({ type: 'closeDr' })}
          aria-label="Fermer l’annotation"
        >
          <Icon n="x" />
        </button>
      </div>
      <blockquote
        className="lyr my-3 pl-3"
        style={{ fontSize: '1.2rem', lineHeight: 1.7, borderLeft: '4px solid var(--or)' }}
      >
        {p.line}
      </blockquote>
      {s ? (
        <Source id={s} />
      ) : (
        <p className="text-sm">
          <b>{p.title}</b> <span className="mut">· {p.artist}</span>
        </p>
      )}
      {p.u ? <p className="mut mt-1 text-xs">Punchline proposée par @{p.u}</p> : null}
      {top ? (
        <>
          <div className="au mt-4">
            <Avatar u={nu(st, top.u)} z="2.6rem" />
            <p className="min-w-0 flex-1 truncate font-bold">
              @{nu(st, top.u)} <Bdg u={top.u} />
            </p>
            <SpecBadge u={top.u} ar={p.artist} />
            <ExplVote k={k} x={top} />
          </div>
          {hasBest(list) ? (
            <p className="mt-3">
              <span className="bdg cert">
                <Icon n="ck" size={12} /> Meilleure explication
              </span>
            </p>
          ) : null}
          <Explanation key={top.id} k={k} text={top.text} mine={top.mine} />
          <OtherExplanations k={k} list={list.slice(1)} ar={p.artist} />
        </>
      ) : (
        <div className="mt-5 pt-4" style={{ borderTop: '1.5px dashed var(--line)' }}>
          <label className="font-semibold" htmlFor="exp">
            Personne ne l’a encore expliquée. Que veut dire cette ligne ?
          </label>
          <textarea
            id="exp"
            className="fi mt-2"
            rows={4}
            maxLength={400}
            placeholder="Une référence, un double sens, un jeu de mots…"
            value={text}
            onChange={e => {
              setText(e.target.value);
              setErr('');
            }}
          />
          {err ? (
            <p className="mt-2 text-sm" style={ERR} role="alert">
              {err}
            </p>
          ) : null}
          <button className="btn mt-3" onClick={publish}>
            Publier l’explication
          </button>
        </div>
      )}
    </>
  );
}

export default function Drawer() {
  const { st, dispatch } = useApp();
  const open = !!st.k;
  const panel = useModalFocus(open);
  // on garde la dernière punchline affichée pendant que le tiroir se referme
  const lastK = useRef(st.k);
  if (st.k) lastK.current = st.k;
  const k = st.k || lastK.current;
  const own = isPropKey(k),
    A = k && !own ? getA(st, k) : null;

  // chaque punchline s'ouvre en haut du tiroir
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [st.k]);

  return (
    <>
      <div
        id="bd"
        className={'fixed inset-0 bg-black/55' + (open ? '' : ' hidden')}
        onClick={() => dispatch({ type: 'closeDr' })}
      />
      <aside id="panel" ref={panel} className={'pn' + (open ? ' open' : '')} aria-label="Annotation">
        {/* la clé change à chaque punchline et à la fermeture : formulaires et vidéo repartent de zéro */}
        {k ? (
          <div key={(open ? 'o:' : 'c:') + k}>
            {own ? <Proposed k={k} /> : A.e ? <Decoded k={k} /> : <Undecoded k={k} />}
          </div>
        ) : null}
      </aside>
    </>
  );
}
