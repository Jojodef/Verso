/* Nom d'artiste cliquable : ouvre sa page. Sans page connue, le nom reste du texte simple.
   À ne pas mettre dans un autre bouton (un bouton dans un bouton n'est pas valide) : voir la liste des endroits dans CLAUDE.md. */
import { artistId } from '../store/artists.js';
import { useNav } from '../store/useNav.js';

export default function ArtistLink({ name, className = '' }) {
  const nav = useNav();
  const id = artistId(name);
  if (!id) return name;
  return (
    <button className={'alk ' + className} onClick={() => nav({ v: 'ar', ar: id })} title={'Voir la page de ' + name}>
      {name}
    </button>
  );
}
