import { useEffect, useRef, useState } from 'react';

/**
 * Longue liste montée par paquets : `n` éléments à afficher, `plus()` en ajoute un paquet, `repere` se pose sous la liste
 * et le fait tout seul quand il approche de l'écran. `cle` change (autre liste) : on repart du premier paquet.
 */
export function useProgressive(total, cle, pas = 24) {
  const [etat, setEtat] = useState({ cle, n: pas });
  if (etat.cle !== cle) setEtat({ cle, n: pas });
  const n = etat.cle === cle ? etat.n : pas;
  const repere = useRef(null);
  useEffect(() => {
    const el = repere.current;
    if (!el || !window.IntersectionObserver) return;
    // un nouvel observateur à chaque paquet : il redit tout de suite si le repère est encore proche
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setEtat({ cle, n: n + pas }), {
      rootMargin: '900px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [n, total, cle, pas]);
  return { n, repere, plus: () => setEtat({ cle, n: n + pas }) };
}
