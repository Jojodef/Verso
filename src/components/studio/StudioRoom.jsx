/* La pièce du Studio d'écoute : un diorama isométrique posé au milieu de son cadre (deux murs épais, une dalle, de l'air
   tout autour), qu'on incline en glissant (useTilt.js) : les murs, le sol et la suspension, puis les pochettes, puis les
   meubles sont sur trois plans à des profondeurs différentes. Mur de gauche, la galerie : trois étagères de trois
   pochettes, et à leur pied le bac de réserve et une plante. Mur de droite, le coin hi-fi : la console (deux enceintes,
   la platine, la télé cathodique), la pochette en cours et le disque de palier. Au milieu : le tapis, le pouf, le casque,
   une pile de disques et la suspension.
   Le décor est en SVG (lumière, ombres, matières) ; les pochettes, le disque qui tourne, l'écran et les boutons sont du
   HTML posé dessus, en pourcentages, dans les mêmes coordonnées. Rien n'est jamais dessiné sur une pochette. Styles et
   ambiances : studio.css. */
import { useEffect, useRef, useState } from 'react';
import { albumOf, placeOf } from '../../store/studio.js';
import { nm } from '../../store/selectors.js';
import Sleeve from './Sleeve.jsx';
import { useTilt } from './useTilt.js';

const W = 452,
  H = 500,
  CX = 226, // le coin du fond, au sol
  YB = 281,
  K = 0.45, // pente des arêtes horizontales : atan 0,45 (.st-l, .st-r) et écrasement de la platine (.st-plate)
  A = 204, // côté du sol
  HW = 260, // hauteur des murs
  T = 8, // leur épaisseur
  S = 12; // celle de la dalle

/* point (u le long du mur depuis le coin, d devant le mur, h au-dessus du sol), sur le mur de gauche ou de droite.
   Un point du sol s'écrit L(a, b, 0) : a le long du mur de gauche, b le long de celui de droite. */
const L = (u, d, h) => [CX - u + d, YB + (u + d) * K - h];
const R = (u, d, h) => [CX + u - d, YB + (u + d) * K - h];
const pts = list => list.map(p => p.map(n => +n.toFixed(1)).join()).join(' ');
/* les plans, pour dessiner à plat avec des formes ordinaires : sol ou dessus d'un meuble (x le long du mur de gauche,
   y le long de celui de droite), puis face d'un mur ou d'un meuble (x le long du mur, y = -hauteur) */
const flat = h => `matrix(-1 ${K} 1 ${K} ${CX} ${YB - h})`;
const left = d => `matrix(-1 ${K} 0 1 ${CX + d} ${YB + d * K})`;
const right = d => `matrix(1 ${K} 0 1 ${CX - d} ${YB + d * K})`;

/** Les trois faces visibles d'un meuble : dessus, façade (au plus loin du mur) et bout (à l'opposé du coin). */
function Box({ on, u: [u0, u1], d: [d0, d1], h: [h0, h1], tone = 'wood' }) {
  return (
    <g className={'st-box st-' + tone}>
      <polygon className="top" points={pts([on(u0, d0, h1), on(u1, d0, h1), on(u1, d1, h1), on(u0, d1, h1)])} />
      <polygon className="front" points={pts([on(u0, d1, h0), on(u1, d1, h0), on(u1, d1, h1), on(u0, d1, h1)])} />
      <polygon className="end" points={pts([on(u1, d0, h0), on(u1, d1, h0), on(u1, d1, h1), on(u1, d0, h1)])} />
      <path className="st-edge" d={`M${pts([on(u0, d1, h1), on(u1, d1, h1), on(u1, d0, h1)])}`} />
    </g>
  );
}

const rond = (x, y, w, h, r) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

/** Ombres douces sous des rectangles [x, y, largeur, hauteur] : des contours de plus en plus larges et pâles, un seul
    tracé par taille (ni filtre de flou, coûteux sur téléphone, ni un élément par ombre). */
