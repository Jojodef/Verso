/* Icônes : chemins SVG de l'ancienne maquette (24×24, trait). Les chaînes sont statiques, jamais saisies par l'utilisateur. */
const PATHS = {
  h: '<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/>',
  e: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  // casque audio (« Écouté ») : l'arceau n'est jamais rempli, seuls les écouteurs le sont
  ca: '<path fill="none" d="M3 15v-3a9 9 0 0 1 18 0v3"/><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM21 14h-3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2z"/>',
  b: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  p: '<path d="M7 4l13 8-13 8z"/>',
  im: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 18l5.5-5.5 3.5 3.5 3-3 4.5 4.5"/>',
  q: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
  u: '<path d="M5 15l7-7 7 7"/>',
  d: '<path d="M5 9l7 7 7-7"/>',
  c: '<path d="M4 5h16v11H9l-5 4z"/>',
  l: '<path d="M15 5l-7 7 7 7"/>',
  r: '<path d="M9 5l7 7-7 7"/>',
  ck: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  sh: '<path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  ex: '<path d="M9 9a3 3 0 1 1 4.3 2.7c-.8.4-1.3 1-1.3 1.8M12 17.5v.01"/>',
  lk: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  bo: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  pl: '<path d="M12 5v14M5 12h14"/>',
  ph: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10 18.5h4"/>',
  sk: '<path d="M18 5v14M16 12L6 5v14z"/>',
  vo: '<path d="M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  vl: '<path d="M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6"/>',
  mu: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5"/>',
  ch: '<path d="M6 9l6 6 6-6"/>',
  dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  i: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
  // vue 3D : dézoomer, vue de départ, plein écran
  // flamme (« feu »), crayon, amis
  fe: '<path d="M12 3c.6 3.6 5.5 5.6 5.5 10.7a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-4.8.2 1.6.9 2.4 1.7 2.8C10.2 8.600 10.700 5.300 12 3z"/>',
  cr: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>',
  am: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.100.8 3.500 2.700 3.500 5.500"/>',
  mo: '<path d="M5 12h14"/>',
  hg: '<path d="M6 3h12M6 21h12M8 3v4l4 5-4 5v4M16 3v4l-4 5 4 5v4"/>', // sablier : « À noter »
  ho: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/>',
  // vues de « Voir tout » (notes) : liste, grille, groupes
  li: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  gr: '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>',
  gp: '<path d="M4 4h16v6H4zM8 15h12M8 20h12"/>',
  // cloche : notifications
  be: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.5h-15zM10 21a2.2 2.2 0 0 0 4 0"/>',
  fs: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  // cube : inspecteur 3D
  '3d': '<path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3zM3.8 7.4L12 12l8.2-4.6M12 12v9.3"/>',
  // onglets : boussole, guillemets, écran vertical, platine ; « ext » : ouvre un autre site
  tt: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><circle cx="9.5" cy="12" r="4.5"/><path d="M9.5 12h.01M17.5 8v5.5l-1.8 2.2"/>',
  co: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  qt: '<path d="M10 7H5v6h5v-1c0 2.4-1.2 4-3.5 5M19 7h-5v6h5v-1c0 2.4-1.2 4-3.5 5"/>',
  vd: '<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
};

/** <Icon n="h" fill /> : n = nom, fill = plein (cœur, lecture…), size = taille en px. */
export default function Icon({ n, fill = false, size = 18 }) {
  return (
    <svg
      className="ic"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[n] }}
    />
  );
}
