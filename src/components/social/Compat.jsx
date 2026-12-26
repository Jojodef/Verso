/* « Compatibilité » sur la page d'un ami : les deux avatars et leur disque de palier, l'anneau du score, les disques en
   commun, le plus gros accord et désaccord, et la carte « Duo » à partager (calculs : store/compat.js). */
import { useMemo } from 'react';
import { AL } from '../../data/index.js';
import { fmt } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { compatibilite } from '../../store/compat.js';
import { vinylOf } from '../../store/prestige.js';
import { nm } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import { Avatar, Cover } from '../ui/Media.jsx';
import { tierOf } from './parts.jsx';

const s = n => (n > 1 ? 's' : '');
const court = n => String(n).replace('.', ','); // « 5 », « 4,5 »

function Tete({ u, tier, qui }) {
  return (
    <div className="cp-tete">
      <span className="cp-av">
        <Avatar u={u} z="3.6rem" />
        <i className={'so-disc c-' + tier[1]} title={tier[2]} role="img" aria-label={tier[2]} />
      </span>
      <b>{qui}</b>
    </div>
  );
}

/** L'anneau : 100 unités de tour, dont `score` en ambre. */
function Anneau({ score }) {
  return (
    <div className="cp-an">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="cp-an-f" cx="60" cy="60" r="52" />
        {score ? (
          <circle
            className="cp-an-v"
            cx="60"
            cy="60"
            r="52"
            pathLength="100"
            strokeDasharray={`${score} 100`}
            transform="rotate(-90 60 60)"
          />
        ) : null}
      </svg>
      <p>
        <b className="num">{score}&nbsp;%</b>
        <span>compatibles</span>
      </p>
    </div>
  );
}

/** Un titre qui résume : le plus gros accord ou le plus gros désaccord. */
function Point({ titre, x, chiffre }) {
  const nav = useNav();
  return (
    <div className="cp-pt">
      <h3>{titre}</h3>
      <b className="num">{chiffre}</b>
      <button
        type="button"
        onClick={() => nav(x.k[0] === 's' ? { v: 'tr', s: x.k.slice(2) } : { v: 'al', al: x.k.slice(2) })}
      >
        {nm(x.k)}
      </button>
    </div>
  );
}

export default function Compat({ who, reviews }) {
  const { st, dispatch } = useApp();
  const nav = useNav();
  const c = useMemo(() => compatibilite(st.r, reviews), [st.r, reviews]);
  const moi = vinylOf(st).tier,
    lui = tierOf(who.xp),
    accord = c.accords[0],
    choc = c.desaccords[0];
  const partager = () =>
    dispatch({
      type: 'cco',
      carte: 'duo',
      data: { me: st.me, tier: moi, ami: who.u, tierAmi: lui, score: c.score, label: c.label, disques: c.pochettes },
    });
  return (
    <section className="pn cp" aria-labelledby="cp-h">
      <h2 id="cp-h" className="sec-h">
        Compatibilité
      </h2>
      <div className="cp-duo">
        <Tete u={st.me} tier={moi} qui="Toi" />
        <span className="cp-fil" aria-hidden="true" />
        <Tete u={who.u} tier={lui} qui={'@' + who.u} />
      </div>
      {c.score === null ? (
        <div className="cp-vide">
          <p className="font-bold">Pas encore assez d’écoutes en commun</p>
          <p className="mut text-sm">
            {c.n
              ? `${c.n} titre${s(c.n)} noté${s(c.n)} par vous deux : il en faut 3.`
              : `Note ce que @${who.u} a noté pour vous comparer.`}
          </p>
        </div>
      ) : (
        <>
          <Anneau score={c.score} />
          <p className="cp-lab">{c.label}</p>
          <p className="mut text-center text-xs">
            {c.n} titre{s(c.n)} noté{s(c.n)} en commun ({c.albums} album{s(c.albums)}, {c.sons} son{s(c.sons)}), écart
            moyen {fmt(Math.round(c.ecart * 10) / 10)} sur 5
          </p>
          <div className="cp-carte">
            <ul className="cp-pks" aria-label="Albums en commun">
              {c.pochettes.map(id => (
                <li key={id}>
                  <button type="button" onClick={() => nav({ v: 'al', al: id })} aria-label={AL[id].t}>
                    <i className="cp-vn" aria-hidden="true" />
                    <Cover a={id} alt={false} />
                  </button>
                </li>
              ))}
            </ul>
            {accord || choc ? (
              <div className="cp-pts">
                {accord ? (
                  <Point
                    titre="Plus gros accord"
                    x={accord}
                    chiffre={
                      accord.moi === accord.lui
                        ? `${fmt(accord.moi)}/5 chacun`
                        : `${fmt(accord.moi)} et ${fmt(accord.lui)}`
                    }
                  />
                ) : null}
                {choc ? (
                  <Point titre="Plus gros désaccord" x={choc} chiffre={`${court(choc.moi)} vs ${court(choc.lui)}`} />
                ) : null}
              </div>
            ) : null}
          </div>
          {c.artistes.length ? (
            <div>
              <h3 className="text-sm font-bold">Artistes que vous aimez tous les deux</h3>
              <ul className="cp-art">
                {c.artistes.map(a => (
                  <li key={a}>
                    <ArtistLink name={a} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mut text-xs">
            Calculée sur vos notes : les titres notés par les deux, et les artistes que chacun note 4 ou plus.
          </p>
          <button type="button" className="btn justify-center" onClick={partager} aria-haspopup="dialog">
            <Icon n="sh" />
            Partager la carte Duo
          </button>
        </>
      )}
    </section>
  );
}
