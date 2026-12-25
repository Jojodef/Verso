import { useCallback, useEffect, useState } from 'react';
import { useApp } from './AppContext.jsx';
import { usePlayer } from './PlayerContext.jsx';

/** Sursis d'un son qu'on vient de noter (ms) ; l'effacement de sa carte (.tl.part) tient dedans. */
const LINGER = 700;
/** Au-delà (ms), les cartes s'affichent sans les notes : une lecture bloquée ne doit pas laisser la rangée vide. */
const ATTENTE_MAX = 10000;

/**
 * Pour les « Sons » à noter (ou les albums, `kind` = 'a', sous le filtre « Pas noté ») : `hidden(id)` dit si ce titre, noté,
 * doit en sortir. Celui qu'on vient de noter ici reste un instant
 * (`leaving`) : on voit sa note, et un deuxième appui ne tombe pas sur la carte suivante.
 * `attente` : une session est ouverte mais ses notes ne sont pas encore lues, on ne sait pas quoi cacher.
 */
export function useHideRated(kind = 's') {
  const { st } = useApp();
  const last = st.fx; // la dernière note posée : un nouvel objet à chaque fois, null après une navigation
  const [seen, setSeen] = useState(last); // la dernière dont le sursis est fini
  useEffect(() => {
    if (!last || last === seen) return;
    const t = setTimeout(() => setSeen(last), LINGER);
    return () => clearTimeout(t);
  }, [last, seen]);
  const lecture = !st.user && st.cpt === 'lecture';
  const [trop, setTrop] = useState(false);
  useEffect(() => {
    if (!lecture) return;
    const t = setTimeout(() => setTrop(true), ATTENTE_MAX);
    return () => {
      clearTimeout(t);
      setTrop(false);
    };
  }, [lecture]);
  // stables tant que les notes ne bougent pas : les listes filtrées avec `hidden` ne se recalculent pas pour rien
  const leaving = useCallback(
    id => !!st.r[kind + ':' + id] && !!last && last !== seen && last.key === kind + ':' + id,
    [st.r, last, seen, kind]
  );
  // un son qu'on note pendant qu'on l'écoute reste là tant que l'extrait joue : sa ligne porte le bouton pause
  const { p } = usePlayer();
  const playing = kind === 's' && p.on ? p.s : null;
  const hidden = useCallback(
    id => !!st.r[kind + ':' + id] && !leaving(id) && id !== playing,
    [st.r, leaving, kind, playing]
  );
  return { hidden, leaving, attente: lecture && !trop };
}
