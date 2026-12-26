/* « Recommandé pour toi » (Découvrir) : six cartes compactes, la pochette nue à côté du titre et de la raison. Le choix est
   dans store/reco.js ; les notes de mes amis sont lues ici. Styles : `.rcs` et `.rc` dans home-badges-drawer.css. */
import { useEffect, useMemo, useState } from 'react';
import { AL, S, typeOf } from '../data/index.js';
import { fetchFriendsTop } from '../lib/social.js';
import { fmt } from '../lib/format.js';
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { useHideRated } from '../store/useHideRated.js';
import { nm } from '../store/selectors.js';
import { friendsOf } from '../store/social.js';
import { AIME, MAX_RECO, recommander } from '../store/reco.js';
import { ArtistLinks } from './ArtistLink.jsx';
import { Cover } from './ui/Media.jsx';

const raison = x =>
  x.why === 'artiste'
    ? `Parce que tu aimes ${x.artiste}`
    : x.why === 'ami'
      ? `Noté ${fmt(x.v)}/5 par ${x.ami}${x.autres ? ` et ${x.autres} ${x.autres > 1 ? 'autres amis' : 'autre ami'}` : ''}`
      : 'Incontournable';

/** D'où viennent les cartes, en une ligne. */
const source = items => {
  const de = why => items.some(x => x.why === why);
  if (de('artiste')) return de('ami') ? 'D’après tes notes et celles de tes amis' : 'D’après tes notes';
  return de('ami') ? 'D’après les notes de tes amis' : 'Quelques incontournables pour commencer';
};

function Carte({ x }) {
  const nav = useNav();
  const son = x.k[0] === 's',
    id = x.k.slice(2),
    al = son ? S[id].al : id;
  return (
    <li className="rc">
      <Cover a={al} alt={false} />
      <div className="rc-tx">
        {/* le bouton du titre couvre toute la carte ; les noms d'artistes restent au-dessus */}
        <button className="rc-t" onClick={() => nav(son ? { v: 'tr', s: id } : { v: 'al', al: id })}>
          {nm(x.k).replaceAll('&', '&\u200B')}
        </button>
        <p className="rc-s">
          <span className={son ? 'kmark son' : 'kmark'}>{son ? 'Son' : typeOf(al)}</span>
          <span className="rc-ar">
            <ArtistLinks id={id} />
          </span>
        </p>
        <p className="rc-why">{raison(x)}</p>
      </div>
    </li>
  );
}

/** Les avis de mes amis sur ce qu'ils ont aimé ; une lecture qui échoue laisse le reste des recommandations. */
function useAmis() {
  const { st } = useApp();
  const uid = st.user?.id,
    amis = friendsOf(st),
    ids = amis.map(r => r.who.id).join(); // en texte : on ne relit que si la liste change
  const [lu, setLu] = useState([]);
  useEffect(() => {
    if (!uid || !ids) return;
    let vivant = true;
    fetchFriendsTop(ids.split(','), AIME).then(
      rows => vivant && setLu(rows),
      () => {}
    );
    return () => {
      vivant = false;
    };
  }, [uid, ids]);
  const noms = JSON.stringify(amis.map(r => [r.who.id, r.who.u]));
  return useMemo(() => {
    const nom = new Map(JSON.parse(noms));
    // un ami retiré (ou moi déconnecté) ne compte plus, même avant la prochaine lecture
    return lu.filter(x => nom.has(x.uid)).map(x => ({ k: x.k, v: x.v, u: nom.get(x.uid) }));
  }, [lu, noms]);
}

export default function Reco() {
  const { st } = useApp();
  const { attente } = useHideRated(); // compte dont les notes ne sont pas encore lues : on ne devine pas
  const amis = useAmis();
  const items = useMemo(() => recommander({ r: st.r, dates: st.rd, entendu: st.l, amis }), [st.r, st.rd, st.l, amis]);
  return (
    <section className="py-4 max-sm:pt-1" aria-labelledby="rc-t">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 id="rc-t" className="sec-t">
          Recommandé pour toi
        </h2>
        {attente ? null : <span className="mut text-sm">{source(items)}</span>}
      </div>
      {attente ? (
        <>
          <p className="sr-only" role="status">
            Lecture de tes notes…
          </p>
          <ul className="rcs mt-3" aria-hidden="true">
            {Array.from({ length: MAX_RECO }, (_, n) => (
              <li key={'rq' + n} className="rc rc-vide" />
            ))}
          </ul>
        </>
      ) : (
        // key : nouvelle liste = retour au début, sinon l'accrochage du défilement suivrait l'ancienne première carte
        <ul key={items.map(x => x.k).join()} className="rcs mt-3">
          {items.map(x => (
            <Carte key={x.k} x={x} />
          ))}
        </ul>
      )}
    </section>
  );
}
