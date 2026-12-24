# Bilan de l’import : Vald, MC Solaar, Fonky Family

Import : commit `0529f9d` du 22/12/2026. Contrôles relancés le 24/12/2026 sur `8e935cd`.

## Albums et extraits Deezer

| Artiste      | Album                             | Année | Titres  | ID Deezer | Manquants |
| ------------ | --------------------------------- | ----- | ------- | --------- | --------- |
| Vald         | Agartha                           | 2017  | 17      | 17        | 0         |
| Vald         | XEU                               | 2018  | 17      | 17        | 0         |
| MC Solaar    | Qui sème le vent récolte le tempo | 1991  | 16      | 16        | 0         |
| MC Solaar    | Prose Combat                      | 1994  | 15      | 15        | 0         |
| Fonky Family | Si Dieu veut…                     | 1998  | 20      | 20        | 0         |
| Fonky Family | Art de rue                        | 2001  | 17      | 17        | 0         |
| **Total**    | **6 albums**                      |       | **102** | **102**   | **0**     |

- Le nombre de titres du catalogue est le même que celui du recensement (`sortie/*.json`), album par album.
- « ID Deezer » : identifiant présent dans `src/data/extraits.js`.
- Vérification en direct le 24/12/2026 (API Deezer, depuis le serveur de la session) : les 102 identifiants répondent,
  chacun avec une adresse d’extrait, le bon artiste et une durée proche.
- Seuls 3 titres s’écrivent autrement sur Deezer, des écarts déjà connus : « Rockin Chair » → « Rocking Chair » (XEU),
  « Djel & Pone » → « Djel & Pone (Instrumental) » et « Filles, flics, de$centes » → « Filles, Flics, Descentes »
  (Art de rue, corrigés à la main dans `extraits-corriges.json`).
- Sélection : 2 albums par artiste, ceux demandés dans `artistes.json`. MusicBrainz en compte 13 pour Vald, 13 pour
  MC Solaar et 5 pour Fonky Family.

## Contrôles

| Commande            | Résultat                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `npm run verifier`  | Structure valide (178 albums, 2920 sons). Pistes sans durée sur 9 albums, aucun des 6 ici. |
| `npm run test:sync` | 13 / 13. Ces tests couvrent la synchronisation hebdomadaire, pas cet import.               |
| `npm run build`     | Réussi. Avertissement de Vite : un fichier JavaScript dépasse 500 ko.                      |
