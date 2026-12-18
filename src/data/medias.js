/* Médias des sons : un clip YouTube (youtubeUrl) et/ou un inédit ou une exclu SoundCloud (soundcloudUrl).
   Clé = identifiant du son : 's1'… pour le catalogue fictif (songs.js), ou pour un son recensé « r » + les 8 premiers
   caractères du mbid de l'album + « t » + le numéro de piste (cherche le titre dans src/data/recense.js : la clé de
   l'objet SR est l'identifiant). Les deux champs sont facultatifs ; on peut aussi les écrire directement dans l'objet
   du son. Ils sont relus et vérifiés par src/lib/media.js : une adresse invalide est ignorée.

   Formats acceptés :
     youtubeUrl    https://www.youtube.com/watch?v=XXXXXXXXXXX · https://youtu.be/XXXXXXXXXXX · …/embed/… · …/shorts/…
     soundcloudUrl https://soundcloud.com/artiste/titre (page d'un titre, pas d'une playlist) · https://on.soundcloud.com/…

   Mets ici uniquement des liens officiels (la chaîne ou le compte de l'artiste ou de son label).
*/
export const MEDIAS = {
  /* ===== TEST TECHNIQUE (à retirer) : liens de test posés sur des sons FICTIFS pour essayer le panneau d'écoute.
     Ces vidéos / titres n'ont rien à voir avec les sons fictifs ci-dessous, et le SoundCloud est un upload tiers. ===== */
  s1: { youtubeUrl: 'https://youtu.be/twdNBF0EkbA' }, // « Minuit Béton » : clip seul
  s2: { soundcloudUrl: 'https://soundcloud.com/joachim-kulig/werenoi-ceinture-h-exclu-1' }, // « Cendres d’été » : exclu seule
  s8: {
    // « Péage » : les deux (pour essayer le passage de l'un à l'autre)
    youtubeUrl: 'https://youtu.be/twdNBF0EkbA',
    soundcloudUrl: 'https://soundcloud.com/joachim-kulig/werenoi-ceinture-h-exclu-1',
  },
};