function Soft({ rects, r = 3 }) {
  return (
    <g className="st-soft">
      {[0, 0.9, 1.8, 2.7, 3.6, 4.5].map(e => (
        <path key={e} d={rects.map(([x, y, w, h]) => rond(x - e, y - e, w + 2 * e, h + 2 * e, r + e)).join('')} />
      ))}
    </g>
  );
}

const stop = (offset, color, opacity) => <stop offset={offset} style={{ stopColor: color, stopOpacity: opacity }} />;

/** Lumières, matières et découpes, écrites une fois. */
function Defs() {
  return (
    <defs>
      <radialGradient id="st-halo">
        {stop(0, 'var(--rm-light)', 'var(--rm-glow)')}
        {stop(0.55, 'var(--rm-light)', 'calc(var(--rm-glow) * 0.38)')}
        {stop(1, 'var(--rm-light)', 0)}
      </radialGradient>
      <radialGradient id="st-sous">
        {stop(0, '#000', 0.6)}
        {stop(0.6, '#000', 0.28)}
        {stop(1, '#000', 0)}
      </radialGradient>
      <linearGradient id="st-cone" x1="0" y1="0" x2="0" y2="1">
        {stop(0, 'var(--rm-light)', 'calc(var(--rm-glow) * 0.55)')}
        {stop(1, 'var(--rm-light)', 0.02)}
      </linearGradient>
      {/* ombre du coin, puis ombre du pied d'un mur */}
      <linearGradient id="st-coin">
        {stop(0, 'var(--rm-shadow)', 0.5)}
        {stop(1, 'var(--rm-shadow)', 0)}
      </linearGradient>
      <linearGradient id="st-pied" x1="0" y1="0" x2="0" y2="1">
        {stop(0, 'var(--rm-shadow)', 0.42)}
        {stop(1, 'var(--rm-shadow)', 0)}
      </linearGradient>
      <linearGradient id="st-bas" x1="0" y1="0" x2="0" y2="1">
        {stop(0, '#fff', 0.07)}
        {stop(0.35, '#fff', 0)}
        {stop(1, '#000', 0.28)}
      </linearGradient>
      <pattern id="st-grain" width="76" height="13" patternUnits="userSpaceOnUse">
        <path d="M0 2.5q19-1.6 38 0t38 0M0 7q12 1.2 27 .3t30-.6 19 .3M0 11q24-1 41 .2t35-.2" />
      </pattern>
      <pattern id="st-grit" width="23" height="19" patternUnits="userSpaceOnUse">
        <path className="dark" d="M3 4h1.2M15 2h.8M20 11h1.4M8 14h.9M12 8h.6M1 17h1M17 17h.7" />
        <path className="pale" d="M7 6h.9M18 5h.7M4 11h1.1M14 13h.8M21 16h.6" />
      </pattern>
      <pattern id="st-weave" width="6" height="6" patternUnits="userSpaceOnUse">
        <path className="dark" d="M0 1.5h3M3 4.5h3" />
        <path className="pale" d="M4.5 0v3M1.5 3v3" />
      </pattern>
      <clipPath id="st-murs">
        <polygon points={pts([L(A, 0, 0), L(A, 0, HW), L(0, 0, HW), R(A, 0, HW), R(A, 0, 0), L(0, 0, 0)])} />
      </clipPath>
      <clipPath id="st-sol">
        <polygon points={pts([L(0, 0, 0), L(A, 0, 0), L(A, A, 0), R(A, 0, 0)])} />
      </clipPath>
      <clipPath id="st-console">
        <polygon points={pts([R(12, 4, 50), R(203, 4, 50), R(203, 50, 50), R(12, 50, 50)])} />
      </clipPath>
    </defs>
  );
}

/* les trous de coffrage d'un mur, en un seul tracé (x le long du mur, y = -hauteur) */
const HOLES = [13, 55, 81, 123, 149, 191]
  .flatMap(u => [13, 75, 101, 163, 189, 247].map(h => `M${u - 1.7} ${-h}a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0`))
  .join('');

