import { useEffect, useRef } from 'react';

/**
 * Focus d'une fenêtre : à l'ouverture le focus va sur le premier élément [data-close] ;
 * à la fermeture il revient à l'élément qui l'avait. Renvoie la ref à poser sur la fenêtre.
 */
export function useModalFocus(open) {
  const ref = useRef(null);
  const opener = useRef(null);
  const was = useRef(false);
  useEffect(() => {
    if (open && !was.current) {
      opener.current = document.activeElement;
      ref.current?.querySelector('[data-close]')?.focus();
    }
    if (!open && was.current && opener.current && document.contains(opener.current)) opener.current.focus();
    was.current = open;
  }, [open]);
  return ref;
}
