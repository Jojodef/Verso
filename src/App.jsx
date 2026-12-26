import { useEffect, useLayoutEffect } from 'react';
import Header from './components/Header.jsx';
import TabBar from './components/TabBar.jsx';
import ShareCard from './components/overlays/ShareCard.jsx';
import Inspector from './components/inspector/Inspector.jsx';
import AuthModal from './components/overlays/AuthModal.jsx';
import RateModal from './components/overlays/RateModal.jsx';
import ListEditor from './components/overlays/ListEditor.jsx';
import AnnotateForm from './components/overlays/AnnotateForm.jsx';
import Drawer from './components/overlays/Drawer.jsx';
import EditPlayer from './components/overlays/EditPlayer.jsx';
import PostEdit from './components/overlays/PostEdit.jsx';
import ListenPanel from './components/overlays/ListenPanel.jsx';
import ProposePunchline from './components/overlays/ProposePunchline.jsx';
import StoryModal from './components/overlays/StoryModal.jsx';
import Toast from './components/overlays/Toast.jsx';
import SvgDefs from './components/SvgDefs.jsx';
import { fromPath, toPath, toTitle } from './lib/route.js';
import { AppProvider, useApp } from './store/AppContext.jsx';
import { modalOpen } from './store/selectors.js';
import { PlayerProvider } from './store/PlayerContext.jsx';
import Album from './views/Album.jsx';
import Artist from './views/Artist.jsx';
import Catalogue from './views/Catalogue.jsx';
import Disquaire from './views/Disquaire.jsx';
import Edits from './views/Edits.jsx';
import Friends from './views/Friends.jsx';
import Genre from './views/Genre.jsx';
import Home from './views/Home.jsx';
import ListPage from './views/ListPage.jsx';
import Notifications from './views/Notifications.jsx';
import Member from './views/Member.jsx';
import Notes from './views/Notes.jsx';
import Profile from './views/Profile.jsx';
import Punchlines from './views/Punchlines.jsx';
import Track from './views/Track.jsx';

const VIEWS = {
  home: Home,
  pl: Punchlines,
  ed: Edits,
  dq: Disquaire,
  prof: Profile,
  al: Album,
  tr: Track,
  ar: Artist,
  gn: Genre,
  cat: Catalogue,
  am: Friends,
  mb: Member,
  li: ListPage,
  notif: Notifications,
  notes: Notes,
};
const typing = el => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);

/** États posés sur <body> et lus par le CSS : vue courante, fenêtre ouverte, grande recherche de l'accueil sortie de l'écran. */
function useBodyState(st) {
  const modal = modalOpen(st);
  // avant le premier calcul des styles de la nouvelle vue : posé après, tout serait calculé deux fois à chaque navigation
  useLayoutEffect(() => {
    document.body.dataset.v = st.v;
  }, [st.v]);
  useEffect(() => {
    document.body.classList.toggle('mo', modal);
  }, [modal]);
  // « Modifier mon studio » : sur téléphone, la pièce est épinglée en haut et le réglage dessous (studio.css)
  const editing = !!st.studioEdit;
  useEffect(() => {
    document.body.classList.toggle('ste', editing);
  }, [editing]);
  // panneau d'écoute ouvert : sur grand écran, la page lui laisse sa place (voir listen-panel.css)
  const listening = !!st.lp;
  useEffect(() => {
    document.body.classList.toggle('has-lp', listening);
  }, [listening]);
  useEffect(() => {
    if (st.v !== 'home' || !window.IntersectionObserver) return;
    const hero = document.getElementById('hq');
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => document.body.classList.toggle('hs', !e.isIntersecting), {
      rootMargin: '-70px 0px 0px 0px',
    });
    io.observe(hero);
    return () => {
      io.disconnect();
      document.body.classList.remove('hs');
    };
  }, [st.v]);
}