/** « Béton Brut » : les joints des banches et les trous de coffrage d'un mur. */
function Formwork() {
  return (
    <>
      <path className="st-joint" d={`M68 0v${-HW}M136 0v${-HW}M0 -88H${A}M0 -176H${A}`} />
      <path className="st-hole-b" d={HOLES} />
    </>
  );
}

/** La coque : dalle, murs épais, coin ombré, halo de la suspension sur les murs. */
function Shell() {
  return (
    <>
      <ellipse cx={CX} cy={YB + 2 * A * K + S + 4} rx="180" ry="16" fill="url(#st-sous)" />
      <polygon
        className="st-cap-l"
        points={pts([L(A, -T, HW), L(A, 0, HW), L(A, 0, 0), L(A, A, 0), L(A, A, -S), L(A, -T, -S)])}
      />
      <polygon
        className="st-cap-r"
        points={pts([R(A, -T, HW), R(A, 0, HW), R(A, 0, 0), R(A, A, 0), R(A, A, -S), R(A, -T, -S)])}
      />
      <polygon className="st-floor" points={pts([L(0, 0, 0), L(A, 0, 0), L(A, A, 0), R(A, 0, 0)])} />
      <polygon className="st-wall-l" points={pts([L(0, 0, 0), L(A, 0, 0), L(A, 0, HW), L(0, 0, HW)])} />
      <polygon className="st-wall-r" points={pts([R(0, 0, 0), R(A, 0, 0), R(A, 0, HW), R(0, 0, HW)])} />
      <polygon
        className="st-wall-top"
        points={pts([L(A, 0, HW), L(0, 0, HW), R(A, 0, HW), R(A, -T, HW), L(-T, -T, HW), L(A, -T, HW)])}
      />

      <g clipPath="url(#st-murs)">
        <g className="st-concrete">
          {[left(0), right(0)].map(plane => (
            <g key={plane} transform={plane}>
              <rect x="0" y={-HW} width={A} height={HW} fill="url(#st-grit)" />
              <Formwork />
            </g>
          ))}
        </g>
        {/* le coin : les deux murs s'assombrissent en s'y rejoignant */}
        <rect transform={left(0)} x="0" y={-HW} width="74" height={HW} fill="url(#st-coin)" />
        <rect transform={right(0)} x="0" y={-HW} width="56" height={HW} fill="url(#st-coin)" />
        <g className="st-glow">
          <ellipse cx={CX} cy="178" rx="196" ry="156" fill="url(#st-halo)" />
        </g>
      </g>
    </>
  );
}

const PLANKS = Array.from({ length: 13 }, (_, i) => {
  const q = (i + 1) * 16,
    p = 22 + ((i * 67) % 150);
  return `M0 ${q}H${A}M${p} ${q - 16}v16`;
}).join('');

/* les franges des deux bouts du tapis */
const FRINGE = Array.from({ length: 19 }, (_, i) => `M${66 + i * 6} 60v-6M${66 + i * 6} 182v6`).join('');

/** Le sol : lames, ombre au pied des murs, tapis tissé, ombres des meubles, flaque de lumière. */
function Floor() {
  const [x, y] = L(114, 114, 0);
  return (
    <g clipPath="url(#st-sol)">
      <g transform={flat(0)}>
        <path className="st-planks" d={PLANKS} />
        <rect x="0" y="0" width={A} height="30" fill="url(#st-pied)" />
        <rect x="0" y="0" width="30" height={A} fill="url(#st-coin)" />
        <Soft rects={[[66, 64, 118, 122]]} r={8} />
        <path className="st-fringe" d={FRINGE} />
        <rect className="st-rug" x="62" y="60" width="118" height="122" rx="6" />
        <rect x="62" y="60" width="118" height="122" rx="6" fill="url(#st-weave)" />
        <rect className="st-rug-line" x="69" y="67" width="104" height="108" rx="4" />
        <rect className="st-rug-dash" x="77" y="75" width="88" height="92" rx="2" />
        <path className="st-rug-line" d="M121 93l26 28-26 28-26-28zM121 106l14 15-14 15-14-15z" />
        {/* console, bac */}
        <Soft rects={[[10, 18, 46, 190]]} />
        <Soft rects={[[130, 8, 28, 35]]} />
      </g>
      <g className="st-glow">
        <ellipse cx={x} cy={y} rx="124" ry="56" fill="url(#st-halo)" opacity="0.75" />
      </g>
    </g>
  );
}

