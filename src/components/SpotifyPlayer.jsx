/* Lecteur Spotify intégré (iframe officielle) des fiches d'album des artistes recensés.
   - Rien de Spotify n'est chargé avant le clic : Spotify dépose des cookies dès que son lecteur est affiché.
   - On n'ajoute rien par-dessus et on ne modifie pas le lecteur (conditions d'utilisation des widgets Spotify).
   - `sp` vient de src/data/recense.js (identifiants récupérés dans MusicBrainz) ; on revérifie sa forme avant de bâtir l'adresse. */
import { useState } from 'react';

const KINDS = { album: 'cet album', artist: 'cet artiste' };
const ID = /^[A-Za-z0-9]{22}$/;

export default function SpotifyPlayer({ sp, title, artist }) {
  const [on, setOn] = useState(false);
  if (!sp || !KINDS[sp.k] || !ID.test(sp.id)) return null;
  const what = sp.k === 'album' ? `l’album ${title}` : `${artist}`;
  return (
    <section className="pn rc mt-6" aria-label="Écouter sur Spotify">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="bdg">Réel · prototype</span>
        Écouter sur Spotify
        <span className="mut text-xs font-normal">{sp.k === 'album' ? 'Cet album' : `Titres de ${artist}`}</span>
      </p>
      {on ? (
        <iframe
          className="mt-3 block w-full max-w-[34rem]"
          style={{ borderRadius: 12, border: 0, colorScheme: 'normal' }}
          src={`https://open.spotify.com/embed/${sp.k}/${sp.id}`}
          width="100%"
          height="352"
          title={`Lecteur Spotify : ${what}`}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="btn s" onClick={() => setOn(true)}>
            Charger le lecteur Spotify
          </button>
          <p className="mut max-w-xl text-xs">
            Le lecteur est fourni par Spotify. Quand tu le charges, Spotify peut déposer des cookies sur ton navigateur
            et, si tu y es connecté, te laisse écouter {what} en entier. Sinon, tu entends un extrait.
          </p>
        </div>
      )}
    </section>
  );
}
