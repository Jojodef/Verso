/* Nom d'artiste cliquable : ouvre sa page. Sans page connue, le nom reste du texte simple.
   À ne pas mettre dans un autre bouton (un bouton dans un bouton n'est pas valide) : voir la liste des endroits dans CLAUDE.md. */
import { Fragment } from 'react';
import { artistNamesOf } from '../data/index.js';
import { sep } from '../lib/names.js';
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

/** Tous les artistes d'un album ou d'un son, chacun avec son lien : « A & B ». */
export function ArtistLinks({ id }) {
  const names = artistNamesOf(id);
  return names.map((n, i) => (
    <Fragment key={n}>
      {sep(i, names.length)}
      <ArtistLink name={n} />
    </Fragment>
  ));
}