/* La galerie : le dessus de chaque étagère (de haut en bas) et le milieu de chaque colonne (de gauche à droite). */
const SHELVES = [190, 122, 54];
const COLS = [166, 110, 54];
const SIDE = 47; // côté d'une pochette

/** Aux murs : ombres (seulement derrière un disque posé), étagères de la galerie, rebord de la pochette en cours. */
function Walls({ slots }) {
  // dans l'ordre des emplacements 1 à 9
  const shadows = SHELVES.flatMap(h => COLS.map(u => [u - 19, -h - SIDE + 5, SIDE, SIDE - 4]));
  return (
    <>
      <g transform={left(0)}>
        <Soft rects={shadows.filter((_, i) => slots[i + 1])} />
        <Soft rects={SHELVES.map(h => [26, -h + 6, 172, 5])} />
      </g>
      <g transform={right(0)}>
        {/* disque de palier, pochette en cours */}
        <Soft rects={[[108, -211, 54, 66]]} />
        {slots[0] ? <Soft rects={[[116, -122, 44, 38]]} /> : null}
      </g>

      {SHELVES.map(h => (
        <g key={h}>
          {[38, 182].map(u => (
            <polygon key={u} className="st-bracket" points={pts([L(u, 0, h - 5), L(u, 10, h - 5), L(u, 0, h - 16)])} />
          ))}
          <Box on={L} u={[24, 196]} d={[0, 12]} h={[h - 5, h]} />
          <rect transform={left(12)} x="24" y={-h} width="172" height="5" fill="url(#st-grain)" />
        </g>
      ))}
      <Box on={R} u={[108, 158]} d={[0, 9]} h={[77, 82]} />
    </>
  );
}

/** Le faisceau de la suspension, sur les murs et le sol : les meubles passent devant. */
function Beam() {
  return (
    <g className="st-glow">
      <polygon
        points={pts([
          [CX - 13, 152],
          [CX + 13, 152],
          [CX + 96, 382],
          [CX - 96, 382],
        ])}
        fill="url(#st-cone)"
      />
    </g>
  );
}

/** Le bac des disques de réserve : des tranches debout, sans pochette du catalogue. */
function Crate() {
  return (
    <>
      <Box on={L} u={[126, 156]} d={[6, 9]} h={[0, 23]} />
      {[129, 134, 139, 143, 147, 151].map((u, i) => {
        const h = 31 + (i % 3) * 3;
        return (
          <polygon
            key={u}
            className={'st-spine t' + (i % 4)}
            points={pts([L(u, 10, 4), L(u, 36, 4), L(u, 36, h), L(u, 10, h)])}
          />
        );
      })}
      <Box on={L} u={[153, 156]} d={[9, 36]} h={[0, 20]} />
      <Box on={L} u={[126, 156]} d={[36, 39]} h={[0, 19]} />
      <rect transform={left(39)} x="126" y="-19" width="30" height="19" fill="url(#st-bas)" />
      <rect className="st-grip" transform={left(39)} x="134" y="-14" width="14" height="5" rx="2.5" />
    </>
  );
}

/** Une plante au bout du mur de la galerie. */
function Plant() {
  const [x, y] = L(192, 16, 0);
  return (
    <g transform={`translate(${x} ${y}) scale(0.94)`}>
      <ellipse cx="3" cy="2" rx="19" ry="8" fill="url(#st-sous)" />
      <path
        className="st-leaf-2"
        d="M-2-17C-20-24-24-40-18-46-8-42-2-30-2-17ZM2-17C14-22 24-34 20-44 8-40 1-30 2-17Z"
      />
      <path
        className="st-leaf-1"
        d="M0-17C-12-34-9-50 0-58 9-48 10-32 0-17ZM-1-17C-14-18-24-24-24-31-13-33-4-27-1-17ZM1-17C11-17 23-20 25-28 14-31 4-26 1-17Z"
      />
      <path className="st-vein" d="M0-18V-50M-1-18L-17-41M1-18L17-39" />
      <path className="st-pot" d="M-11-17H11L8 0C4 3-4 3-8 0Z" />
      <path className="st-pot-side" d="M2-17H11L8 0C6 1.5 4 2 2 2.2Z" />
      <ellipse className="st-pot-rim" cx="0" cy="-17" rx="11.5" ry="3.6" />
      <ellipse className="st-earth" cx="0" cy="-17" rx="8.5" ry="2.4" />
    </g>
  );
}

