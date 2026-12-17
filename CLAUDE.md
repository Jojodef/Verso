# Verso : paroles annotées × notes façon Letterboxd

App React 19 + Vite + Tailwind 4 (JavaScript/JSX, pas de TypeScript). Nom du paquet : `punchboard`.
Tout est fictif : artistes, sons, punchlines, notes, XP, commentaires. Jamais de visage d’artiste. Interface en français, on tutoie.

## Lancer et modifier

- `npm install` (une fois), puis `npm run dev` (développement), `npm run build` (production dans `dist/`), `npm run preview`.
- `npm run format` lance Prettier (`.prettierrc.json` : guillemets simples, 120 colonnes).
- Avant de rendre une modification : `npm run build` sans erreur, aucune erreur dans la console, pas de défilement horizontal de la page à 320 px, lisible en clair **et** en sombre.
- Écris chaque classe Tailwind en entier dans le JSX (jamais `'w-' + n`), sinon elle n’est pas générée.
- L’ancienne maquette HTML/CSS/JS sans framework a été entièrement portée en React puis supprimée du projet (`import_claude/`). Son archive complète est `verso-projet.zip` (dossier `verso/`), à la racine : à consulter en cas de doute sur un comportement d’origine, sans l’extraire dans le projet.

## Structure

- `index.html` : petit script inline qui applique le thème enregistré avant React (pas d’éclair clair), puis `#root`.
- `src/main.jsx` → `src/App.jsx` : les fournisseurs (`AppProvider`, `PlayerProvider`), puis `Shell` = `SvgDefs`, `Header`, la vue courante dans `<main id="app">`, pied de page, fenêtres (`Drawer`, `StoryModal`, `EditPlayer`, `PostEdit`), `#grain`, `Toast`. `Shell` pose aussi les états de `<body>` que lit le CSS (`data-v`, `.mo` fenêtre ouverte, `.hs` grande recherche de l’accueil sortie de l’écran), défile après une navigation et gère Échap et ← → (lecteur d’edit).
- `src/data/` : catalogue fictif **statique**, jamais modifié à l’exécution : `AL` albums, `S` sons (avec leurs 3 punchlines `[[a1|texte]]` et annotations), `ED` edits, `RV` avis, `U` utilisateurs, `C0` commentaires, `CAP` légendes des notes, `RK` rangs, `XP` barème. `index.js` ajoute `P` (texte d’une punchline par clé), `O` (son d’une punchline), `ks(id)`, `hasPl(id)`, `hc(k)` (couleur de feutre).
- `src/store/` : **tout l’état est dans un seul reducer** (`reducer.js`, `initialState`), exposé par `useApp()` → `{ st, dispatch }` (`AppContext.jsx`). Pas de mutation : les modifications d’annotations vont dans `st.ann`, lues avec `getA(st, k)`. Les calculs dérivés sont dans `selectors.js` (`avg`, `vts`, `top3`, `badges`, `rk`…). `useNav()` navigue (`nav({ v: 'al', al: 'al1' })`, `pl: true` lance l’extrait, `k` ouvre l’annotation). `PlayerContext.jsx` : lecteur d’extraits de 30 s simulé, partagé par la tracklist et la barre de lecture.
- Vues (`st.v`) : `home`, `pl` (punchlines), `ed` (edits), `prof` (profil et favoris, `st.tab`), `al` (album, `st.tb`), `tr` (fiche d’un son). Un clic = `dispatch({ type, … })` : ajoute un `case` dans `reducer.js` pour une nouvelle action, qui journalise (`lg`), annonce (`toast`) et donne de l’XP (`gain`) si besoin.
- `src/views/` : `Home`, `Album`, `Track`, `Punchlines`, `Edits`, `Profile` (avec les références / XP).
- `src/components/` : `Header`, `Search` (champ de l’en-tête et grand champ de l’accueil), `MiniPlayer`, `ThemeControls`, `SvgDefs` (filtre `#rg` pour les bords « tampon », symbole vinyle `#vn` dont l’étiquette suit `--lab`) ; `cards/` (`StoryCard` : carte 9:16 `Pcd`, `Pcw`, `Upvote` ; `EdCard`, `EdGrid` ; `Tiles`) ; `ui/` (`Icon`, `Vinyl` : `Vin`, `Avd`, `RateRow`, `Mini` ; `Media` : `Cover`, `Avatar`, `Bdg`, `Hb`, `Empty`, `Wf` ; `Acts` ; `Row`, `Arrows`, `TypeChips`) ; `overlays/` (`Drawer`, `StoryModal`, `EditPlayer`, `PostEdit`, `Toast`, `useModalFocus`).
- `src/theme/useTheme.js` : mode (`data-mode="dark"` sur `<html>`) et fond papier (`data-paper="grey"`), mémorisés dans `localStorage` (`verso-mode`, `verso-paper`) ; c’est tout ce qui est gardé entre deux visites, le reste de l’état repart de zéro. Pose la classe `.tmx` 0,7 s pour la transition douce.
- `src/styles/index.css` : point d’entrée, dans l’ordre `tailwindcss`, `fonts`, `base` (thème clair, variables, papier, boutons, feutres, paroles), `covers-vinyls`, `home-badges-drawer`, `story-ambiances`, `windows-album-reviews`, `edits-punchlines`, `tracks-profile`, `theme-dark`. Ce sont les feuilles de l’ancienne maquette, mêmes noms de classes (`.pn`, `.btn`, `.chip`, `.vd`, `.pcd`…) : réutilise-les. Nos feuilles sont **hors des couches Tailwind** : à spécificité égale, elles passent devant les utilitaires.
- `src/assets/fonts/` : polices WOFF2 (licence SIL OFL, voir `LICENSES/`). `public/covers/` : pochettes et vignettes de clips fictives (`/covers/…`).
- Onglets : Découvrir, Punchlines, Edits, Favoris, Profil (Favoris et Profil ouvrent la même page, sur un onglet différent).
- Pièges : une `key` React ne doit pas valoir la même chose pour deux frères (préfixe-les : `'xp' + n`). Les vinyles (`Vin`) se remontent à chaque note (clé `i:fxN`) pour rejouer l’animation `.pop`.

