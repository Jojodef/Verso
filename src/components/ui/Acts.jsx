import { useApp } from '../../store/AppContext.jsx';
import Icon from './Icon.jsx';

const AB = {
  f: ['h', 'Ajouter aux favoris', 'Dans mes favoris'],
  l: ['ca', 'Marquer écouté', 'Écouté'],
  q: ['pl', 'Ajouter à ma liste', 'Dans ma liste'],
  n: ['hg', 'À noter', 'À noter'],
};

/** Boutons favori / écouté / liste / « À noter » d'un album ou d'un son. m = lettres voulues, ex. « fq » ou « flqn ». */
export default function Acts({ k, m }) {
  const { st, dispatch } = useApp();
  return (
    <div className="flex flex-wrap gap-3">
      {[...m].map(a => {
        const on = !!st[a][k];
        if (a === 'n' && !on && st.r[k]) return null; // déjà noté : il n'y a plus rien à mettre de côté
        return (
          <button
            key={a}
            data-a={a}
            className={'ab' + (on ? ' on' : '')}
            onClick={() => dispatch({ type: 'tg', m: a, key: k })}
            aria-pressed={on}
          >
            <Icon n={AB[a][0]} fill={on} />
            {AB[a][on ? 2 : 1]}
          </button>
        );
      })}
    </div>
  );
}
