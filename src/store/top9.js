/* La carte « Top 9 » : quels neuf disques montrer. Part pure ; le dessin est dans lib/cards.js. */
import { S } from '../data/index.js';
import { bestOf, cleanKey } from './studio.js';
import { keysOf } from './selectors.js';

export const NEUF = 9;

/** Le disque d'une clé : sa pochette est celle qu'on montre. */
export const disqueDe = k => (k[0] === 's' ? S[k.slice(2)].al : k.slice(2));

/** Les neuf étagères de ma vitrine ; la platine (place 0) bouche un trou s'il en reste un. */
function vitrine(slots) {
  if (!slots) return [];
  const [platine, ...etageres] = slots;
  return [...etageres, platine];
}

/** [clé, nom, clés des disques] ; seulement les choix qui ont au moins un disque, et jamais deux fois la même pochette. */
export function choix9(st) {
  const unique = l => {
    const vus = new Map();
    for (const k of l.map(cleanKey)) if (k && !vus.has(disqueDe(k))) vus.set(disqueDe(k), k);
    return [...vus.values()].slice(0, NEUF);
  };
  return [
    ['vitrine', 'Ma vitrine', unique(vitrine(st.studio.slots))],
    ['top', 'Mes mieux notés', unique(bestOf(st))],
    ['favoris', 'Mes favoris', unique(keysOf(st, 'f').reverse())],
  ].filter(c => c[2].length);
}
