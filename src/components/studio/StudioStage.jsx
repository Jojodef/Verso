/* Ce qui montre la pièce : la scène 3D (three.js, chargée seulement ici), ou la pièce dessinée si le navigateur n'a pas
   WebGL, si le morceau ne se charge pas (hors ligne) ou si la carte graphique lâche deux fois. Les deux prennent les mêmes
   props. */
import { useEffect, useState } from 'react';

let World = null, // gardés d'une visite à l'autre : la pièce revient tout de suite
  Room = null,
  plain = null, // vrai : pas de 3D sur cet appareil
  lost = 0; // quand la carte graphique a lâché pour la dernière fois

const webgl = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // une page n'a droit qu'à quelques contextes
    return !!gl;
  } catch {
    return false;
  }
};

function Missing({ theme }) {
  return (
    <div className="st-room st-wait" data-room={theme} role="alert">
      <p>La pièce ne s’est pas chargée : vérifie ta connexion, puis recharge la page.</p>
    </div>
  );
}

/** Le composant à montrer. Une panne de réseau ne condamne pas la 3D : on la redemande à la visite suivante. */
async function load(drawn) {
  plain ??= !webgl();
  if (!plain && !drawn)
    try {
      return (World ||= (await import('../../world/World3D.jsx')).default);
    } catch {
      /* la pièce dessinée, en attendant */
    }
  try {
    return (Room ||= (await import('./StudioRoom.jsx')).default);
  } catch {
    return Missing;
  }
}

export default function StudioStage(props) {
  const [{ Show, n }, set] = useState({ Show: plain ? Room : World, n: 0 });
  const [drawn, setDrawn] = useState(false); // la 3D vient de lâcher deux fois
  useEffect(() => {
    let here = true;
    load(drawn).then(C => here && set(x => ({ ...x, Show: C })));
    return () => {
      here = false;
    };
  }, [drawn]);
  if (!Show)
    return (
      <div className="st-room st-wait" data-room={props.theme} role="status">
        <p>La pièce s’installe…</p>
      </div>
    );
  return (
    <Show
      key={n}
      {...props}
      // un téléphone reprend parfois sa mémoire graphique en arrière-plan : on remonte la scène une fois avant d'y renoncer
      onFail={() => {
        const again = Date.now() - lost < 20000;
        lost = Date.now();
        if (again) setDrawn(true);
        else set(x => ({ ...x, n: x.n + 1 }));
      }}
    />
  );
}
