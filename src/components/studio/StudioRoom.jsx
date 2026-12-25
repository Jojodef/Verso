/* La pièce du Studio d'écoute, vue de trois quarts (projection isométrique à pente 0,4) : deux murs, le bac et l'étagère
   à gauche, la console (platine et télé) à droite, le disque de palier au mur. Le décor est un SVG ; les pochettes, le
   disque qui tourne, l'écran et les boutons sont du HTML posé dessus, en pourcentages, dans les mêmes coordonnées.
   Rien n'est jamais dessiné sur une pochette. Styles et ambiances : studio.css. */
import { albumOf, placeOf } from '../../store/studio.js';
import { nm } from '../../store/selectors.js';
import { Cover } from '../ui/Media.jsx';

const W = 360,
  H = 286,
  K = 0.4, // pente des arêtes horizontales : les murs sont inclinés de atan(0,4) (voir .st-l et .st-r)
  F = 182; // hauteur du coin du fond, au sol
/* point (x le long du mur, d devant le mur, h au-dessus du sol) du mur de droite, puis du mur de gauche */
const R = (x, d, h) => [x - d, F + (x - 180) * K + d * K - h];
const L = (x, d, h) => [x + d, F + (180 - x) * K + d * K - h];
const pts = list => list.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');

/** Les trois faces visibles d'un meuble : dessus, façade (au plus loin du mur) et un bout (à l'opposé du coin). */
function Box({ on, x: [x0, x1], d: [d0, d1], h: [h0, h1], tone = 'wood' }) {
  const end = on === R ? x1 : x0;
  return (
    <g className={'st-' + tone}>
      <polygon className="top" points={pts([on(x0, d0, h1), on(x1, d0, h1), on(x1, d1, h1), on(x0, d1, h1)])} />
      <polygon className="front" points={pts([on(x0, d1, h0), on(x1, d1, h0), on(x1, d1, h1), on(x0, d1, h1)])} />
      <polygon className="side" points={pts([on(end, d0, h0), on(end, d1, h0), on(end, d1, h1), on(end, d0, h1)])} />
    </g>
  );
}

/* Emplacements des pochettes : X et h du centre, d = distance au mur, w = côté. Ordre : platine, étagère, bac. */
const SPOTS = [
  { wall: 'r', X: 222, d: 4, h: 117, w: 50 },
  ...[34, 84, 134].map(X => ({ wall: 'l', X, d: 6, h: 132, w: 44 })),
  ...[38, 85, 132].map(X => ({ wall: 'l', X, d: 10, h: 70, w: 44 })), // bac, rangée du fond
  ...[56, 103, 150].map(X => ({ wall: 'l', X, d: 30, h: 36, w: 44 })), // bac, rangée de devant
];
/** Place d'un élément posé sur un mur : centre (X, h), largeur w, hauteur t, en pourcentages de la pièce. */
const at = ({ wall, X, d = 0, h, w, t = w }) => {
  const Y = F + (wall === 'l' ? 180 - X : X - 180) * K + 2 * d * K - h;
  return flat(X, Y, w, t);
};
const flat = (X, Y, w, t) => ({
  left: ((X - w / 2) / W) * 100 + '%',
  top: ((Y - t / 2) / H) * 100 + '%',
  width: (w / W) * 100 + '%',
  height: (t / H) * 100 + '%',
});

function Decor() {
  return (
    <svg className="st-decor" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <radialGradient id="st-halo">
          <stop offset="0" style={{ stopColor: 'var(--rm-light)', stopOpacity: 0.34 }} />
          <stop offset="1" style={{ stopColor: 'var(--rm-light)', stopOpacity: 0 }} />
        </radialGradient>
      </defs>
      {/* murs et sol */}
      <polygon className="st-wall-l" points={`0,76 180,4 180,${F} 0,${F + 72}`} />
      <polygon className="st-wall-r" points={`180,4 360,76 360,${F + 72} 180,${F}`} />
      <polygon className="st-floor" points={`180,${F} 360,${F + 72} 360,${H} 0,${H} 0,${F + 72}`} />
      <path className="st-plinth" d={`M0 ${F + 72}L180 ${F}L360 ${F + 72}`} />
      <path className="st-corner" d={`M180 4V${F}`} />
      <ellipse className="st-rug" cx="188" cy={F + 62} rx="118" ry="42" />
      <ellipse className="st-rug-in" cx="188" cy={F + 62} rx="86" ry="30" />
      <path className="st-neon" d="M0 82L180 10L360 82" />
      {/* suspension */}
      <path className="st-wire" d="M180 4V30" />
      <ellipse cx="180" cy="62" rx="62" ry="54" fill="url(#st-halo)" />
      <path className="st-shade" d="M172 30h16l6 13h-24z" />
      <ellipse className="st-bulb" cx="180" cy="44" rx="7" ry="2.6" />

      {/* étagère des trois disques */}
      <Box on={L} x={[2, 156]} d={[0, 12]} h={[104, 110]} />
      {/* rebord du disque posé sur la platine */}
      <Box on={R} x={[198, 254]} d={[0, 10]} h={[86, 92]} />

      {/* console */}
      <Box on={R} x={[204, 214]} d={[30, 40]} h={[0, 8]} tone="leg" />
      <Box on={R} x={[346, 356]} d={[30, 40]} h={[0, 8]} tone="leg" />
      <Box on={R} x={[204, 356]} d={[0, 40]} h={[8, 56]} />
      <polygon className="st-door" points={pts([R(212, 40, 14), R(276, 40, 14), R(276, 40, 48), R(212, 40, 48)])} />
      <polygon className="st-door" points={pts([R(284, 40, 14), R(348, 40, 14), R(348, 40, 48), R(284, 40, 48)])} />
      <path className="st-knob" d={`M${pts([R(268, 40, 34)])}h.1M${pts([R(292, 40, 34)])}h.1`} />

      {/* platine */}
      <Box on={R} x={[212, 290]} d={[4, 36]} h={[56, 64]} tone="deck" />
      {/* télé cathodique */}
      <Box on={R} x={[292, 358]} d={[2, 30]} h={[56, 118]} tone="tv" />
      <path className="st-antenna" d={`M${pts([R(330, 14, 118)])}l-10-12M${pts([R(330, 14, 118)])}l9-11`} />

      {/* bac en bois : fond, côtés, traverse de la rangée du fond, façade */}
      <polygon className="st-crate-back" points={pts([L(-6, 4, 0), L(142, 4, 0), L(142, 4, 66), L(-6, 4, 66)])} />
      <polygon className="st-crate-side" points={pts([L(142, 4, 0), L(142, 36, 0), L(142, 36, 16), L(142, 4, 66)])} />
      <Box on={L} x={[-6, 142]} d={[18, 23]} h={[42, 47]} />
      <polygon className="st-crate-side" points={pts([L(-6, 4, 0), L(-6, 36, 0), L(-6, 36, 16), L(-6, 4, 66)])} />
      <Box on={L} x={[-6, 142]} d={[34, 38]} h={[0, 14]} />
      <polygon className="st-grip" points={pts([L(54, 38, 4), L(82, 38, 4), L(82, 38, 9), L(54, 38, 9)])} />
    </svg>
  );
}

