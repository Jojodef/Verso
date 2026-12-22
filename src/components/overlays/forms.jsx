/* Pièces communes aux formulaires en fenêtre : cadre, champ avec compteur, message d'erreur, étape aperçu. */
import { useEffect, useRef } from 'react';
import Icon from '../ui/Icon.jsx';
import { useModalFocus } from './useModalFocus.js';

/**
 * Cadre d'une fenêtre à formulaire. Un clic à côté ne la ferme pas (on perdrait le texte saisi) :
 * on ferme avec la croix, Échap ou « Annuler ». `onBackdrop` : fermeture au clic à côté, pour les formulaires courts.
 */
export function FormModal({ id, open, label, children, onBackdrop }) {
  const ref = useModalFocus(open);
  const down = useRef(false); // le clic doit commencer ET finir hors de la boîte (pas une sélection de texte qui déborde)
  return (
    <div
      id={id}
      ref={ref}
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      hidden={!open}
      onMouseDown={onBackdrop ? e => (down.current = e.target === e.currentTarget) : undefined}
      onClick={onBackdrop ? e => down.current && e.target === e.currentTarget && onBackdrop() : undefined}
    >
      {open ? children : null}
    </div>
  );
}

/** Corps de la fenêtre : titre, croix de fermeture, contenu. Remonte en haut et annonce le titre à chaque changement d'étape. */
export function FormBox({ title, intro, step, onClose, children }) {
  const box = useRef(null);
  const head = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (box.current?.parentElement) box.current.parentElement.scrollTop = 0;
    head.current?.focus();
  }, [step]);
  return (
    <div ref={box} className="sbx pn" style={{ width: 'min(30rem, 100%)' }}>
      <button className="vb x" data-close onClick={onClose} aria-label="Fermer">
        <Icon n="x" />
      </button>
      <h2 ref={head} tabIndex={-1} className="dp pr-10 text-2xl outline-none">
        {title}
      </h2>
      {intro ? <p className="mut text-sm">{intro}</p> : null}
      {children}
    </div>
  );
}

/** Étiquette + compteur de caractères + aide ; l'enfant est le champ (avec le même id). */
export function Field({ id, label, count, max, hint, children }) {
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {max ? (
          <span className="mut meta text-xs" aria-hidden="true">
            {count}/{max}
          </span>
        ) : null}
      </div>
      <div className="mt-1">{children}</div>
      {hint ? (
        <p id={id + '-h'} className="mut mt-1 text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Err({ children }) {
  return children ? (
    <p className="mt-3 text-sm" style={{ color: 'var(--err)' }} role="alert">
      {children}
    </p>
  ) : null;
}

/** Bandeau « Aperçu » au-dessus de ce qui sera enregistré. */
export function PreviewNote({ children }) {
  return (
    <p className="xpl mt-4">
      <b>Aperçu.</b> {children}
    </p>
  );
}
