/* Notes en vinyles : disques pleins ou à moitié, jamais d'étoiles. Le symbole #vn est défini dans SvgDefs. */
import { useState } from 'react';
import { useApp } from '../../store/AppContext.jsx';
import { cap, fmt, note } from '../../lib/format.js';

const clamp01 = x => Math.max(0, Math.min(1, x));
/** valeur d'un clic ou d'un survol sur le disque i : moitié gauche = demi-point */
const valueAt = (i, e, el) => {
  const b = el.getBoundingClientRect();
  return i + (e.clientX - b.left < b.width / 2 ? 0.5 : 1);
};

/**
 * <Vin v={4.5} z="1.2rem" />            : affichage seul
 * <Vin v={r} k="a:al1" act="rate" />   : cliquable (act = 'rate' pour un album ou un son, 'prate' pour une punchline)
 * onPreview(valeur | null) : valeur survolée, pour mettre à jour une légende
 * onPick(valeur) : disques cliquables qui rendent la valeur choisie à l'appelant (formulaire) au lieu de noter tout de suite
 */
export function Vin({ v, z = '1.2rem', k, act = 'rate', onPreview, onPick }) {
  const { st, dispatch } = useApp();
  const [pv, setPv] = useState(null);
  const live = !!k || !!onPick;
  const x = pv ?? v;
  const fxN = live && st.fx && st.fx.key === k ? st.fx.n : 0;
  const preview = val => {
    setPv(val);
    if (onPreview) onPreview(val);
  };
  const rate = val => (onPick ? onPick(val) : dispatch({ type: act, key: k, v: val }));

  return (
    <span
      className={'vr' + (live ? ' live' : '') + (pv != null ? ' pv' : '') + (fxN ? ' pop' : '')}
      style={{ '--z': z }}
      {...(live
        ? { role: 'group', 'aria-label': 'Note sur 5 vinyles' }
        : { role: 'img', 'aria-label': v ? fmt(v) + ' sur 5' : 'Pas encore noté' })}
    >
      {[0, 1, 2, 3, 4].map(i => {
        const fill = clamp01(x - i) * 100;
        // chaque <use> recopie tout le dessin du vinyle : le disque plein n'est posé que s'il se voit
        const disc = (
          <>
            <svg className="off" viewBox="0 0 100 100" aria-hidden="true">
              <use href="#vn" />
            </svg>
            {fill > 0 ? (
              <svg className="on" viewBox="0 0 100 100" aria-hidden="true">
                <use href="#vn" />
              </svg>
            ) : null}
          </>
        );
        const style = { '--fill': fill + '%', '--i': i };
        if (!live)
          return (
            <span key={i} className="vd" style={style}>
              {disc}
            </span>
          );
        return (
          <span
            key={i + ':' + fxN}
            className="vd"
            style={style}
            role="button"
            tabIndex={0}
            aria-label={`Noter ${i + 1} sur 5`}
            onClick={e => rate(e.detail ? valueAt(i, e, e.currentTarget) : i + 1)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                rate(i + 1);
              }
            }}
            onPointerMove={e => e.pointerType === 'mouse' && preview(valueAt(i, e, e.currentTarget))}
            onPointerLeave={() => preview(null)}
          >
            {disc}
          </span>
        );
      })}
    </span>
  );
}

/** Gros disque avec la note au centre (fiche d'un album ou d'un son). */
export function Avd({ v, z = '5rem', lab }) {
  return (
    <span className="avd" style={{ '--z': z, ...(lab ? { '--lab': lab } : {}) }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <use href="#vn" />
      </svg>
      <b>{note(v)}</b>
    </span>
  );
}

/** Vinyles cliquables + légende (« 4,5 · Banger »), qui suit le survol. `children` : à côté de la légende. */
export function RateRow({ k, z, act = 'rate', children }) {
  const { st } = useApp();
  const [pv, setPv] = useState(null);
  const v = (act === 'prate' ? st.pr : st.r)[k] || 0;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Vin v={v} z={z} k={k} act={act} onPreview={setPv} />
      <span className="vcap text-sm font-semibold" style={{ color: v ? 'var(--ot)' : 'var(--mut)' }}>
        {cap(pv ?? v)}
      </span>
      {children}
    </div>
  );
}

/** Petite note : vinyles + valeur + nombre de notes. */
export function Mini({ v, n }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Vin v={v} z="1rem" />
      <b className="num">{note(v)}</b>
      {n ? <span className="meta mut text-xs">({n.toLocaleString('fr-FR')})</span> : null}
    </span>
  );
}
