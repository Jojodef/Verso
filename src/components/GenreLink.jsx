/* Puce de genre cliquable : mène à la page du genre (store/genres.js). Jamais dans un autre bouton. */
import { genreSlug } from '../store/genres.js';
import { useNav } from '../store/useNav.js';

export default function GenreLink({ nom, className = 'chip glk' }) {
  const nav = useNav();
  return (
    <button type="button" className={className} onClick={() => nav({ v: 'gn', gn: genreSlug(nom) })}>
      {nom}
    </button>
  );
}
