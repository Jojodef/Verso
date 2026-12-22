import { useApp } from '../../store/AppContext.jsx';
import Icon from './Icon.jsx';

const AB = {
  f: ['h', 'Ajouter aux favoris', 'Dans mes favoris'],
  l: ['ca', 'Marquer écouté', 'Écouté'],
  q: ['pl', 'Ajouter à ma liste', 'Dans ma liste'],
};

/** Boutons favori / écouté / liste d'un album ou d'un son. m = lettres voulues, ex. « fq » ou « flq ». */
export default function Acts({ k, m }) {
  const { st, dispatch } = useApp();
  return (
    <div className="flex flex-wrap gap-3">
      {[...m].map(a => {
        const on = !!st[a][k];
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