/** Une enceinte compacte, debout sur la console. */
function Speaker({ u: [u0, u1], d: [d0, d1] }) {
  const c = (u0 + u1) / 2;
  return (
    <>
      <Box on={R} u={[u0, u1]} d={[d0, d1]} h={[50, 92]} tone="deck" />
      <g transform={right(d1)}>
        <circle className="st-woofer" cx={c} cy="-65" r="7" />
        <circle className="st-dome" cx={c} cy="-65" r="2.6" />
        <circle className="st-woofer" cx={c} cy="-81.5" r="3.4" />
      </g>
    </>
  );
}

const SPINES = [28, 25, 29, 27, 24, 29, 26, 28, 25, 27, 29, 24, 28, 26, 29, 25, 27, 28, 24, 29];

/** La console sur pieds : portes, casier à disques, puis, depuis le coin : enceinte, télé, platine, enceinte. La télé,
    haute, reste derrière et la platine, basse, devant : rien ne la cache. */
function Console() {
  return (
    <>
      <Box on={R} u={[18, 25]} d={[40, 47]} h={[0, 10]} tone="leg" />
      <Box on={R} u={[190, 197]} d={[8, 15]} h={[0, 10]} tone="leg" />
      <Box on={R} u={[190, 197]} d={[40, 47]} h={[0, 10]} tone="leg" />
      <Box on={R} u={[12, 203]} d={[4, 50]} h={[10, 50]} />
      <rect transform={flat(50)} x="4" y="12" width="46" height="191" fill="url(#st-grain)" />
      <rect transform={right(50)} x="12" y="-50" width="191" height="40" fill="url(#st-grain)" />
      <rect transform={right(50)} x="12" y="-50" width="191" height="40" fill="url(#st-bas)" />
      <g transform={right(50)}>
        <rect className="st-door" x="19" y="-45" width="48" height="30" rx="3" />
        <rect className="st-door" x="148" y="-45" width="48" height="30" rx="3" />
        <rect className="st-niche" x="73" y="-46" width="69" height="33" rx="2" />
        {SPINES.map((h, i) => (
          <rect key={i} className={'st-spine t' + (i % 4)} x={75 + i * 3.3} y={-13 - h} width="2.6" height={h} />
        ))}
        <rect x="73" y="-46" width="69" height="11" fill="url(#st-pied)" />
        <circle className="st-knob" cx="60" cy="-30" r="2" />
        <circle className="st-knob" cx="155" cy="-30" r="2" />
      </g>

      {/* les ombres de ce qui est posé dessus */}
      <g clipPath="url(#st-console)">
        <g transform={flat(50)}>
          <Soft
            rects={[
              [8, 16, 22, 20],
              [6, 58, 31, 54],
              [6, 116, 38, 46],
              [12, 184, 22, 19],
            ]}
          />
        </g>
      </g>

      <Speaker u={[14, 32]} d={[10, 28]} />

      {/* télé cathodique */}
      <Box on={R} u={[62, 70]} d={[24, 30]} h={[50, 53]} tone="leg" />
      <Box on={R} u={[94, 102]} d={[24, 30]} h={[50, 53]} tone="leg" />
      <Box on={R} u={[56, 108]} d={[8, 34]} h={[53, 105]} tone="tv" />
      <g transform={right(34)}>
        <rect x="56" y="-105" width="52" height="52" fill="url(#st-bas)" />
        <rect className="st-bezel" x="59.5" y="-102" width="38" height="46" rx="8" />
        <circle className="st-dial" cx="102.8" cy="-95" r="3.5" />
        <circle className="st-dial" cx="102.8" cy="-84" r="3.5" />
        <path className="st-mark" d="M102.8-95v-3M102.8-84l2.2-2.2" />
        <path className="st-slits" d="M99.5-74h6.6M99.5-70.5h6.6M99.5-67h6.6" />
      </g>

      {/* platine */}
      <Box on={R} u={[114, 158]} d={[8, 42]} h={[50, 59]} tone="deck" />
      <g transform={flat(59)}>
        <circle className="st-under" cx="27.3" cy="134.3" r="15.4" />
        <circle className="st-platter" cx="26" cy="133" r="15" />
        <circle className="st-strobe" cx="26" cy="133" r="14.3" />
        <circle className="st-platter" cx="10.5" cy="133" r="3.4" />
        <circle className="st-dial" cx="35" cy="153" r="2.4" />
        <rect className="st-slot" x="12" y="151.5" width="11" height="3" rx="1.5" />
      </g>

      <Speaker u={[182, 201]} d={[14, 32]} />
    </>
  );
}

