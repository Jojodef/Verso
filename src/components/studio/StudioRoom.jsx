/* La pièce du Studio d'écoute : un diorama isométrique posé au milieu de son cadre (deux murs épais, une dalle, de l'air
   tout autour). À gauche le meuble (télé cathodique et platine), le disque de palier, l'applique et la pochette en cours ;
   à droite l'étagère et le bac. Le décor est un SVG (lumière, ombres, matières) ; les pochettes, le disque qui tourne,
   l'écran et les boutons sont du HTML posé dessus, en pourcentages, dans les mêmes coordonnées. Rien n'est jamais dessiné
   sur une pochette. Styles et ambiances : studio.css. */
import { albumOf, placeOf } from '../../store/studio.js';
import { nm } from '../../store/selectors.js';
import Sleeve from './Sleeve.jsx';

const W = 432,
  H = 430,
  CX = 216, // le coin du fond, au sol
  YB = 200,
  K = 0.5, // pente des arêtes horizontales (voir .st-l et .st-r : atan 0,5)
  A = 194, // côté du sol
  HW = 176, // hauteur des murs
  T = 8, // leur épaisseur
  S = 14; // celle de la dalle

/* point (u le long du mur depuis le coin, d devant le mur, h au-dessus du sol), sur le mur de gauche ou de droite */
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

/** Ombre douce : des rectangles emboîtés, de plus en plus larges et pâles (pas de filtre de flou, coûteux sur téléphone). */
function Soft({ x, y, w, h, r = 3 }) {
  return (
    <g className="st-soft">
      {[0, 0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2, 4.8].map(e => (
        <rect key={e} x={x - e} y={y - e} width={w + 2 * e} height={h + 2 * e} rx={r + e} />
      ))}
    </g>
  );
}

/** Flanc du bac : haut au fond, bas devant, pour ne rien cacher des pochettes. */
function Flank({ u: [u0, u1] }) {
  return (
    <g className="st-box st-wood">
      <polygon
        className="top"
        points={pts([R(u0, 0, 52), R(u1, 0, 52), R(u1, 17, 46), R(u1, 42, 16), R(u0, 42, 16), R(u0, 17, 46)])}
      />
      <polygon className="front" points={pts([R(u0, 42, 0), R(u1, 42, 0), R(u1, 42, 16), R(u0, 42, 16)])} />
      <polygon className="end" points={pts([R(u1, 0, 0), R(u1, 42, 0), R(u1, 42, 16), R(u1, 17, 46), R(u1, 0, 52)])} />
      <path className="st-edge" d={`M${pts([R(u1, 0, 52), R(u1, 17, 46), R(u1, 42, 16), R(u1, 42, 0)])}`} />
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
        {stop(0, 'var(--rm-light)', 'calc(var(--rm-glow) * 0.6)')}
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
      <clipPath id="st-murs">
        <polygon points={pts([L(A, 0, 0), L(A, 0, HW), L(0, 0, HW), R(A, 0, HW), R(A, 0, 0), L(0, 0, 0)])} />
      </clipPath>
      <clipPath id="st-sol">
        <polygon points={pts([L(0, 0, 0), L(A, 0, 0), L(A, A, 0), R(A, 0, 0)])} />
      </clipPath>
      <clipPath id="st-plateau">
        <polygon points={pts([L(48, 0, 50), L(180, 0, 50), L(180, 42, 50), L(48, 42, 50)])} />
      </clipPath>
    </defs>
  );
}

/** « Béton Brut » : les joints des banches et les trous de coffrage d'un mur (x le long du mur, y = -hauteur). */
function Formwork() {
  return (
    <>
      <path className="st-joint" d={`M65 0v${-HW}M130 0v${-HW}M0 -88H${A}`} />
      {[13, 52, 78, 117, 143, 182].map(u =>
        [13, 75, 101, 163].map(h => <circle key={u + '-' + h} className="st-hole-b" cx={u} cy={-h} r="1.7" />)
      )}
    </>
  );
}

