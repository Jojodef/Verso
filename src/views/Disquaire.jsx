/* Disquaire : le Studio d'écoute, et le choix de ce qu'on y expose (la vitrine choisie, les favoris, les écoutés, la
   liste d'envies ou les mieux notés). Ce choix n'est pas gardé entre deux visites. */
import { useApp } from '../store/AppContext.jsx';
import { SHELVES_OF } from '../store/studio.js';
import ScrollTabs from '../components/ScrollTabs.jsx';
import Studio from '../components/studio/Studio.jsx';

export default function Disquaire() {
  const { st, dispatch } = useApp();
  return (
    <Studio
      head={
        <>
          <h1 className="dp text-3xl sm:text-5xl">Disquaire</h1>
          <ScrollTabs
            tabs={SHELVES_OF}
            current={st.dq}
            onPick={dq => dq !== st.dq && dispatch({ type: 'set', patch: { dq, deck: null } })}
            label="Ce que la pièce expose"
          />
        </>
      }
    />
  );
}
