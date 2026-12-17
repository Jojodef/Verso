/* Tiroir d'annotation : explication d'une punchline, ou demande à décrypter. */
import { Fragment, useEffect, useRef, useState } from 'react';
import { AL, S, P, O, U, C0, XP, hc, ks } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { mkVid } from '../../store/reducer.js';
import { ce, getA, nu, sc } from '../../store/selectors.js';
import Icon from '../ui/Icon.jsx';
import { Avatar, Bdg, Hb } from '../ui/Media.jsx';
import { Mini, RateRow, Vin } from '../ui/Vinyl.jsx';
import { useModalFocus } from './useModalFocus.js';

const ERR = { color: 'var(--err)' };
const LINK_ERR = 'Ce lien ne marche pas : il doit commencer par https://';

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
        · {al.ar} · {al.t}
      </span>
    </p>
  );
}

/** Punchline sans explication : on peut la demander ou l'expliquer. */
function Undecoded({ k }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  const A = getA(st, k),
    asked = st.rq[k];
  const publish = () => {
    const t = text.trim().slice(0, 400);
    if (t.length < 12) return setErr('Écris une phrase ou deux : au moins 12 caractères.');
    const vu = link.trim();
    let video = null;
    if (vu) {
      video = mkVid(vu);
      if (!video) return setErr(LINK_ERR);
    }
    dispatch({ type: 'expl', text: t, video });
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
        <p className="font-semibold">Tu as la ref ? Explique-la en deux phrases.</p>
        <label className="sr-only" htmlFor="ex">
          Ton explication
        </label>
        <textarea
          id="ex"
          className="fi mt-2"
          rows={3}
          maxLength={400}
          placeholder="Ex : ça renvoie à… et ça joue sur…"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <label className="mut mt-3 block text-sm" htmlFor="ev">
          Lien vidéo, si tu l’as (YouTube, TikTok, interview)
        </label>
        <input
          id="ev"
          className="fi mt-1"
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={link}
          onChange={e => setLink(e.target.value)}
        />
        <p className="xpl mt-3">
          Tu gagnes <b>+{XP.txt + XP.bty} XP</b>, dont {XP.bty} de prime pour avoir répondu à une demande. Avec un lien
          vidéo, <b>+{XP.vid} XP</b> de plus.
        </p>
        <button className="btn mt-3" onClick={publish}>
          Publier l’explication
        </button>
        {err ? (
          <p className="mt-2 text-sm" style={ERR} role="alert">
            {err}
          </p>
        ) : null}
      </div>
      <p className="mut mt-4 text-xs">
        Pas de vidéo sous la main ? Publie l’explication seule : quelqu’un d’autre pourra y joindre la vidéo, et vous
        serez crédités tous les deux.
      </p>
    </>
  );
}

/** Vidéo de la ref : carte cliquable, formulaire d'ajout, ou bouton pour l'ajouter. */
function VideoRef({ k, A, al }) {
  const { st, dispatch } = useApp();
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  const attach = () => {
    const v = mkVid(link.trim());
    if (!v) return setErr(LINK_ERR);
    dispatch({ type: 'vok', video: v });
  };
  if (A.vid)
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
  if (st.av === k)
    return (
      <div>
        <label htmlFor="vu" className="text-sm font-semibold">
          Colle le lien de l’extrait
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="vu"
            className="fi"
            type="url"
            inputMode="url"
            placeholder="https://youtube.com/… ou tiktok.com/…"
            autoFocus
            value={link}
            onChange={e => setLink(e.target.value)}
          />
          <button className="btn s shrink-0" onClick={attach}>
            Attacher
          </button>
        </div>
        <p className="mut mt-1 text-xs">
          On reconnaît YouTube, TikTok ou une interview. Tu seras crédité sous la punchline.
        </p>
        {err ? (
          <p className="mt-1 text-sm" style={ERR} role="alert">
            {err}
          </p>
        ) : null}
      </div>
    );
  return (
    <button className="ab w-full justify-center" onClick={() => dispatch({ type: 'avo' })}>
      <Icon n="lk" />
      Ajouter la vidéo de la ref · +{XP.vid} XP
    </button>
  );
}

/** Paroles animées (simulées) sur des images du clip. */
function LyricVideo({ k, A, al }) {
  const words = P[k].split(' '),
    n = words.length;
  const [w, setW] = useState(0);
  const [pl, setPl] = useState(false);
  useEffect(() => {
    if (!pl) return;
    const id = setInterval(() => setW(x => x + 1), 450);
    return () => clearInterval(id);
  }, [pl]);
  useEffect(() => {
    if (pl && w >= n) setPl(false);
  }, [pl, w, n]);
  const toggle = () => {
    if (pl) return setPl(false);
    if (w >= n) setW(0);
    setPl(true);
  };
  const idle = !pl && w === 0,
    z = Math.floor(w / 3) % 2;
  return (
    <>
      <p className="mt-5 mb-2 font-semibold">Paroles animées par IA</p>
      <div
        id="stg"
        className="stg"
        role="button"
        tabIndex={0}
        aria-label="Lire ou mettre en pause la vidéo"
        onClick={toggle}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
      >
        {al.cl.map((u, j) => (
          <img key={u + j} className={'fx' + (j === z ? ' on' : '')} src={u} alt="" />
        ))}
        <span className="ia">IA</span>
        <p className="wd" id="wd">
          {words.map((x, i) => (
            <Fragment key={i}>
              {i ? ' ' : null}
              <span className={(idle || i < w ? 'on' : '') + (i === w - 1 && pl ? ' pop' : '')}>{x}</span>
            </Fragment>
          ))}
        </p>
        <span className="pb" id="pb">
          <Icon n={pl ? 'q' : 'p'} fill />
        </span>
        <i className="pr">
          <b id="pg" style={{ width: Math.min(100, (w / n) * 100) + '%' }} />
        </i>
      </div>
      <p className="mut mt-1 text-xs">Paroles animées sur des images {A.cl}.</p>
    </>
  );
}

