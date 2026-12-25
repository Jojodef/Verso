/* Prestige communautaire : vinyle de collection, spécialités par artiste, badges de défricheur (calcul : store/prestige.js). */
import { useApp } from '../store/AppContext.jsx';
import { MIN_VOTES, TIERS, pioneer, specLabel, specialties, specialty, vinylOf } from '../store/prestige.js';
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

/** Ce qui fait avancer le vinyle, les paliers, les spécialités et le défricheur. */
export function Rules() {
  const { st } = useApp();
  const r = vinylOf(st),
    specs = specialties(st);
  return (
    <>
      <p className="mut mt-1 text-sm">Il suit tes XP, le même compteur qu’en haut du profil.</p>
      <ol className="lad pal" aria-label="Paliers">
        {TIERS.map(t => (
          <li key={t[1]} className={(r.xp >= t[0] ? 'd' : '') + (t === r.tier ? ' c' : '')}>
            <b className="block">{t[2]}</b>
            {t[0]} XP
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
