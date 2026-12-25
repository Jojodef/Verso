/* Barre d'onglets fixée en bas d'écran, sur téléphone seulement (tabbar.css). Hors de l'en-tête : son flou de fond en
   ferait le repère des éléments fixes, et la barre ne tiendrait plus au bas de l'écran. */
import { useApp } from '../store/AppContext.jsx';
import { useNav } from '../store/useNav.js';
import { NAV, navOn } from './nav.js';
import Icon from './ui/Icon.jsx';

export default function TabBar() {
  const { st } = useApp();
  const nav = useNav();
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {NAV.map(([v, label, icon]) => {
        const on = navOn(st, v);
        return (
          <button key={v} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => nav({ v })}>
            <span>
              <Icon n={icon} size={21} />
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