/** La coque : dalle, murs épais, coin ombré, lumière de l'applique sur les murs. */
function Shell() {
  const [hx, hy] = L(128, 0, 118),
    [ax, ay] = R(122, 0, 152),
    top = `M${pts([L(A, 0, HW - 6), L(0, 0, HW - 6), R(A, 0, HW - 6)])}`,
    foot = `M${pts([L(A, 0, -7), L(A, A, -7), R(A, 0, -7)])}`;
  return (
    <>
      <ellipse cx={CX} cy={YB + A + S + 4} rx="172" ry="17" fill="url(#st-sous)" />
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
        <rect transform={left(0)} x="0" y={-HW} width="78" height={HW} fill="url(#st-coin)" />
        <rect transform={right(0)} x="0" y={-HW} width="56" height={HW} fill="url(#st-coin)" />
        <g className="st-glow">
          <ellipse cx={hx} cy={hy} rx="118" ry="112" fill="url(#st-halo)" />
          <ellipse cx={ax} cy={ay} rx="96" ry="62" fill="url(#st-halo)" opacity="0.8" />
        </g>
      </g>

      {/* liserés néon : un voile large et un trait fin (transparents hors « Nocturne Néon ») */}
      <g className="st-neon-1">
        <path d={top} />
        <path d={top} />
      </g>
      <g className="st-neon-2">
        <path d={foot} />
        <path d={foot} />
      </g>
    </>
  );
}

const PLANKS = Array.from({ length: 12 }, (_, i) => {
  const q = (i + 1) * 16,
    p = 22 + ((i * 67) % 140);
  return `M0 ${q}H${A}M${p} ${q - 16}v16`;
}).join('');

/** Le sol : lames, ombre au pied des murs, tapis, ombres du meuble et du bac. */
function Floor() {
  return (
    <g clipPath="url(#st-sol)">
      <g transform={flat(0)}>
        <path className="st-planks" d={PLANKS} />
        <rect x="0" y="0" width={A} height="30" fill="url(#st-pied)" />
        <rect x="0" y="0" width="30" height={A} fill="url(#st-coin)" />
        <Soft x={62} y={66} w={86} h={98} r={9} />
        <rect className="st-rug" x="58" y="60" width="88" height="102" rx="9" />
        <rect className="st-rug-line" x="64" y="66" width="76" height="90" rx="5" />
        <rect className="st-rug-dash" x="71" y="73" width="62" height="76" rx="3" />
        <Soft x={50} y={6} w={128} h={44} />
        <Soft x={10} y={40} w={46} h={144} />
      </g>
    </g>
  );
}

const SHELF = [63, 109, 155]; // le milieu de chaque colonne de pochettes, à droite

/** Aux murs : ombres, applique, étagère et rebord du disque en cours. */
function Walls() {
  const [sx, sy] = L(121, 14, 150),
    [, by] = L(121, 14, 136),
    [px, py] = L(121, 0, 152),
    [tx, ty] = L(151, 22, 59); // le milieu de la platine
  return (
    <>
      {/* ombres : disque de palier, pochette en cours, pochettes de l'étagère */}
      <g transform={left(0)}>
        <Soft x={49} y={-159} w={40} h={46} />
        <Soft x={130} y={-117} w={44} h={43} />
      </g>
      <g transform={right(0)}>
        {SHELF.map(u => (
          <Soft key={u} x={u - 22} y={-135} w={42} h={40} />
        ))}
        <Soft x={40} y={-101} w={136} h={9} />
      </g>

      {/* étagère : la planche et ses deux équerres */}
      {[54, 168].map(u => (
        <polygon key={u} className="st-bracket" points={pts([R(u, 0, 99), R(u, 11, 99), R(u, 0, 86)])} />
      ))}
      <Box on={R} u={[38, 182]} d={[0, 13]} h={[99, 105]} />
      <rect transform={right(13)} x="38" y="-105" width="144" height="6" fill="url(#st-grain)" />
      {/* rebord de la pochette posée sur la platine */}
      <Box on={L} u={[128, 178]} d={[0, 10]} h={[76, 82]} />

      {/* applique */}
      <ellipse className="st-mount" cx={px} cy={py} rx="3.4" ry="5" />
      <path className="st-arm-wall" d={`M${px} ${py}Q${px + 4} ${py - 9} ${sx} ${sy}`} />
      <path className="st-shade" d={`M${sx - 5} ${sy}h10L${sx + 11} ${by}A11 4.5 0 0 1 ${sx - 11} ${by}Z`} />
      <ellipse className="st-bulb" cx={sx} cy={by + 1} rx="7.5" ry="2.8" />
      {/* le faisceau, sur le mur : le meuble et la télé passent devant */}
      <g className="st-glow">
        <polygon
          points={pts([
            [sx - 9, by + 3],
            [sx + 9, by + 3],
            [tx + 29, ty + 1],
            [tx - 29, ty + 1],
          ])}
          fill="url(#st-cone)"
        />
      </g>
    </>
  );
}

