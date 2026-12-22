/* Pièces communes des fiches album / EP / single et son : en-tête (pochette + vinyle certifié), statistiques,
   barre « Ta note ». Albums, EP et sons passent tous par ici : un changement s'applique partout. Styles : detail.css. */
import { note } from '../lib/format.js';
import { CERTIFS, CERT_HUE, certOf } from '../lib/certif.js';
import { CertBadge, CertDisc } from './Certification.jsx';
import Acts from './ui/Acts.jsx';
import { Cover } from './ui/Media.jsx';
import { RateRow, Vin } from './ui/Vinyl.jsx';

/**
 * En-tête : pochette `cover` (identifiant d'album) avec, derrière, le vinyle de sa certification (comme sur l'accueil)
 * et le badge en haut à gauche. Le halo prend `--album-accent` (voir lib/accent.js). `children` : titre et métadonnées.
 * `footer` : bloc sous la pochette et le titre, sur toute la largeur (statistiques).
 */
export function DetailHero({ cover, cert, fav, children, footer }) {
  const t = certOf(cert);
  return (
    <section className="dh alh">
      {/* halo : couleur de la pochette, et celle de la certification si elle existe */}
      <div className="dh-halo" style={t ? { '--halo2': CERT_HUE[t] } : undefined} aria-hidden="true" />
      <div className="dh-cover tlc">
        <CertDisc c={cert} />
        <Cover a={cover} />
        <CertBadge c={cert} />
        {fav ? <span className="sticker">Favori</span> : null}
      </div>
      <div className="dh-body">{children}</div>
      {footer ? <div className="dh-foot">{footer}</div> : null}
    </section>
  );
}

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

/** Mini-cartes de statistiques : la note moyenne en grand, le nombre de notes, puis `items` = [[libellé, valeur], …]. */
export function DetailStats({ v, n, items }) {
  const fr = x => Number(x).toLocaleString('fr-FR');
  // une pastille de couleur par carte (teintes des feutres du site)
  const TONES = ['sk', 'mi', 'pe', 'sk'];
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
      {[['Notes', n], ...items].map(([label, value], i) => (
        <div className={'dst t-' + TONES[i % TONES.length]} key={label}>
          <dt>
            <i className="dot" aria-hidden="true" />
            {label}
          </dt>
          <dd>
            <b className="num">{fr(value)}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Barre « Ta note » en verre fumé, posée à cheval sur la limite entre l'en-tête et le contenu. */
export function RateBar({ k, m }) {
  return (
    <section className="rbar" aria-label="Ta note">
      <div>
        <p className="mb-1 font-semibold">Ta note</p>
        <RateRow k={k} z="2.6rem" />
        <p className="mut mt-1 text-xs">Touche la moitié gauche d’un vinyle pour un demi-point.</p>
      </div>
      <div className="rbar-a">
        <Acts k={k} m={m} />
      </div>
    </section>
  );
}
