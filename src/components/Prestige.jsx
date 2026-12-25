/* Prestige communautaire : vinyle de collection, spécialités par artiste, badges de défricheur (calcul : store/prestige.js). */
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

/** Panneau du profil : palier et progression, spécialités, défricheur, carte à partager. */
export function PrestigePanel() {
  const { st, dispatch } = useApp();
  const r = reputation(st),
    specs = specialties(st),
    left = r.next ? r.next[0] - r.pts : 0;
  return (
    <section className="pn rc prs" aria-label="Vinyle de collection et badges">
      <div className="prs-a">
        <span className="pdisc" aria-hidden="true">
          <span className={'cdisc c-' + r.tier[1]} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="mut text-xs font-semibold">Vinyle de collection</p>
          <h2 className="dp text-2xl">{r.tier[2]}</h2>
          <div
            className="bar mt-2"
            role="progressbar"
            aria-valuenow={r.pts}
            aria-valuemin={r.tier[0]}
            aria-valuemax={r.next ? r.next[0] : r.pts}
            aria-label={r.next ? 'Progression vers ' + r.next[2] : 'Dernier palier atteint'}
          >
            <i style={{ width: r.pct + '%' }} />
          </div>
          <p className="mt-2 text-sm">
            <b className="num">{r.pts}</b> point{r.pts > 1 ? 's' : ''} de réputation
            {r.next ? (
              <>
                {' '}
                · encore <b>{left}</b> pour <b>{r.next[2]}</b>
              </>
            ) : (
              ' · dernier palier atteint'
            )}
          </p>
          <p className="mut mt-1 text-xs">
            Seuls les autres t’en donnent : 1 par vote reçu (une punchline proposée compte dès qu’elle est validée),{' '}
            {BEST_BONUS} de plus par « Meilleure explication ».
          </p>
        </div>
      </div>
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
      <button className="btn s mt-4" onClick={() => dispatch({ type: 'cco' })}>
        <Icon n="sh" size={15} />
        Partager ma carte
      </button>
    </section>
  );
}
