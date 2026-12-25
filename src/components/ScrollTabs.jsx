/* Barre d'onglets qui défile de côté quand ils ne tiennent pas : un fondu marque le bord où il en reste, et l'onglet choisi
   est toujours ramené en entier. Styles : `.ptabs` dans tracks-profile.css. */
import { useEffect, useRef, useState } from 'react';

/** tabs : [[clé, nom], …] */
export default function ScrollTabs({ tabs, current, onPick, label }) {
  const ref = useRef(null);
  const [more, setMore] = useState({ l: false, r: false });
  useEffect(() => {
    const el = ref.current;
    const read = () => {
      const l = el.scrollLeft > 1,
        r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setMore(m => (m.l === l && m.r === r ? m : { l, r }));
    };
    read();
    el.addEventListener('scroll', read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', read);
      ro.disconnect();
    };
  }, []);
  // sans scrollIntoView : il ferait aussi défiler la page
  useEffect(() => {
    const el = ref.current,
      tab = el.querySelector('[aria-selected="true"]');
    if (!tab) return;
    const box = el.getBoundingClientRect(),
      b = tab.getBoundingClientRect(),
      room = parseFloat(getComputedStyle(el).getPropertyValue('--fade')) || 0;
    if (b.left < box.left + room) el.scrollLeft -= box.left + room - b.left;
    else if (b.right > box.right - room) el.scrollLeft += b.right - box.right + room;
  }, [current]);
  return (
    <div
      ref={ref}
      className={'ptabs' + (more.l ? ' more-l' : '') + (more.r ? ' more-r' : '')}
      role="tablist"
      aria-label={label}
    >
      {tabs.map(([k, t]) => (
        <button
          key={k}
          className={'tab' + (current === k ? ' on' : '')}
          role="tab"
          aria-selected={current === k}
          onClick={() => onPick(k)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