/** Après une navigation : défile jusqu'à la ligne visée (ex. un morceau de la tracklist) ou revient en haut. */
function useScrollOnNav(st) {
  useEffect(() => {
    if (!st.nav) return;
    const el = st.target && document.getElementById(st.target);
    if (el) el.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
  }, [st.nav, st.target]);
}

/** Historique du navigateur : chaque changement de page ajoute une entrée (pushState) ; Retour / Suivant (popstate) la restaurent. */
function useHistorySync(st, dispatch) {
  useEffect(() => {
    const onPop = () => dispatch({ type: 'route', patch: fromPath(window.location.pathname) || { v: 'home' } });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [dispatch]);
  useEffect(() => {
    const path = toPath(st);
    // après un Retour, l'adresse est déjà la bonne : rien à ajouter ; une adresse inconnue est corrigée sans nouvelle entrée
    if (window.location.pathname.replace(/\/+$/, '') !== path.replace(/\/+$/, '')) {
      if (fromPath(window.location.pathname)) window.history.pushState(null, '', path);
      else window.history.replaceState(null, '', path);
    }
    document.title = toTitle(st);
  }, [st.v, st.al, st.tk, st.ar, st.gn, st.mb, st.li, st.vn, st.nav]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Échap ferme la fenêtre du dessus ; ← → changent d'edit dans le lecteur. */
function useGlobalKeys(st, dispatch) {
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        if (st.cc) dispatch({ type: 'ccx' });
        else if (st.vi) dispatch({ type: 'vix' });
        else if (st.rm) dispatch({ type: 'rvx' });
        else if (st.le) dispatch({ type: 'lex', esc: true });
        else if (st.au) dispatch({ type: 'aux' });
        else if (st.af) dispatch({ type: 'afx' });
        else if (st.pf) dispatch({ type: 'pfx' });
        else if (st.sy) dispatch({ type: 'stx' });
        else if (st.ed) dispatch({ type: 'edx' });
        else if (st.nf) dispatch({ type: 'npx' });
        else if (st.k) dispatch({ type: 'closeDr' });
        else if (st.studioEdit) dispatch({ type: 'roomx', esc: true });
        else if (st.lp) dispatch({ type: 'lpx' });
        return;
      }
      if (st.ed && !typing(e.target) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        dispatch({ type: 'edv', d: e.key === 'ArrowRight' ? 1 : -1 });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [st.cc, st.vi, st.rm, st.le, st.studioEdit, st.au, st.af, st.pf, st.sy, st.ed, st.nf, st.k, st.lp, dispatch]);
}

function Shell() {
  const { st, dispatch } = useApp();
  useBodyState(st);
  useScrollOnNav(st);
  useGlobalKeys(st, dispatch);
  useHistorySync(st, dispatch);
  const View = VIEWS[st.v];
  return (
    <>
      <SvgDefs />
      <Header />
      <main id="app" className="wrap py-6 sm:py-8">
        {/* d’un artiste à l’autre la page repart de zéro (frise et rangées au début, mode de la frise recalculé) */}
        <View
          key={
            st.v === 'ar' ? st.ar : st.v === 'gn' ? st.gn : st.v === 'mb' ? st.mb : st.v === 'li' ? st.li : undefined
          }
        />
      </main>
      <footer className="wrap mut py-10 text-center text-xs">
        Discographies : MusicBrainz et Deezer. Pochettes : Cover Art Archive et Deezer. Présentations : Wikipedia (CC
        BY-SA). Punchlines, notes et edits : proposés par les membres.
      </footer>
      <TabBar />
      <Drawer />
      <StoryModal />
      <EditPlayer />
      <PostEdit />
      <AnnotateForm />
      <ProposePunchline />
      <AuthModal />
      <RateModal />
      <ListEditor />
      <Inspector />
      <ShareCard />
      <ListenPanel />
      {/* grain argentique 35 mm */}
      <div id="grain" aria-hidden="true" />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <PlayerProvider>
        <Shell />
      </PlayerProvider>
    </AppProvider>
  );
}
