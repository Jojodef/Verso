/* La fenêtre d'inspection 3D (`st.vi`). Seul ce cadre est chargé avec le site : la scène, sa feuille et les labels
   arrivent à la première ouverture. */
import { useEffect, useLayoutEffect, useState } from 'react';
import { AL } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { FormModal } from '../overlays/forms.jsx';

const Missing = () => (
  <p className="p-6 text-center text-sm" role="alert">
    L’inspecteur ne s’est pas chargé : vérifie ta connexion, puis recharge la page.
  </p>
);

/* Chargée à la main plutôt qu'avec lazy() : React retiendrait la scène 300 ms derrière « Chargement… » à la première
   ouverture, même déjà arrivée. */
let Scene = null;
const load = () =>
  import('./VinylInspector3D.jsx').then(
    m => (Scene = m.default),
    () => (Scene = Missing)
  );

/* Ouverte au milieu d'un appui long, la fenêtre reçoit le clic du doigt qui se lève, là où il se trouve : il pourrait la
   refermer ou toucher un bouton. On n'accepte que les clics d'un doigt posé depuis l'ouverture (et ceux du clavier). */
function useIgnoreReleaseClick(open) {
  useLayoutEffect(() => {
    if (!open) return;
    let pressed = false;
    const down = () => (pressed = true);
    const click = e => {
      if (pressed || !e.detail) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('click', click, true);
    };
  }, [open]);
}

export default function Inspector() {
  const { st, dispatch } = useApp();
  const v = st.vi;
  useIgnoreReleaseClick(!!v);
  const [, loaded] = useState(!!Scene);
  useEffect(() => {
    if (v && !Scene) load().then(() => loaded(true));
  }, [v]);
  return (
    <FormModal
      id="vxm"
      open={!!v}
      label={v ? `Inspecter « ${AL[v.al].t} »` : 'Inspecteur'}
      onBackdrop={() => dispatch({ type: 'vix' })}
    >
      {!v ? null : Scene ? (
        <Scene key={v.al} al={v.al} s={v.s} keep={v.keep} />
      ) : (
        <p className="mut text-sm" role="status">
          Chargement…
        </p>
      )}
    </FormModal>
  );
}
