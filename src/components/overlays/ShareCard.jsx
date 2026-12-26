/* « À partager » : la carte Profil / Palier, le Top 9 du Disquaire et les cartes Duo, Punchline et Avis, en Story 9:16 ou
   en carré, dessinées et enregistrées en PNG dans le navigateur (lib/cards.js), et le Disquaire en 3D en photo ou en vidéo
   (RoomShare.jsx). `st.cc` = 'profil', 'top9', 'piece', 'duo', 'punchline' ou 'avis' (ces trois-là avec `st.ccd`). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AL, artistLine } from '../../data/index.js';
import { FORMATS, cardFonts, cardPng, drawCard, hauteur } from '../../lib/cards.js';
import { certOf } from '../../lib/certif.js';
import { loadPic } from '../../lib/edit-pics.js';
import { canShare, telecharger } from '../../lib/files.js';
import { fmt } from '../../lib/format.js';
import { slug } from '../../lib/slug.js';
import { useApp } from '../../store/AppContext.jsx';
import { pioneer, specLabel, specialties, vinylOf } from '../../store/prestige.js';
import { recapOf } from '../../store/recap.js';
import { choix9, disqueDe } from '../../store/top9.js';
import Icon from '../ui/Icon.jsx';
import Seg from '../ui/Seg.jsx';
import RoomShare from './RoomShare.jsx';
import { FormBox, FormModal } from './forms.jsx';

const CARTES = [
  ['profil', 'Profil'],
  ['top9', 'Top 9'],
  ['piece', 'Ma pièce'],
];

/** Les cartes ouvertes depuis une page : pas de choix d'une autre carte, leurs pochettes et leur phrase d'accueil. */
const SEULES = {
  duo: 'Votre compatibilité, en image.',
  punchline: 'La punchline, en image.',
  avis: 'La note et l’avis, en image.',
};
const disquesDe = (carte, keys, d) =>
  carte === 'top9' ? keys.map(disqueDe) : carte === 'duo' ? d.disques : d?.al ? [d.al] : [];

/** Le texte de remplacement de l'aperçu. */
function alt(carte, d, nom) {
  if (carte === 'top9')
    return `Mon Top 9 de @${d.me} (${nom}) : ${d.disques.map(x => `${x.titre}, ${x.artiste}`).join(' ; ')}`;
  if (carte === 'duo') return `Carte Duo de @${d.me} et @${d.ami} : ${d.score} % de compatibilité, ${d.label}`;
  if (carte === 'punchline') return `Punchline « ${d.line} », ${d.titre}, ${d.artiste}`;
  if (carte === 'avis')
    return `${d.titre}, ${d.artiste} : ${d.v ? `${fmt(d.v)} sur 5` : 'sans note'}${d.text ? `, « ${d.text} »` : ''}, par @${d.u}`;
  return `Carte de @${d.me} : ${d.tier[2]}, ${d.xp} XP, ${d.chiffres.map(c => c.join(' ')).join(', ')}`;
}

function profilDe(st) {
  const { tier, xp } = vinylOf(st),
    { total, moyenne } = recapOf(st.r),
    avis = Object.values(st.sr).filter(x => x.text).length;
  return {
    me: st.me,
    tier,
    xp,
    chiffres: [
      [total, total > 1 ? 'titres notés' : 'titre noté'],
      [avis, 'avis'],
      [total ? fmt(Math.round(moyenne * 10) / 10) : '–', 'de moyenne'],
    ],
    badges: [
      ...specialties(st).slice(0, 3).map(specLabel),
      ...pioneer(st)
        .filter(b => b.ok)
        .map(b => b.t),
    ],
  };
}

