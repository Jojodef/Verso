import { S, typeOf } from '../../data/index.js';
import { useNav } from '../../store/useNav.js';
import { nm } from '../../store/selectors.js';
import { ArtistLinks } from '../ArtistLink.jsx';
import { Cover } from '../ui/Media.jsx';

/** Pochette nue d'un album ou d'un son (rien sur l'image), titre en entier et artistes. */
export default function KeyTile({ k }) {
  const nav = useNav();
  const sn = k[0] === 's',
    id = k.slice(2),
    a = sn ? S[id].al : id;
  return (
    <div className="min-w-0">
      <button className="block w-full text-left" onClick={() => nav(sn ? { v: 'tr', s: id } : { v: 'al', al: id })}>
        <Cover a={a} className="lift" />
        <span className="mt-2 block text-sm font-semibold break-words">{nm(k).replaceAll('&', '&\u200B')}</span>
      </button>
      <p className="srow-s kt-s">
        <span className={sn ? 'kmark son' : 'kmark'}>{sn ? 'Son' : typeOf(a)}</span>
        <span className="srow-ar">
          <ArtistLinks id={id} />
        </span>
      </p>
    </div>
  );
}
