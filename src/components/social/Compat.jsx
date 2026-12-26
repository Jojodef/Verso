/* « Vos goûts » sur la page d'un ami : score, écart moyen, titres notés en commun et artistes partagés (compat.js). */
import { useMemo } from 'react';
import { fmt } from '../../lib/format.js';
import { useApp } from '../../store/AppContext.jsx';
import { useNav } from '../../store/useNav.js';
import { MIN_COMMUNS, compatibilite } from '../../store/compat.js';
import { nm } from '../../store/selectors.js';
import ArtistLink from '../ArtistLink.jsx';

const s = n => (n > 1 ? 's' : '');
const note = v => fmt(v);

/** Des titres que vous avez notés tous les deux, avec vos deux notes. */
function Titres({ titre, lignes, u }) {
  const nav = useNav();
  if (!lignes.length) return null;
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-sm font-bold">{titre}</h3>
      <ul className="cp-titres">
        {lignes.map(x => (
          <li key={x.k}>
            <button
              type="button"
              onClick={() => nav(x.k[0] === 's' ? { v: 'tr', s: x.k.slice(2) } : { v: 'al', al: x.k.slice(2) })}
            >
              {nm(x.k)}
            </button>
            <span className="mut text-xs">
              toi <b className="num">{note(x.moi)}</b> · @{u} <b className="num">{note(x.lui)}</b>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Compat({ who, reviews }) {
  const { st } = useApp();
  const c = useMemo(() => compatibilite(st.r, reviews), [st.r, reviews]);
  return (
    <section className="pn cp" aria-labelledby="cp-h">
      <h2 id="cp-h" className="sec-h">
        Vos goûts
      </h2>
      {!c.n ? (
        <p className="mut mt-2 text-sm">
          Aucun titre noté par vous deux pour l’instant : note ce que @{who.u} a noté pour vous comparer.
        </p>
      ) : (
        <>
          <div className="cp-top">
            {c.score === null ? null : (
              <p className="cp-score">
                <b className="num">{c.score}&nbsp;%</b>
                <span>compatibles</span>
              </p>
            )}
            <p className="min-w-0 text-sm">
              <b>
                {c.n} titre{s(c.n)}
              </b>{' '}
              noté{s(c.n)} en commun
              <span className="mut">
                {' '}
                ({c.albums} album{s(c.albums)}, {c.sons} son{s(c.sons)})
              </span>
              <br />
              Écart moyen : <b className="num">{fmt(Math.round(c.ecart * 10) / 10)}</b> sur 5
              <br />
              <span className="mut text-xs">
                {c.score === null
                  ? `Un score à partir de ${MIN_COMMUNS} titres en commun.`
                  : 'Calculé sur vos notes communes : 0 point d’écart = 100 %, 3 points ou plus = 0 %.'}
              </span>
            </p>
          </div>
          {c.artistes.length ? (
            <div className="mt-3">
              <h3 className="text-sm font-bold">Artistes que vous aimez tous les deux</h3>
              <ul className="cp-art">
                {c.artistes.map(a => (
                  <li key={a}>
                    <ArtistLink name={a} />
                  </li>
                ))}
              </ul>
              <p className="mut mt-1 text-xs">D’après vos titres notés 4 ou plus.</p>
            </div>
          ) : null}
          {c.accords.length || c.desaccords.length ? (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Titres titre="Vous êtes d’accord" lignes={c.accords} u={who.u} />
              <Titres titre="Ça se discute" lignes={c.desaccords} u={who.u} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