/** Le bac en bois, à deux niveaux : rien n'y cache une pochette. */
function Crate() {
  return (
    <>
      <Box on={R} u={[42, 180]} d={[0, 4]} h={[0, 50]} />
      <rect transform={right(4)} x="42" y="-50" width="138" height="50" fill="url(#st-pied)" />
      <Flank u={[38, 42]} />
      <Box on={R} u={[42, 180]} d={[4, 17]} h={[38, 45]} />
      <Box on={R} u={[42, 180]} d={[20, 37]} h={[8, 15]} />
      <Box on={R} u={[42, 180]} d={[38, 42]} h={[0, 17]} />
      <rect transform={right(42)} x="42" y="-17" width="138" height="17" fill="url(#st-grain)" />
      <rect transform={right(42)} x="42" y="-17" width="138" height="17" fill="url(#st-bas)" />
      <rect className="st-grip" transform={right(42)} x="96" y="-12" width="30" height="6" rx="3" />
      <Flank u={[180, 184]} />
    </>
  );
}

const SPINES = [28, 25, 29, 27, 24, 29, 26, 28, 25, 27, 29, 24];

/** Le meuble : pieds, portes, casier à disques, puis la télé et la platine posées dessus. */
function Console() {
  return (
    <>
      <Box on={L} u={[52, 60]} d={[32, 40]} h={[0, 8]} tone="leg" />
      <Box on={L} u={[168, 176]} d={[32, 40]} h={[0, 8]} tone="leg" />
      <Box on={L} u={[48, 180]} d={[0, 42]} h={[8, 50]} />
      <rect transform={flat(50)} x="48" y="0" width="132" height="42" fill="url(#st-grain)" />
      <rect transform={left(42)} x="48" y="-50" width="132" height="42" fill="url(#st-grain)" />
      <rect transform={left(42)} x="48" y="-50" width="132" height="42" fill="url(#st-bas)" />
      <g transform={left(42)}>
        <rect className="st-door" x="54" y="-44" width="38" height="30" rx="3" />
        <rect className="st-door" x="141" y="-44" width="33" height="30" rx="3" />
        <rect className="st-niche" x="97" y="-45" width="39" height="33" rx="2" />
        {SPINES.map((h, i) => (
          <rect key={i} className={'st-spine t' + (i % 4)} x={98.5 + i * 3.1} y={-13 - h} width="2.4" height={h} />
        ))}
        <rect x="97" y="-45" width="39" height="11" fill="url(#st-pied)" />
        <circle className="st-knob" cx="86" cy="-29" r="2" />
        <circle className="st-knob" cx="147" cy="-29" r="2" />
      </g>

      {/* télé cathodique */}
      <g transform={flat(50)}>
        <Soft x={52} y={9} w={64} h={32} />
      </g>
      <Box on={L} u={[54, 62]} d={[28, 34]} h={[50, 53]} tone="leg" />
      <Box on={L} u={[100, 108]} d={[28, 34]} h={[50, 53]} tone="leg" />
      <Box on={L} u={[50, 112]} d={[6, 36]} h={[53, 106]} tone="tv" />
      <g transform={left(36)}>
        <rect x="50" y="-106" width="62" height="53" fill="url(#st-bas)" />
        <rect className="st-bezel" x="66" y="-103" width="45" height="45" rx="8" />
        <circle className="st-dial" cx="58" cy="-95" r="4.2" />
        <circle className="st-dial" cx="58" cy="-83" r="4.2" />
        <path className="st-mark" d="M58-95v-3.6M58-83l2.6-2.6" />
        <path className="st-slits" d="M53-73h10M53-69.5h10M53-66h10" />
      </g>

      {/* platine */}
      <g clipPath="url(#st-plateau)">
        <g transform={flat(50)}>
          <Soft x={112} y={8} w={68} h={34} />
        </g>
      </g>
      <Box on={L} u={[124, 180]} d={[4, 40]} h={[50, 59]} tone="deck" />
      <g transform={flat(59)}>
        <circle className="st-under" cx="152.5" cy="23.5" r="18" />
        <circle className="st-platter" cx="151" cy="22" r="17" />
        <circle className="st-strobe" cx="151" cy="22" r="16.3" />
        <circle className="st-platter" cx="132" cy="25" r="4.6" />
        <circle className="st-dial" cx="130" cy="9" r="2.4" />
        <rect className="st-slot" x="128" y="32" width="3" height="7" rx="1.5" />
      </g>
    </>
  );
}

