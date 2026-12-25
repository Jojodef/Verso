/* Une pochette touchée ressort de l'étagère avant que l'inspecteur s'ouvre. */
import { useEffect, useRef, useState } from 'react';

const POP = 230; // ms : durée de st-pop (studio.css) ; la 3D suit le même temps

/** [l'emplacement en train de ressortir, ouvrir(i)]. Avec « réduire les animations », l'inspecteur s'ouvre tout de suite.
    `shown` : les disques exposés ; s'ils changent avant l'ouverture, on n'ouvre pas sur l'ancien. */
export function usePop(open, inspecting, shown) {
  const [pop, setPop] = useState(null);
  const timer = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      timer.current = 0;
      setPop(null);
    },
    [shown]
  );
  // la fenêtre refermée, la pochette reprend sa place
  useEffect(() => {
    if (!inspecting) setPop(null);
  }, [inspecting]);
  return [
    pop,
    i => {
      if (timer.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return open(i);
      setPop(i);
      timer.current = setTimeout(() => {
        timer.current = 0;
        open(i);
      }, POP);
    },
  ];
}
