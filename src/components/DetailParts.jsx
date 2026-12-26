/* Pièces communes des fiches album / EP / single et son : en-tête (pochette + vinyle certifié), statistiques,
   barre « Ta note ». Albums, EP et sons passent tous par ici : un changement s'applique partout. Styles : detail.css. */
import { Fragment } from 'react';
import { note } from '../lib/format.js';
import { CERTIFS, CERT_HUE, certOf } from '../lib/certif.js';
import { CertDisc } from './Certification.jsx';
import { useApp } from '../store/AppContext.jsx';
import Acts from './ui/Acts.jsx';
import Icon from './ui/Icon.jsx';
import { Cover } from './ui/Media.jsx';
import MaDate from './ui/NoteDate.jsx';
import { RateRow, Vin } from './ui/Vinyl.jsx';
import ShareButton from './ui/ShareButton.jsx';

/**
 * En-tête : pochette `cover` (identifiant d'album), nue, avec derrière le vinyle de sa certification (comme sur
 * l'accueil) ; la certification et « Favori » sont écrits dans le texte (`CertTag`, `FavTag`). Le halo prend
 * `--album-accent` (voir lib/accent.js). `children` : titre et métadonnées.
 * `footer` : bloc sous la pochette et le titre, sur toute la largeur (statistiques).
 * `press` : gestionnaires d'appui long à poser sur la pochette (fiche album : inspecteur 3D).
 */
export function DetailHero({ cover, cert, children, footer, press }) {
  const t = certOf(cert);
  return (
    <section className="dh alh">
      {/* halo : couleur de la pochette, et celle de la certification si elle existe */}
      <div className="dh-halo" style={t ? { '--halo2': CERT_HUE[t] } : undefined} aria-hidden="true" />
      <div className={press ? 'dh-cover tlc lp' : 'dh-cover tlc'} {...press}>
        <CertDisc c={cert} />
        <Cover a={cover} />
      </div>
      <div className="dh-body">{children}</div>
      {footer ? <div className="dh-foot">{footer}</div> : null}
    </section>
  );
}

/** Titre d'une fiche. Trop long pour sa ligne, « RECHERCHE&DESTRUCTION » passe à la suite après le « & », pas au milieu d'un mot. */
export const DetailTitle = ({ t }) => (
  <h1 className="dp">
    {t.split(/(?<=&)/).map((x, i) => (
      <Fragment key={i}>
        {i ? <wbr /> : null}
        {x}
      </Fragment>
    ))}
  </h1>
);

/** Certification dans la ligne d'infos, à la couleur du vinyle (ex. « · 2× DIAMANT ») ; rien sans certification. */
export function CertTag({ c }) {
  const t = certOf(c);
  return t ? (
    <>
      {' · '}
      <span className="ctag" style={{ '--hue': CERT_HUE[t] }}>
        {CERTIFS[t]}
      </span>
    </>
  ) : null;
}

/** Repère « Favori » dans la dernière ligne d'infos. Sa place est gardée quand il est caché : la page ne saute pas quand
 * on appuie sur le cœur, juste en dessous. */
export const FavTag = ({ on }) => <span className={on ? 'favtag' : 'favtag invisible'}>Favori</span>;

/** Mini-cartes de statistiques : la note moyenne en grand, le nombre de notes, puis `items` = [[libellé, valeur, invite], …].
 * À zéro, une invitation remplace le chiffre : `invite` = [texte du bouton, action], `first` pour le nombre de notes. */
export function DetailStats({ v, n, first, items }) {
  const fr = x => Number(x).toLocaleString('fr-FR');
  // une pastille par carte, aux couleurs de la charte : ivoire, brique, ambre clair
  const TONES = ['iv', 'br', 'am'];
  return (
    <dl className="dstats" style={{ '--n': items.length + 1 }}>
      <div className="dst main t-or">
        <dt>
          <i className="dot" aria-hidden="true" />
          Note moyenne
        </dt>
        <dd>
          <b className="num big">{note(v)}</b>
          <span className="mut meta text-sm">sur 5</span>
          <Vin v={v} z="1.15rem" />
        </dd>
      </div>
      {[['Notes', n], ...items].map(([label, value, invite], i) => (
        <div className={'dst t-' + TONES[i % TONES.length]} key={label}>
          <dt>
            <i className="dot" aria-hidden="true" />
            {label}
          </dt>
          <dd>
            {value || !(invite || (first && !i)) ? (
              <b className="num">{fr(value)}</b>
            ) : invite ? (
              <button className="lnk text-sm" onClick={invite[1]}>
                {invite[0]}
              </button>
            ) : (
              <span className="mut text-sm">{first}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Barre « Ta note » en verre fumé. Pour un son, « + Avis » ouvre la fenêtre de notation (celle de la tracklist). */
export function RateBar({ k, m }) {
  const { st, dispatch } = useApp();
  const song = k[0] === 's',
    review = !!st.sr[k]?.text;
  return (
    <section className="rbar" aria-label="Ta note">
      <div>
        <p className="mb-1 font-semibold">Ta note</p>
        <RateRow k={k} z="2.6rem">
          {song ? (
            <button className="sb" onClick={() => dispatch({ type: 'rvo', s: k.slice(2) })} aria-haspopup="dialog">
              <Icon n={review ? 'c' : 'pl'} size={13} />
              {review ? 'Modifier mon avis' : 'Avis'}
            </button>
          ) : null}
          {st.r[k] || review ? (
            <ShareButton
              avis={{ k, u: st.me, v: st.r[k] || 0, text: st.sr[k]?.text }}
              className="sb"
              size={13}
              label="Partager"
            />
          ) : null}
        </RateRow>
        <MaDate k={k} className="mt-1 block text-xs" />
        <p className="mut mt-1 text-xs">Touche la moitié gauche d’un vinyle pour un demi-point.</p>
      </div>
      <div className="rbar-a">
        <Acts k={k} m={m} />
      </div>
    </section>
  );
}
