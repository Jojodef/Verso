import { useCallback } from 'react';
import { useApp } from './AppContext.jsx';
import { usePlayer } from './PlayerContext.jsx';

/**
 * Navigation : nav({ v: 'al', al: <id d'album> }), nav({ v: 'tr', s: <id de son>, pl: true }).
 * v = home | pl | ed | prof | al | tr | ar (nav({ v: 'ar', ar: 'kaaris' })) | cat (nav({ v: 'cat', cat: 'sons' })) ; pl = lancer l'extrait ; k = ouvrir l'annotation de cette punchline.
 */
export function useNav() {
  const { dispatch } = useApp();
  const { play } = usePlayer();
  return useCallback(
    opts => {
      dispatch({ type: 'go', ...opts });
      if (opts.v === 'tr' && opts.pl) play(opts.s);
    },
    [dispatch, play]
  );
}
