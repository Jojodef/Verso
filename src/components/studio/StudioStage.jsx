/* Ce qui montre la pièce : la scène 3D (three.js, chargée seulement ici), ou la pièce dessinée si le navigateur n'a pas
   WebGL, si le morceau ne se charge pas (hors ligne) ou si la carte graphique lâche. Les deux prennent les mêmes props. */
import { useEffect, useState } from 'react';

const loaded = {}; // gardés d'une visite à l'autre : la pièce revient tout de suite

const webgl = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // une page n'a droit qu'à quelques contextes
    return !!gl;
  } catch {
    return false;
  }
};
let plain = null; // vrai : pas de 3D sur cet appareil

async function load() {
  plain ??= !webgl();
  if (!plain && !loaded.world)
    try {
      loaded.world = (await import('../../world/World3D.jsx')).default;
    } catch {
      plain = true;
    }
  if (plain && !loaded.room)
    try {
      loaded.room = (await import('./StudioRoom.jsx')).default;
    } catch {
      loaded.room = Missing;
      plain = null; // on réessaiera la 3D à la prochaine visite
    }
}
const ready = () => (plain ? loaded.room : loaded.world) || null;

function Missing({ theme }) {
  return (
    <div className="st-room st-wait" data-room={theme} role="alert">
      <p>La pièce ne s’est pas chargée : vérifie ta connexion, puis recharge la page.</p>
    </div>
  );
}

export default function StudioStage(props) {
  const [, show] = useState(0);
  const again = () => load().then(() => show(n => n + 1));
  useEffect(() => {
    if (!ready()) again();
  }, []);
  const Room = ready() || (loaded.room === Missing ? Missing : null);
  if (!Room)
    return (
      <div className="st-room st-wait" data-room={props.theme} role="status">
        <p>La pièce s’installe…</p>
      </div>
    );
  return (
    <Room
      {...props}
      onFail={() => {
        plain = true;
        again();
      }}
    />
  );
}