/** Le pouf : un cylindre rembourré, ses coutures et son bouton. */
function Pouf() {
  const [x, y] = L(118, 154, 0),
    rx = 31,
    ry = rx * K,
    h = 23;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="5" cy="3" rx={rx + 13} ry={ry + 7} fill="url(#st-sous)" />
      <path className="st-pouf-side" d={`M${-rx} ${-h}V-4A${rx} ${ry} 0 0 0 ${rx} -4V${-h}Z`} />
      <path className="st-pouf-seam" d={`M-19 ${-h + 11}v18M13 ${-h + 13}v18`} />
      <ellipse className="st-pouf-top" cx="0" cy={-h} rx={rx} ry={ry} />
      <ellipse className="st-pouf-seam" cx="0" cy={-h} rx={rx - 6} ry={ry - 3.4} />
      <ellipse className="st-pouf-button" cx="0" cy={-h} rx="3" ry="1.5" />
    </g>
  );
}

/* la pile au sol : trois pochettes unies, de travers */
const PILE = [
  [0, 0, 't0'],
  [3, 11, 't1'],
  [6, -7, 't3'],
];

/** Au sol : la petite pile de disques et le casque posé à côté, debout sur ses deux coques. */
function Floorstuff() {
  const [x1, y1] = L(180, 130, 0),
    [x2, y2] = L(180, 156, 0),
    band = `M${x1} ${y1 - 16}C${x1 - 4} ${y1 - 40} ${x2 - 1} ${y2 - 43} ${x2} ${y2 - 17}`;
  return (
    <>
      <g transform={flat(0)}>
        <Soft rects={[[158, 70, 29, 29]]} />
      </g>
      {PILE.map(([h, angle, tone]) => (
        <g key={h}>
          <g transform={flat(h)}>
            <rect
              className="st-pile-edge"
              x="157"
              y="70"
              width="28"
              height="28"
              transform={`rotate(${angle} 171 84)`}
            />
          </g>
          <g transform={flat(h + 2)}>
            <rect
              className={'st-spine ' + tone}
              x="157"
              y="70"
              width="28"
              height="28"
              transform={`rotate(${angle} 171 84)`}
            />
          </g>
        </g>
      ))}
      <g transform={flat(9)}>
        <circle className="st-disc" cx="173" cy="86" r="10.5" />
        <circle className="st-label" cx="173" cy="86" r="3.6" />
      </g>

      {/* l'arceau passe derrière les coques ; celle du fond montre son coussin, celle de devant sa coque */}
      <ellipse cx={(x1 + x2) / 2 + 2} cy={(y1 + y2) / 2 + 1} rx="24" ry="11" fill="url(#st-sous)" />
      <path className="st-band" d={band} />
      <path className="st-band-light" d={band} />
      <ellipse className="st-cup" cx={x1} cy={y1 - 9} rx="6.5" ry="10" />
      <ellipse className="st-pad" cx={x1 + 3.5} cy={y1 - 8} rx="3.8" ry="8.2" />
      <ellipse className="st-pad" cx={x2 - 3.5} cy={y2 - 10} rx="3.8" ry="8.2" />
      <ellipse className="st-cup" cx={x2} cy={y2 - 9} rx="6.5" ry="10" />
      <ellipse className="st-dome" cx={x2} cy={y2 - 9} rx="2.2" ry="3.6" />
    </>
  );
}

