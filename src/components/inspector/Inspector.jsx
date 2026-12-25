/* La fenêtre d'inspection 3D (`st.vi`). Seul ce cadre est chargé avec le site : la scène, sa feuille et les labels
   arrivent à la première ouverture. */
import { useEffect, useState } from 'react';
import { AL } from '../../data/index.js';
import { useApp } from '../../store/AppContext.jsx';
import { FormModal } from '../overlays/forms.jsx';

function Missing() {
  const { dispatch } = useApp();
  return (
    <div className="p-6 text-center text-sm">
      <p role="alert">L’inspecteur ne s’est pas chargé : vérifie ta connexion, puis recharge la page.</p>
      <button type="button" className="chip mt-3" data-close onClick={() => dispatch({ type: 'vix' })}>
        Fermer
      </button>
    </div>
  );
}

/* Chargée à la main plutôt qu'avec lazy() : React retiendrait la scène 300 ms derrière « Chargement… » à la première
   ouverture, même déjà arrivée. */
let Scene = null;
/* `await` dans un `try` : la feuille de style qui manque doit aussi mener au message, pas rester sur « Chargement… » */
const load = async () => {
  try {
    Scene = (await import('./VinylInspector3D.jsx')).default;
  } catch {
    Scene = Missing;
  }
};

export default function Inspector() {
  const { st, dispatch } = useApp();
  const v = st.vi;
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
        <Scene key={v.al} al={v.al} s={v.s} keep={v.keep} deck={v.deck} />
      ) : (
        <p className="mut text-sm" role="status">
          Chargement…
        </p>
      )}
    </FormModal>
  );
}
