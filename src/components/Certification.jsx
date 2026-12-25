import { certOf } from '../lib/certif.js';

/** Disque vinyle qui dépasse à droite de la pochette. À poser dans un `.tlc` (pochette carrée). Toujours rendu :
 *  « none » donne le vinyle noir classique. Décoratif. */
export function CertDisc({ c }) {
  const t = certOf(c) || 'none';
  return (
    <>
      {t === 'double-platine' || t === 'triple-platine' ? (
        <span className="cdisc cdisc-back c-platine" aria-hidden="true" />
      ) : null}
      <span className={'cdisc c-' + t} aria-hidden="true" />
    </>
  );
}