/** La flaque de lumière sur la platine : par-dessus le décor, jamais sur les pochettes (elles sont en HTML). */
function Light() {
  const [x, y] = R(133, 26, 59);
  return (
    <g className="st-glow">
      <ellipse cx={x} cy={y} rx="56" ry="27" fill="url(#st-halo)" opacity="0.6" />
    </g>
  );
}

/** Les liserés LED (transparents hors « Nocturne Néon ») : un voile et un trait fin, sous les étagères… */
function ShelfLeds() {
  const d = SHELVES.map(h => `M${pts([L(196, 11, h - 6), L(24, 11, h - 6)])}`).join('');
  return (
    <g className="st-neon-1">
      <path d={d} />
      <path d={d} />
    </g>
  );
}

/** … et sous la console. */
function ConsoleLed() {
  const d = `M${pts([R(14, 49, 8), R(201, 49, 8)])}`;
  return (
    <g className="st-neon-2">
      <path d={d} />
      <path d={d} />
    </g>
  );
}

/** La suspension, accrochée au coin du fond. */
function Pendant() {
  return (
    <>
      <ellipse className="st-shade" cx={CX} cy="17" rx="6" ry="2.6" />
      <path className="st-cord" d={`M${CX} 18V131`} />
      <path className="st-shade" d={`M${CX - 6} 130h12L${CX + 17} 150A17 6 0 0 1 ${CX - 17} 150Z`} />
      <ellipse className="st-bulb" cx={CX} cy="151.5" rx="11.5" ry="3.8" />
    </>
  );
}

/* le cadre montré : la pièce et de l'air autour, pour qu'elle flotte au milieu et puisse s'incliner sans sortir
   (aspect-ratio de .st-room) */
const VIEW = { x: 0, y: -4, w: W, h: H + 20 };

/** Place d'un élément : centre [x, y] dans la pièce, largeur w, hauteur t, en pourcentages du cadre. */
const at = ([x, y], w, t = w) => ({
  left: ((x - w / 2 - VIEW.x) / VIEW.w) * 100 + '%',
  top: ((y - t / 2 - VIEW.y) / VIEW.h) * 100 + '%',
  width: (w / VIEW.w) * 100 + '%',
  height: (t / VIEW.h) * 100 + '%',
});

/* Emplacements des pochettes, dans l'ordre : la platine (la pochette en cours, au-dessus d'elle), puis les trois
   étagères, de haut en bas et de gauche à droite. */
const SPOTS = [
  { wall: 'r', point: R(133, 4, 104), w: 44 },
  ...SHELVES.flatMap(h => COLS.map(u => ({ wall: 'l', point: L(u, 7, h + SIDE / 2), w: SIDE }))),
];

/** Le disque de palier encadré : sa matière suit les XP (classes .c-none, .c-or, .c-platine, .c-diamant). */
function Trophy({ tier, label }) {
  return (
    <span className={'st-trophy st-r c-' + tier} style={at(R(131, 1, 182), 54, 66)} role="img" aria-label={label}>
      <i />
      <b />
    </span>
  );
}

/** Un calque de décor, aux coordonnées de la pièce. */
function Layer({ children }) {
  return (
    <svg className="st-decor" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      {children}
    </svg>
  );
}

const POP = 230; // ms : la pochette ressort avant que l'inspecteur s'ouvre (durée de st-pop, studio.css)

/** [l'emplacement en train de ressortir, ouvrir(i)]. Avec « réduire les animations », l'inspecteur s'ouvre tout de suite.
    `shown` : les disques exposés ; s'ils changent avant l'ouverture, on n'ouvre pas sur l'ancien. */
