/* Prestige communautaire : vinyle de collection, spécialités par artiste, badges de défricheur (calcul : store/prestige.js). */
import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import {
  BEST_BONUS,
  MIN_VOTES,
  TIERS,
  pioneer,
  reputation,
  specLabel,
  specialties,
  specialty,
} from '../store/prestige.js';
import Icon from './ui/Icon.jsx';

/** Badge discret à côté d'un pseudo : spécialité de `u` sur l'artiste `ar` (un nom, ou plusieurs : la meilleure) ; rien
 *  s'il n'en a pas. */
export function SpecBadge({ u, ar }) {
  const { st } = useApp();
  const x = [ar]
    .flat()
    .map(n => specialty(st, u, n))
    .filter(Boolean)
    .sort((a, b) => (a.top || 100) - (b.top || 100) || b.votes - a.votes)[0];
  return x ? (
    <span className="spb" title={`${x.votes} votes reçus sur ${x.ar}`}>
      {specLabel(x)}
    </span>
  ) : null;
}

/** Carte du profil, courte : vinyle, palier, progression et partage. Règles, paliers, spécialités et défricheur sont
 *  dans un volet fermé par défaut. */
export function PrestigePanel() {
  const { st, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const r = reputation(st);
  return (
    <section className="pn rc prs" aria-label="Vinyle de collection et badges">
      <div className="prs-a">
        <span className="pdisc" aria-hidden="true">
          <span className={'cdisc c-' + r.tier[1]} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="mut text-xs font-semibold">Vinyle de collection</p>
          <h2 className="dp text-xl sm:text-2xl">{r.tier[2]}</h2>
          <div
            className="bar mt-1.5"
            role="progressbar"
            aria-valuenow={r.pts}
            aria-valuemin={r.tier[0]}
            aria-valuemax={r.next ? r.next[0] : r.pts}
            aria-label={r.next ? 'Progression vers ' + r.next[2] : 'Dernier palier atteint'}
          >
            <i style={{ width: r.pct + '%' }} />
          </div>
          <p className="mt-1.5 text-sm">
            {r.next ? (
              <>
                <b>
                  <span className="num">{r.pts}</span> / <span className="num">{r.next[0]}</span>
                </b>{' '}
                pts → {r.next[2]}
              </>
            ) : (
              <>
                <b className="num">{r.pts}</b> pts · dernier palier atteint
              </>
            )}
          </p>
        </div>
      </div>
      <div className="prs-f">
        <button className="btn s" onClick={() => dispatch({ type: 'cco' })}>
          <Icon n="sh" size={15} />
          Partager ma carte
        </button>
        <button className="lnk prs-i" aria-expanded={open} aria-controls="prs-regles" onClick={() => setOpen(!open)}>
          <Icon n="i" size={16} />
          <span className="max-[359px]:sr-only">Règles &amp; badges</span>
        </button>
      </div>
      <div id="prs-regles" className="prs-r" hidden={!open}>
        {open ? <Rules /> : null}
      </div>
    </section>
  );
}

/** Contenu du volet : comment on gagne de la réputation, les paliers, les spécialités et le défricheur. */
function Rules() {
  const { st } = useApp();
  const r = reputation(st),
    specs = specialties(st);
  return (
    <>
      <p className="text-sm">
        <b className="num">{r.pts}</b> point{r.pts > 1 ? 's' : ''} de réputation
        {r.next ? (
          <>
            {' '}
            · encore <b>{r.next[0] - r.pts}</b> pour <b>{r.next[2]}</b>
          </>
        ) : null}
      </p>
      <p className="mut mt-1 text-xs">
        Seuls les autres t’en donnent : 1 par vote reçu (une punchline proposée compte dès qu’elle est validée),{' '}
        {BEST_BONUS} de plus par « Meilleure explication ».
      </p>
      <ol className="lad" aria-label="Paliers">
        {TIERS.map(t => (
          <li key={t[1]} className={(r.pts >= t[0] ? 'd' : '') + (t === r.tier ? ' c' : '')}>
            <b className="block">{t[2]}</b>
            {t[0]} pts
          </li>
        ))}
      </ol>

      <h3 className="mt-4 mb-2 text-sm font-semibold">Spécialiste d’artiste</h3>
      {specs.length ? (
        <p className="flex flex-wrap gap-1.5">
          {specs.slice(0, 6).map(x => (
            <span key={x.ar} className="spb" title={`${x.votes} votes reçus`}>
              {specLabel(x)}
            </span>
          ))}
        </p>
      ) : (
        <p className="mut text-sm">
          Reçois {MIN_VOTES} votes sur un même artiste pour décrocher ta première spécialité.
        </p>
      )}

      <h3 className="mt-4 mb-2 text-sm font-semibold">Défricheur</h3>
      <ul className="prs-d">
        {pioneer(st).map(b => (
          <li key={b.t} className={'bt' + (b.ok ? '' : ' lk')}>
            <p className="flex items-center gap-1.5 text-sm font-bold">
              {b.ok ? <Icon n="ck" /> : null}
              {b.t}
            </p>
            <p className="mut mt-0.5 text-xs">{b.h}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
