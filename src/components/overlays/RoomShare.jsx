/* « Ma pièce » : la photo et la vidéo du Disquaire en 3D. La scène est dessinée une seconde fois, hors de la page
   (world/film.js, chargé à la demande avec three.js), puis habillée (lib/cards.js). Tout reste dans le navigateur ; la
   vidéo est sans son. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { artistLine } from '../../data/index.js';
import { PIECE, drawPiece, hauteur } from '../../lib/cards.js';
import { W } from '../../lib/edit-kit.js';
import { editFonts, recordCanvas, videoType } from '../../lib/edit25d.js';
import { canShare, telecharger } from '../../lib/files.js';
import { slug } from '../../lib/slug.js';
import { useApp } from '../../store/AppContext.jsx';
import { vinylOf } from '../../store/prestige.js';
import { nm } from '../../store/selectors.js';
import { OSD, albumOf, slotsOf, tvOf } from '../../store/studio.js';
import Icon from '../ui/Icon.jsx';
import Seg from '../ui/Seg.jsx';

/* ce qu'on fabrique : [clé, nom, format de l'image] ; la vidéo est faite pour les Stories */
const CHOIX = [
  ['photo', 'Photo', 'story'],
  ['carre', 'Carré', 'carre'],
  ['video', 'Vidéo', 'story'],
];