function usePop(open, inspecting, shown) {
  const [pop, setPop] = useState(null);
  const timer = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      timer.current = 0;
      setPop(null);
    },
    [shown]
  );
  // la fenêtre refermée, la pochette reprend sa place
  useEffect(() => {
    if (!inspecting) setPop(null);
  }, [inspecting]);
  return [
    pop,
    i => {
      if (timer.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return open(i);
      setPop(i);
      timer.current = setTimeout(() => {
        timer.current = 0;
        open(i);
      }, POP);
    },
  ];
}

/**
 * slots : les dix clés (platine, puis les étagères) ; on : l'extrait joue ; tv : { kind, label } ; osd : ce qu'affiche
 * l'écran ; onFill : ouvrir le choix depuis un emplacement vide (sinon il ne se dessine pas) ; onCover(i) : une pochette
 * touchée (l'inspecteur) ; inspecting : la fenêtre de l'inspecteur est ouverte ; deckOff : rien à lancer ; onDeck(),
 * onTv().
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
  onCover,
  inspecting,
  onDeck,
  deckOff,
  onTv,
  onFill,
}) {
  const deck = slots[0];
  const tilt = useTilt();
  const [pop, open] = usePop(onCover, inspecting, slots.join());
  return (
    <div className={on ? 'st-room lp on' : 'st-room lp'} data-room={theme} {...tilt.handlers}>
      <div className="st-cam">
        <div ref={tilt.dio} className="st-dio">
          {/* murs et sol */}
          <div className="st-lay st-z0">
            <Layer>
              <Defs />
              <Shell />
              <Floor />
              <Walls slots={slots} />
              <ShelfLeds />
              {/* la suspension est au fond : sur un plan plus proche, son faisceau voilerait une pochette */}
              <Beam />
              <Pendant />
            </Layer>
          </div>

          {/* ce qui est aux murs */}
          <div className="st-lay st-z1">
            <Trophy tier={tier} label={tierLabel} />
            {SPOTS.map((spot, i) => {
              const key = slots[i],
                cls = 'st-rec st-' + spot.wall,
                style = at(spot.point, spot.w);
              // une place vide ne se dessine que si on peut y mettre un disque
              if (!key)
                return onFill ? (
                  <button
                    key={i}
                    type="button"
                    className={cls + ' st-void'}
                    style={style}
                    onClick={onFill}
                    aria-label={`${placeOf(i)} : emplacement libre, choisir un disque`}
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                ) : null;
              return (
                <button
                  key={i}
                  type="button"
                  className={pop === i ? cls + ' pop' : cls}
                  style={style}
                  onClick={() => open(i)}
                  aria-haspopup="dialog"
                  aria-label={`${placeOf(i)} : voir « ${nm(key)} » en 3D`}
                  title={nm(key)}
                >
                  {/* la clé remonte l'élément : la pochette qui change de place rejoue son arrivée */}
                  <span key={key} className="st-in">
                    <Sleeve a={albumOf(key)} />
                  </span>
                </button>
              );
            })}
          </div>

          {/* les meubles et ce qui est dessus */}
          <div className="st-lay st-z2">
            <Layer>
              <Crate />
              <Plant />
              <Console />
              <Pouf />
              <Floorstuff />
              <Light />
              <ConsoleLed />
            </Layer>

            {/* dessus de la platine : le disque et le bras, à plat */}
            <span className="st-plate" style={at(R(133, 26, 59), 50)} aria-hidden="true">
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
              style={at(R(135, 26, 59), 70, 44)}
              onClick={onDeck}
              disabled={deckOff}
              aria-label={deckLabel}
              aria-pressed={on}
            />

            {/* télé */}
            <button
              type="button"
              className="st-set st-r"
              style={at(R(82, 34, 79), 52, 52)}
              onClick={onTv}
              disabled={tv.kind === 'off'}
              aria-label={tv.label}
            >
              <span className="st-screen">
                <span className="st-osd">{osd}</span>
                <span className="st-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span key={deck || 'off'} className="st-snow" />
                <span className="st-glare" />
              </span>
              <i className="st-led" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
