/** Définitions SVG partagées : filtre #rg (bord « tampon » irrégulier) et symbole #vn (vinyle, étiquette en var(--lab)). */
export default function SvgDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="rg">
        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2" />
      </filter>
      <symbol id="vn" viewBox="0 0 100 100">
        <path fill="#17161a" fillRule="evenodd" d="M50 1a49 49 0 1 0 .01 0zM50 47.6a2.4 2.4 0 1 1-.01 0z" />
        <g fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth=".7">
          <circle cx="50" cy="50" r="44" />
          <circle cx="50" cy="50" r="39" />
          <circle cx="50" cy="50" r="34" />
          <circle cx="50" cy="50" r="29" />
          <circle cx="50" cy="50" r="25" />
        </g>
        <path d="M50 50L83 13A49 49 0 0 1 96 36Z" fill="#fff" fillOpacity=".11" />
        <path d="M50 50L17 87A49 49 0 0 1 4 64Z" fill="#fff" fillOpacity=".11" />
        <path
          style={{ fill: 'var(--lab, #e8590c)' }}
          fillRule="evenodd"
          d="M50 30.5a19.5 19.5 0 1 0 .01 0zM50 47.6a2.4 2.4 0 1 1-.01 0z"
        />
        <circle cx="50" cy="50" r="19.5" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth=".8" />
        <circle cx="50" cy="50" r="12" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth=".5" />
      </symbol>
    </svg>
  );
}