function Body({ lock }) {
  const { st, dispatch } = useApp();
  const ref = useRef(null),
    pret = useRef(null); // le fichier déjà calculé, pour un second appui sur « Partager » (Safari)
  const [format, setFormat] = useState('story'),
    [choix, setChoix] = useState(null),
    [imgs, setImgs] = useState({}), // adresse -> image chargée, ou null si elle ne vient pas
    [busy, setBusy] = useState(false);
  const carte = st.cc;
  const choices = useMemo(() => choix9(st), [st]);
  const [cle, nom, keys] = choices.find(c => c[0] === choix) || choices[0] || ['', '', []];
  const vide = carte === 'top9' && !keys.length,
    ccd = st.ccd,
    seule = SEULES[carte];

  // les pochettes distantes ; une pochette typographique du catalogue (data:) est écrite à la place
  const urls = disquesDe(carte, keys, ccd)
    .map(id => AL[id].img)
    .filter(u => !u.startsWith('data:'));
  const liste = urls.join(' ');
  useEffect(() => {
    let off = false;
    liste
      .split(' ')
      .filter(Boolean)
      .forEach(u => loadPic(u).then(im => !off && setImgs(x => ({ ...x, [u]: im }))));
    return () => {
      off = true;
    };
  }, [liste]);
  const attend = urls.some(u => imgs[u] === undefined),
    manquent = urls.filter(u => imgs[u] === null).length;

  const data = useMemo(() => {
    const disque = id => ({ img: imgs[AL[id].img] || null, titre: AL[id].t, artiste: artistLine(id) });
    if (carte === 'duo') return { ...ccd, disques: ccd.disques.map(disque) };
    if (carte === 'punchline') return { ...ccd, me: st.me, img: ccd.al ? disque(ccd.al).img : null };
    if (carte === 'avis') return { ...ccd, img: imgs[AL[ccd.al].img] || null };
    if (carte !== 'top9') return profilDe(st);
    return {
      me: st.me,
      sous: nom,
      tier: vinylOf(st).tier,
      disques: keys.map(k => {
        const id = disqueDe(k);
        return { ...disque(id), cert: certOf(AL[id].certification) };
      }),
    };
  }, [st, carte, ccd, nom, keys, imgs]);

  useEffect(() => {
    let off = false;
    pret.current = null;
    if (!vide && carte !== 'piece')
      cardFonts().then(() => !off && drawCard(ref.current.getContext('2d'), carte, data, format));
    return () => {
      off = true;
    };
  }, [carte, data, format, vide]);

  const partage = useMemo(() => canShare('image/png', 'a.png'), []);
  const make = async share => {
    if (busy || attend) return;
    setBusy(true);
    const qui = carte === 'duo' ? `${st.me}-${ccd.ami}` : seule ? ccd.titre : st.me;
    const name = `verso-${carte}-${slug(qui) || 'profil'}.png`;
    try {
      let file = pret.current;
      if (!file) {
        await cardFonts();
        file = new File([await cardPng(carte, data, format)], name, { type: 'image/png' });
        pret.current = file;
      }
      if (share) await navigator.share({ files: [file] });
      else {
        telecharger(file);
        dispatch({ type: 'toast', m: 'Image téléchargée' });
      }
    } catch (e) {
      if (e.name === 'NotAllowedError' && pret.current)
        dispatch({ type: 'toast', m: 'Image prête : appuie encore sur « Partager »' });
      else if (e.name !== 'AbortError') dispatch({ type: 'toast', m: 'L’image n’a pas pu être créée. Réessaie.' });
    }
    setBusy(false);
  };

  const piece = carte === 'piece';
  return (
    <FormBox
      title="À partager"
      intro={
        piece
          ? 'Ton Disquaire en 3D, en photo ou en vidéo.'
          : `${seule ? seule + ' ' : ''}PNG, 1080 × ${hauteur(format)}.`
      }
      onClose={() => dispatch({ type: 'ccx' })}
    >
      <div className="mt-3 flex flex-wrap gap-2">
        {seule ? null : (
          <Seg label="Carte" options={CARTES} value={carte} onPick={c => dispatch({ type: 'cco', carte: c })} />
        )}
        {piece ? null : (
          <Seg label="Format" options={FORMATS.map(f => [f[0], f[1]])} value={format} onPick={setFormat} />
        )}
      </div>
      {piece ? <RoomShare lock={lock} /> : null}
      {carte === 'top9' && choices.length > 1 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <Seg label="Disques montrés" options={choices.map(c => [c[0], c[1]])} value={cle} onPick={setChoix} />
        </div>
      ) : null}
      {piece ? null : vide ? (
        <p className="mut mt-4 text-sm">
          Encore rien à montrer : note des albums, mets-en en favori ou choisis ta vitrine dans le Disquaire.
        </p>
      ) : (
        <>
          <div className={format === 'carre' ? 'ccv carre' : 'ccv'}>
            <canvas ref={ref} width={540} height={hauteur(format) / 2} role="img" aria-label={alt(carte, data, nom)} />
          </div>
          <p className="mut mt-2 text-sm" role="status">
            {attend
              ? 'Chargement des pochettes…'
              : carte === 'top9' && keys.length < 9
                ? `${keys.length} disque${keys.length > 1 ? 's' : ''} sur 9 : les autres places restent vides.`
                : manquent
                  ? `${manquent} pochette${manquent > 1 ? 's' : ''} indisponible${manquent > 1 ? 's' : ''} : le titre est écrit à la place.`
                  : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn grow justify-center" onClick={() => make(false)} aria-busy={busy || attend}>
              <Icon n="dl" />
              Télécharger le PNG
            </button>
            {partage ? (
              <button className="ab" onClick={() => make(true)}>
                <Icon n="sh" />
                Partager
              </button>
            ) : null}
          </div>
        </>
      )}
    </FormBox>
  );
}

export default function ShareCard() {
  const { st, dispatch } = useApp();
  const lock = useRef(false); // une vidéo s'enregistre : un clic à côté ne la jette pas
  return (
    <FormModal id="ccm" open={!!st.cc} label="À partager" onBackdrop={() => lock.current || dispatch({ type: 'ccx' })}>
      <Body lock={lock} />
    </FormModal>
  );
}
