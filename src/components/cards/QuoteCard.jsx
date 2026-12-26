/* Carte typographique d'une punchline, du catalogue ou proposée : guillemet ambre, citation, rang, mini pochette, vote et
   explication. Toucher la carte monte l'edit 2.5D (le bouton de la citation s'étend à toute la carte, quote-cards.css). */
import { AL } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import ArtistLink, { ArtistLinks } from '../ArtistLink.jsx';
import Icon from '../ui/Icon.jsx';
import ShareButton from '../ui/ShareButton.jsx';
import { Cover } from '../ui/Media.jsx';

/** Longue punchline, plus petit corps : la carte garde une hauteur raisonnable. */
const taille = t => (t.length > 95 ? 'qc long' : t.length > 55 ? 'qc mid' : 'qc');

/**
 * k : clé de la punchline ; n : rang (facultatif) ; al : album du catalogue (ou undefined) ; son : son du catalogue (ses
 * artistes passent alors devant `artist`) ; vote : bouton de vote ;
 * explique : une explication existe déjà ; video : une vidéo lui est associée ; children : mentions sous les boutons.
 */
export default function QuoteCard({ k, n, line, al, son, title, artist, vote, explique, video, children }) {
  const { dispatch } = useApp();
  return (
    <article className={taille(line)}>
      <div className="qc-top">
        <span className="qc-mark" aria-hidden="true">
          “
        </span>
        {video ? (
          <span className="qc-vid">
            <Icon n="p" fill size={10} />
            Vidéo
          </span>
        ) : null}
        {n ? (
          <span className="qc-rank">
            <span className="sr-only">Rang </span>#{n}
          </span>
        ) : null}
      </div>
      <button
        className="qc-open"
        onClick={() => dispatch({ type: 'sty', k })}
        aria-label={`Créer un visuel de « ${line} »`}
      >
        <span className="qc-q">{line}</span>
      </button>
      <div className="qc-src">
        {al && AL[al] ? (
          <Cover a={al} alt={false} className="qc-cv" />
        ) : (
          <span className="qc-cv qc-vide" aria-hidden="true">
            <Icon n="qt" size={16} />
          </span>
        )}
        <p className="min-w-0">
          <b>{title}</b>
          <span>{son ? <ArtistLinks id={son} /> : <ArtistLink name={artist} />}</span>
        </p>
      </div>
      <div className="qc-act">
        {vote}
        <button className="sb" onClick={() => dispatch({ type: 'openDr', k })}>
          <Icon n={explique ? 'e' : 'pl'} size={15} />
          {explique ? 'Explication' : 'Expliquer'}
        </button>
        <ShareButton punchline={k} className="sb qc-sh" size={15} />
      </div>
      {children}
    </article>
  );
}