/** Une plante au premier plan : du volume, et le coin du sol habité. */
function Plant() {
  const [x, y] = L(166, 102, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="4" cy="2" rx="20" ry="8" fill="url(#st-sous)" />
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

/** La flaque de lumière sur la platine : par-dessus le décor, jamais sur les pochettes (elles sont en HTML). */
function Light() {
  const [x, y] = L(151, 22, 59);
  return (
    <g className="st-glow">
      <ellipse cx={x} cy={y + 2} rx="56" ry="30" fill="url(#st-halo)" opacity="0.7" />
    </g>
  );
}

/** Place d'un élément : centre [x, y] dans la pièce, largeur w, hauteur t, en pourcentages. */
const at = ([x, y], w, t = w) => ({
  left: ((x - w / 2) / W) * 100 + '%',
  top: ((y - t / 2) / H) * 100 + '%',
  width: (w / W) * 100 + '%',
  height: (t / H) * 100 + '%',
});

/* Emplacements des pochettes. Ordre : platine, étagère, bac (rangée du fond puis de devant). */
const SPOTS = [
  { wall: 'l', point: L(153, 5, 104), w: 44 },
  ...SHELF.map(u => ({ wall: 'r', point: R(u, 7, 126), w: 42 })),
  ...SHELF.map(u => ({ wall: 'r', point: R(u, 9, 66), w: 42 })),
  ...SHELF.map(u => ({ wall: 'r', point: R(u, 29, 36), w: 42 })),
];

/** Le disque de palier encadré : sa matière suit les XP (classes .c-none, .c-or, .c-platine, .c-diamant). */
function Trophy({ tier, label }) {
  return (
    <span className={'st-trophy st-l c-' + tier} style={at(L(74, 1, 141), 40, 46)} role="img" aria-label={label}>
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
      <svg className="st-decor" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Defs />
        <Shell />
        <Floor />
        <Walls />
        <Crate />
        <Console />
        <Plant />
        <Light />
      </svg>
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
            className={cls}
            style={style}
            onClick={() => (i ? onPick(i) : onSleeve())}
            aria-label={i ? `${placeOf(i)} : poser « ${nm(key)} » sur la platine` : `Voir la fiche de « ${nm(key)} »`}
            title={nm(key)}
          >
            {/* la clé remonte l'élément : la pochette qui change de place rejoue son arrivée */}
            <span key={key} className="st-in">
              <Sleeve a={albumOf(key)} />
            </span>
          </button>
        );
      })}

      {/* dessus de la platine : le disque et le bras, à plat */}
      <span className="st-plate" style={at(L(151, 22, 59), 58)} aria-hidden="true">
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
        style={at(L(149, 22, 60), 72, 46)}
        onClick={onDeck}
        aria-label={deckLabel}
        aria-pressed={on}
      />

      {/* télé */}
      <button
        type="button"
        className="st-set st-l"
        style={at(L(81, 36, 79.5), 62, 53)}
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
          <span className="st-glare" />
        </span>
        <i className="st-led" />
      </button>
    </div>
  );
}