## Couleurs et thème

- Le thème passe **par des variables CSS** (`--paper`, `--pn`, `--line`, `--tx`, `--mut`, `--or`, `--ot`, `--on`…) redéfinies sous `:root[data-mode='dark']` dans `theme-dark.css`. Toute nouvelle couleur passe par une variable, définie pour les deux thèmes.
- Utilitaires Tailwind branchés sur ces variables (`@theme inline`) : `bg-paper`, `bg-card`, `border-line`, `text-tx`, `text-mut`, `text-accent`, `bg-accent`, `text-accent-tx`, `text-on-accent`, `bg-brick`, `text-err`, `font-display`, `font-ui`, `font-lyrics`, `font-mono`. Ils changent tout seuls de thème : préfère-les au `dark:` (qui suit `data-mode`, pas le système).
- Les règles sombres propres à un composant vont dans `theme-dark.css` sous `:root[data-mode='dark']`.

Thème clair (par défaut) : papier, feutres, vinyles.

- Fond papier crème `#F4F1EA` (variante grise `#E4E3DF`), avec grain, fibres et plis (`body::after`). Cartes `#FBF9F4`, traits `#D8D1C1`, texte `#1E1C18`, secondaire `#6A6458`.
- Un seul accent : orange `#E8590C` (texte `#BF4308`). Pas de noir et jaune.
- Feutres pastel (`.hl`/`.mk` + `.pe`, `.sk`, `.mi`) : pêche `#FFCDB0`, bleu ciel `#BFE3F7`, vert menthe `#C3EBD2` (soulignements `#F2A06B`, `#7DB9DE`, `#7FCB9B`).
- Notes sur 5 en vinyles (symbole `#vn`), jamais d’étoiles. Favoris et statuts en tampons ou étiquettes de disquaire.

Thème sombre « Vinyle & Film sombre » :

- Fond charbon `#181918`, cartes `#222422`, traits `#2F322E`, texte `#E6E1D6`, secondaire `#9A968C`, mousse `#262C27`.
- Ambre `#C47A44` (petit texte `#D99560`) pour l’accent et les vinyles ; brique `#B2563F` (petit texte `#DA8570`) pour badges et états. Feutres en transparence sur le charbon.
- Grain argentique 35 mm : `#grain`, calque fixe à 5 % d’opacité, visible seulement en sombre. La texture papier disparaît en sombre.

## Polices

- Clair : Anton en capitales pour les titres (`.dp`, `.sec-t`), Instrument Sans pour l’interface, Newsreader pour les paroles et citations (`.lyr`).
- Sombre : Inter (700 pour les titres, sans capitales), JetBrains Mono pour durées, compteurs et notes (`.meta`, `.num`).
- Les cartes Story 9:16, les edits et la scène vidéo gardent Anton + Instrument Sans dans les deux thèmes (`--f-anton`, `--f-instr`).

## Règles de contenu

- Accueil : recherche géante avec raccourcis (Rap FR, Classiques, Sorties de la semaine), « Albums à la une », « Sons à noter », top des punchlines, edits.
- Albums et sons sont au même rang : note, favori, écouté, liste.
- 3 punchlines au maximum par morceau (droits d’auteur), jamais de paroles complètes. Page Punchlines : les 3 meilleures de chaque morceau, puis le top par votes.
- Carte Story 9:16 à partager, 5 ambiances en CSS pur : Nuit pluvieuse, Luxe / Or, Rétro VHS, Sombre & Tension, Néon Tokyo.
- XP « Références » : rangs Curieux (0), Chasseur de refs (100), Archive vivante (300), Certifié (500, valide les annotations des autres) ; badges Vidéaste, Éclaireur, Monteur, Critique, Expert d’un artiste. Section « Punchlines à décrypter » : on demande (« Moi aussi, je veux comprendre ») ou on apporte l’explication, avec de l’XP à la clé.