/** Le disque de palier encadré : sa matière suit les XP (classes .c-none, .c-or, .c-platine, .c-diamant). */
function Trophy({ tier, label }) {
  return (
    <span
      className={'st-trophy st-r c-' + tier}
      style={at({ wall: 'r', X: 312, h: 152, w: 46, t: 50 })}
      role="img"
      aria-label={label}
    >
      <i />
      <b />
    </span>
  );
}

/**
 * slots : les dix clés (platine, étagère, bac) ; on : l'extrait joue ; tv : { kind, label } ; osd : deux lignes à l'écran ;
 * fill : nom d'un emplacement vide cliquable (sinon rien) ; onPick(i), onDeck(), onTv(), onFill().
 */
export default function StudioRoom({
  theme,
  slots,
  on,
  tier,
  tierLabel,
  tv,
  osd,
  deckLabel,
  onPick,
  onSleeve,
  onDeck,
  onTv,
  onFill,
}) {
  const deck = slots[0];
  return (
    <div className={on ? 'st-room on' : 'st-room'} data-room={theme}>
      <Decor />
      <Trophy tier={tier} label={tierLabel} />
      {SPOTS.map((spot, i) => {
        const key = slots[i],
          cls = 'st-rec st-' + spot.wall;
        if (!key)
          return onFill ? (
            <button
              key={i}
              type="button"
              className={cls + ' st-void'}
              style={at(spot)}
              onClick={onFill}
              aria-label={`${placeOf(i)} : emplacement libre, choisir un disque`}
            >
              <span aria-hidden="true">+</span>
            </button>
          ) : (
            <span key={i} className={cls + ' st-void'} style={at(spot)} aria-hidden="true" />
          );
        return (
          <button
            key={i}
            type="button"
            className={cls}
            style={at(spot)}
            onClick={() => (i ? onPick(i) : onSleeve())}
            aria-label={i ? `${placeOf(i)} : poser « ${nm(key)} » sur la platine` : `Voir la fiche de « ${nm(key)} »`}
            title={nm(key)}
          >
            {/* la clé remonte l'élément : la pochette qui change de place rejoue son arrivée */}
            <span key={key} className="st-in">
              <Cover a={albumOf(key)} alt={false} />
            </span>
          </button>
        );
      })}

      {/* dessus de la platine : le disque et le bras, à plat */}
      <span className="st-plate" style={flat(228, F - 29.6, 80, 80)} aria-hidden="true">
        <i className="st-mat" />
        {deck ? (
          <span key={deck} className="st-drop">
            <span className="st-vinyl" />
          </span>
        ) : null}
        <i className="st-pivot" />
        <i className="st-arm" />
      </span>
      <button
        type="button"
        className="st-hit"
        style={flat(231, F - 30, 108, 50)}
        onClick={onDeck}
        aria-label={deckLabel}
        aria-pressed={on}
      />

      {/* télé */}
      <button
        type="button"
        className="st-set st-r"
        style={at({ wall: 'r', X: 295, d: 30, h: 87, w: 66, t: 62 })}
        onClick={onTv}
        disabled={tv.kind === 'off'}
        aria-label={tv.label}
      >
        <span className="st-screen">
          <span className="st-osd">
            <b>{osd[0]}</b>
            <small>{osd[1]}</small>
          </span>
          <span className="st-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span key={deck || 'off'} className="st-snow" />
        </span>
        <i className="st-led" />
        <i className="st-dial" />
      </button>
    </div>
  );
}
