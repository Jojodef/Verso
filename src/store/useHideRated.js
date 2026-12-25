import { useEffect, useState } from 'react';
import { useApp } from './AppContext.jsx';

/** Sursis d'un son qu'on vient de noter (ms) ; l'effacement de sa carte (.tl.part) tient dedans. */
const LINGER = 700;
/** Au-delà (ms), les cartes s'affichent sans les notes : une lecture bloquée ne doit pas laisser la rangée vide. */
const ATTENTE_MAX = 10000;

/**
 * Pour « Sons à noter » : `hidden(id)` dit si ce son, noté, doit en sortir. Celui qu'on vient de noter ici reste un instant
 * (`leaving`) : on voit sa note, et un deuxième appui ne tombe pas sur la carte suivante.
 * `attente` : une session est ouverte mais ses notes ne sont pas encore lues, on ne sait pas quoi cacher.
 */
export function useHideRated() {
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
  const rated = id => !!st.r['s:' + id];
  const leaving = id => rated(id) && !!last && last !== seen && last.key === 's:' + id;
  return { hidden: id => rated(id) && !leaving(id), leaving, attente: lecture && !trop };
}
