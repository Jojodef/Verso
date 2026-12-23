/* Médias des sons : un clip YouTube (youtubeUrl) et/ou un inédit ou une exclu SoundCloud (soundcloudUrl).
   Clé = identifiant du son : 's1'… pour le catalogue fictif (songs.js), ou pour un son recensé « r » + les 8 premiers
   caractères du mbid de l'album + « - » + les 8 premiers du mbid de l'enregistrement (cherche le titre dans src/data/recense.js : la clé de
   l'objet SR est l'identifiant). Les deux champs sont facultatifs ; on peut aussi les écrire directement dans l'objet
   du son. Ils sont relus et vérifiés par src/lib/media.js : une adresse invalide est ignorée.

   Formats acceptés :
     youtubeUrl    https://www.youtube.com/watch?v=XXXXXXXXXXX · https://youtu.be/XXXXXXXXXXX · …/embed/… · …/shorts/…
     soundcloudUrl https://soundcloud.com/artiste/titre (page d'un titre, pas d'une playlist) · https://on.soundcloud.com/…

   Mets ici uniquement des liens officiels (la chaîne ou le compte de l'artiste ou de son label).

   audioQuery (facultatif) : l'orthographe du titre / de l'artiste / de l'album telle qu'elle est chez Deezer (ou iTunes), quand elle
   diffère de celle de Verso (MusicBrainz). Elle sert à chercher l'extrait de 30 s ET à vérifier le résultat ; le titre
   affiché sur Verso ne change pas. Chaque champ est facultatif ; la durée du morceau est toujours contrôlée.
     s123: { audioQuery: { title: 'Red, Black and Green' } },
     s124: { audioQuery: { title: 'Un autre titre', artist: 'Nom chez Deezer', album: 'Autre album' } },
   À ne renseigner qu'après avoir vérifié à la main que c'est bien le même enregistrement.
*/
export const MEDIAS = {};
