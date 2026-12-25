/* La pochette telle qu'on la voit dans le studio : l'image, nue, ou, quand elle manque, une pochette dessinée aux tons de
   l'ambiance (variables --rm-s1 à --rm-s4 de studio.css). Les pochettes de secours du catalogue sont des SVG aux couleurs
   vives (champs `fb` et `img`) : elles jureraient avec la pièce. */
import { useState } from 'react';
import { AL } from '../../data/index.js';

const tone = id => 1 + ([...id].reduce((h, c) => h + c.charCodeAt(0), 0) % 4);
/* la taille du titre se règle sur son mot le plus large (un M en vaut un et demi) et, s'il est très long, sur sa longueur :
   il tient en quatre lignes sans être coupé au milieu d'un mot */
const mesure = t =>
  Math.max(t.length / 3.2, ...t.split(/\s+/).map(w => [...w].reduce((n, c) => n + (/[mwœ]/i.test(c) ? 1.5 : 1), 0)));

/** a = identifiant de l'album. Décorative : le bouton ou la ligne qui la porte dit déjà de quel disque il s'agit. */
export default function Sleeve({ a }) {
  const al = AL[a];
  const [failed, setFailed] = useState(null);

  if (al.img.startsWith('data:') || failed === al.img)
    return (
      <span className="cv st-noimg block" data-tone={tone(a)} style={{ '--n': mesure(al.t) }} aria-hidden="true">
        <em />
        <b>{al.t}</b>
      </span>
    );
  return (
    <span className="cv block">
      <img src={al.img} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(al.img)} />
    </span>
  );
}
