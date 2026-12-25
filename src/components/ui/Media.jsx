import { useMemo } from 'react';
import { AL, P, hc, artistLine } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { ce, rk, xo } from '../../store/selectors.js';
import Icon from './Icon.jsx';

/** Pochette d'un album (a = identifiant). alt=false pour une pochette décorative. */
export function Cover({ a, className = '', alt = true }) {
  const al = AL[a];
  return (
    <div className={`cv ${className}`}>
      <img
        src={al.img}
        alt={alt ? `Pochette de ${al.t}, ${artistLine(a)}` : ''}
        loading="lazy" // les pochettes hors écran (rangées de l'accueil) attendent leur tour
        decoding="async"
        // pochette distante introuvable : on montre la pochette générée (champ `fb`, albums recensés)
        onError={e => {
          if (al.fb && e.currentTarget.src !== al.fb) e.currentTarget.src = al.fb;
        }}
      />
    </div>
  );
}

const AVC = ['#F7C9A8', '#B9DDF2', '#BFE6CF', '#DCCBF0', '#F5E2A0', '#F2C2D2'];
const avc = u => AVC[[...u].reduce((a, c) => a + c.charCodeAt(0), 0) % 6];
/** Avatar à initiales, couleur tirée du pseudo. */
export function Avatar({ u, z = '2rem' }) {
  return (
    <span
      className="av"
      style={{ width: z, height: z, fontSize: `calc(${z}*.46)`, background: avc(u), color: '#1A1713' }}
      aria-hidden="true"
    >
      {u.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** Badge de rang d'un utilisateur (« Certifié », « Chasseur de refs »…), rien sous 100 XP. */
export function Bdg({ u }) {
  const { st } = useApp();
  if (ce(st, u))
    return (
      <span className="bdg cert">
        <Icon n="ck" />
        Certifié
      </span>
    );
  const x = xo(st, u);
  return x >= 100 ? <span className="bdg">{rk(x)[1]}</span> : null;
}

/** Texte de punchline surligné au feutre (pêche, bleu ciel ou menthe selon la clé). */
export function Hb({ k, className = '' }) {
  return <span className={`mk ${hc(k)} ${className}`}>{P[k]}</span>;
}

/** Bloc « rien ici » en pointillés. `action` : bouton facultatif sous le texte. */
export function Empty({ title, action, children }) {
  return (
    <div
      className="mx-auto max-w-md rounded-(--r-card) px-6 py-10 text-center"
      style={{ border: '2px dashed var(--line)' }}
    >
      <p className="dp text-2xl">{title}</p>
      <p className="mut mt-2 text-sm">{children}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/* onde sonore : barres générées de façon stable à partir de l'identifiant du morceau */
function bars(id, n) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 0.5 + (r() - 0.5) * 0.9;
    const e = 0.58 + 0.42 * Math.sin(((i + 0.5) / n) * Math.PI),
      a = Math.max(0.16, Math.min(1, (0.4 + Math.abs(s) * 1.2 + r() * 0.26) * e + 0.05));
    out.push(Math.round(a * 100));
  }
  return out;
}
/** Onde sonore ; la partie jouée suit la variable CSS --p du parent. */
export function Wf({ id, n, cls = '' }) {
  const b = useMemo(() => bars(id, n), [id, n]);
  return (
    <span className={`wf ${cls}`} style={{ '--n': n }} aria-hidden="true">
      {b.map((h, i) => (
        <i key={i} style={{ '--i': i, '--h': h + '%' }} />
      ))}
    </span>
  );
}