const toile = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** lock.current = vrai pendant un enregistrement : la fenêtre ne se ferme pas au clic à côté. */
export default function RoomShare({ lock }) {
  const { st, dispatch } = useApp();
  const [choix, setChoix] = useState('photo'),
    [etat, setEtat] = useState('charge'), // 'charge' | 'pret' | 'non' (pas de 3D ici)
    [pourcent, setPourcent] = useState(null), // pendant l'enregistrement
    [video, setVideo] = useState(null); // { file, url }
  const format = CHOIX.find(c => c[0] === choix)[2],
    filme = choix === 'video';
  const ecran = useRef(null),
    ambiance = useRef(null),
    film = useRef(null),
    pret = useRef(null), // la photo déjà calculée, pour un second appui sur « Partager » (Safari)
    arret = useRef(null);

  const { slots } = slotsOf(st),
    key = slots[0],
    tv = tvOf(st, key),
    { tier } = vinylOf(st),
    theme = (st.studioEdit || st.studio).theme;
  const data = {
    me: st.me,
    palier: tier[2],
    titre: key ? nm(key) : '',
    artiste: key ? artistLine(albumOf(key)) : '',
  };
  const dernier = useRef(null);
  dernier.current = {
    data,
    piece: {
      discs: slots.map(k => (k ? { key: k, al: albumOf(k) } : null)),
      on: !!key,
      tier: tier[1],
      osd: OSD[tv.kind],
      tv: tv.kind,
      fill: false,
      pop: null,
      pick: null,
      paused: false,
    },
  };

  /** La vue de départ, habillée, sur un canvas de n'importe quelle taille. */
  const poser = (c, f) => {
    f.photo();
    drawPiece(c.getContext('2d'), f.canvas, dernier.current.data, format);
  };

  useEffect(() => {
    let off = false,
      f = null;
    setEtat('charge');
    setVideo(null);
    pret.current = null;
    (async () => {
      try {
        const [{ makeFilm }] = await Promise.all([import('../../world/film.js'), editFonts()]);
        if (off) return;
        f = await makeFilm({
          el: ambiance.current,
          state: dernier.current.piece,
          width: W,
          height: hauteur(format),
          ...PIECE[format],
        });
        if (off) return f.dispose();
        film.current = f;
        poser(ecran.current, f);
        setEtat('pret');
      } catch (e) {
        console.warn('Verso : pas d’image de la pièce.', e.message);
        if (!off) setEtat('non');
      }
    })();
    return () => {
      off = true;
      arret.current?.abort();
      if (film.current === f) film.current = null;
      f?.dispose();
    };
  }, [format, theme, tier[1], slots.join(), tv.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => (video ? () => URL.revokeObjectURL(video.url) : undefined), [video]);

  const nom = 'verso-disquaire-' + (slug(st.me) || 'profil');
  const partagePhoto = useMemo(() => canShare('image/png', 'a.png'), []),
    partageVideo = !!video && canShare(video.file.type, video.file.name),
    peutFilmer = useMemo(() => !!videoType(false), []);

  const rate = () => dispatch({ type: 'toast', m: 'Ça n’a pas marché. Réessaie.' });

  const photo = async partager => {
    try {
      let file = pret.current;
      if (!file) {
        const c = toile(W, hauteur(format));
        poser(c, film.current);
        const blob = await new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('png'))), 'image/png'));
        file = pret.current = new File([blob], nom + '.png', { type: 'image/png' });
      }
      if (partager) await navigator.share({ files: [file] });
      else {
        telecharger(file);
        dispatch({ type: 'toast', m: 'Photo téléchargée' });
      }
    } catch (e) {
      if (e.name === 'NotAllowedError' && pret.current)
        dispatch({ type: 'toast', m: 'Photo prête : appuie encore sur « Partager »' });
      else if (e.name !== 'AbortError') rate();
    }
  };

  const filmer = async () => {
    const f = film.current,
      c = toile(W, hauteur('story')),
      g = c.getContext('2d', { alpha: false }),
      mini = ecran.current.getContext('2d');
    arret.current = new AbortController();
    lock.current = true;
    setVideo(null);
    setPourcent(0);
    try {
      f.rembobine();
      const { blob, ext } = await recordCanvas(c, {
        dur: f.duree,
        signal: arret.current.signal,
        onProgress: k => setPourcent(Math.round(k * 100)),
        paint: t => {
          f.film(t);
          drawPiece(g, f.canvas, dernier.current.data, 'story');
          mini.drawImage(c, 0, 0, mini.canvas.width, mini.canvas.height);
        },
      });
      setVideo({ file: new File([blob], `${nom}.${ext}`, { type: blob.type }), url: URL.createObjectURL(blob) });
    } catch (e) {
      if (e.message === 'hidden')
        dispatch({ type: 'toast', m: 'Enregistrement interrompu : garde Verso à l’écran pendant la vidéo.' });
      else if (e.name !== 'AbortError') rate();
    }
    lock.current = false;
    setPourcent(null);
    if (film.current === f) poser(ecran.current, f);
  };

  const enCours = pourcent !== null,
    montre = filme && video && !enCours;

  return (
    <>
      {/* les couleurs de l'ambiance sont lues ici */}
      <div ref={ambiance} data-room={theme} hidden />
      <div className="mt-2 flex">
        <Seg label="Photo ou vidéo" options={CHOIX} value={choix} onPick={setChoix} disabled={enCours} />
      </div>
      {etat === 'non' ? (
        <p className="mut mt-4 text-sm" role="alert">
          La photo et la vidéo demandent la 3D, qui ne se charge pas ici (appareil sans 3D ou hors ligne). Le Top 9 et
          la carte Profil marchent quand même.
        </p>
      ) : (
        <>
          <div className={format === 'carre' ? 'ccv carre' : 'ccv'}>
            {montre ? <video src={video.url} controls autoPlay muted playsInline /> : null}
            <canvas
              ref={ecran}
              width={W / 2}
              height={hauteur(format) / 2}
              hidden={!!montre}
              role="img"
              aria-label={`Le Disquaire de @${st.me} en 3D${data.titre ? `, sur la platine : ${data.titre}, ${data.artiste}` : ''}`}
            />
          </div>
          <p className="mut mt-2 text-sm" role="status">
            {etat === 'charge'
              ? 'La pièce s’installe…'
              : !filme
                ? `PNG, 1080 × ${hauteur(format)}.`
                : !peutFilmer
                  ? 'Ce navigateur ne sait pas enregistrer de vidéo : prends la photo.'
                  : enCours
                    ? `Enregistrement… ${pourcent} %. Garde Verso à l’écran.`
                    : video
                      ? 'Vidéo prête, sans le son.'
                      : `${film.current?.duree || 11} secondes, 1080 × 1920, sans le son.`}
          </p>
          {etat === 'pret' ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {!filme ? (
                <>
                  <button className="btn grow justify-center" onClick={() => photo(false)}>
                    <Icon n="dl" />
                    Télécharger la photo
                  </button>
                  {partagePhoto ? (
                    <button className="ab" onClick={() => photo(true)}>
                      <Icon n="sh" />
                      Partager
                    </button>
                  ) : null}
                </>
              ) : enCours ? (
                <button className="ab" onClick={() => arret.current.abort()}>
                  Annuler
                </button>
              ) : video ? (
                <>
                  <button className="btn grow justify-center" onClick={() => telecharger(video.file)}>
                    <Icon n="dl" />
                    Télécharger la vidéo
                  </button>
                  {partageVideo ? (
                    <button
                      className="ab"
                      onClick={() =>
                        navigator.share({ files: [video.file] }).catch(e => e.name !== 'AbortError' && rate())
                      }
                    >
                      <Icon n="sh" />
                      Partager
                    </button>
                  ) : null}
                </>
              ) : peutFilmer ? (
                <button className="btn grow justify-center" onClick={filmer}>
                  <Icon n="p" />
                  Créer la vidéo
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