function Comments({ k }) {
  const { st, dispatch } = useApp();
  const [text, setText] = useState('');
  const cm = [...(C0[k] || []), ...(st.c[k] || [])];
  const send = () => {
    const t = text.trim().slice(0, 280);
    if (!t) return;
    setText('');
    dispatch({ type: 'send', text: t });
  };
  return (
    <>
      <p className="mt-5 mb-2 font-semibold">Commentaires ({cm.length})</p>
      <ul className="space-y-3">
        {cm.map((m, i) => (
          <li key={i}>
            <p className="text-sm font-bold" style={m[3] ? { color: 'var(--ot)' } : undefined}>
              @{nu(st, m[0])} <Bdg u={m[0]} />
            </p>
            <p>{m[1]}</p>
            <button
              className="mut flex items-center gap-1 text-sm"
              onClick={() => dispatch({ type: 'cl', i })}
              aria-label="Aimer ce commentaire"
            >
              <Icon n="h" fill={!!st.cl[k + i]} />
              {m[2] + (st.cl[k + i] ? 1 : 0)}
            </button>
          </li>
        ))}
        {cm.length ? null : <li className="mut text-sm">Pas encore de commentaire. Lance la discussion.</li>}
      </ul>
      <div className="mt-4 flex gap-2">
        <input
          id="cm"
          aria-label="Ajouter un commentaire"
          placeholder="Ajouter un commentaire…"
          className="min-w-0 flex-1 rounded-sm px-3 py-2 text-sm outline-none"
          style={{ background: 'var(--paper)', border: '1px solid var(--line)', color: 'var(--tx)' }}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
        />
        <button className="ab" onClick={send}>
          <Icon n="c" />
          Publier
        </button>
      </div>
    </>
  );
}

/** Annotation complète d'une punchline expliquée. */
function Decoded({ k }) {
  const { st, dispatch } = useApp();
  const A = getA(st, k),
    id = O[k],
    s = S[id],
    al = AL[s.al];
  const au = A.u,
    mine = au === '*',
    who = nu(st, au),
    sv = st.val[k],
    ok = [...(A.ok || []), ...(sv ? ['*'] : [])],
    v = st.vt[k] || 0,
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
      <div className="au">
        <Avatar u={who} z="2.6rem" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">
            @{who} <Bdg u={au} />
          </p>
          <p className="mut flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            {rr ? (
              <>
                a noté le son <Vin v={rr} z=".8rem" />
              </>
            ) : (
              'n’a pas noté le son'
            )}
            {fb ? (
              <span className="bdg" style={{ borderStyle: 'solid' }}>
                {fb}
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <blockquote
        className={`lyr ${hc(k)} my-3 pl-3`}
        style={{ fontSize: '1.2rem', lineHeight: 1.7, borderLeft: '4px solid var(--u)' }}
      >
        <Hb k={k} />
      </blockquote>
      <Source id={id} />
      <p className="mt-3 leading-relaxed">{A.e}</p>
      <p className="mt-4 mb-2 font-semibold">Vidéo de la ref</p>
      <VideoRef k={k} A={A} al={al} />
      <p className="cr mt-3">
        <span>
          Explication <b>@{who}</b>
        </span>
        <span>
          {A.vid ? (
            <>
              Vidéo <b>@{nu(st, A.vid.u)}</b>
            </>
          ) : (
            'Vidéo : pas encore'
          )}
        </span>
        {ok.length ? (
          <span>
            Validée par{' '}
            {ok.map((u, i) => (
              <Fragment key={u}>
                {i ? ', ' : null}
                <b>@{nu(st, u)}</b>
              </Fragment>
            ))}{' '}
            <Icon n="ck" />
          </span>
        ) : null}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          className={'vb' + (v > 0 ? ' on' : '')}
          onClick={() => dispatch({ type: 'vote', n: 1 })}
          aria-label="Bien vu"
          aria-pressed={v > 0}
        >
          <Icon n="u" />
        </button>
        <b className="num">{A.k + v}</b>
        <span className="mut text-sm">Bien vu</span>
        <button
          className={'vb ml-1' + (v < 0 ? ' on' : '')}
          onClick={() => dispatch({ type: 'vote', n: -1 })}
          aria-label="Pas convaincu"
          aria-pressed={v < 0}
        >
          <Icon n="d" />
        </button>
        <button className="ab ml-auto" onClick={() => dispatch({ type: 'sty', k })}>
          <Icon n="ph" />
          Créer la Story
        </button>
      </div>
      {mine ? null : ce(st, '*') ? (
        <button
          className={'ab mt-3' + (sv ? ' on' : '')}
          onClick={() => dispatch({ type: 'val' })}
          disabled={!!sv}
          aria-pressed={!!sv}
        >
          <Icon n="ck" />
          {sv ? 'Validée par toi' : 'Valider cette annotation · +' + XP.val + ' XP'}
        </button>
      ) : (
        <p className="mut mt-3 flex items-start gap-1.5 text-xs">
          <Icon n="ck" />
          <span>
            Validation réservée aux <b>Certifiés</b>. Encore {500 - st.xp} XP pour en être un.
          </span>
        </p>
      )}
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
      <LyricVideo k={k} A={A} al={al} />
      <Comments k={k} />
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
  const A = k ? getA(st, k) : null;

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
        {k ? <div key={(open ? 'o:' : 'c:') + k}>{A.e ? <Decoded k={k} /> : <Undecoded k={k} />}</div> : null}
      </aside>
    </>
  );
}
