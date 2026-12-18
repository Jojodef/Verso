import { useCallback } from 'react';
import { useApp } from './AppContext.jsx';
import { usePlayer } from './PlayerContext.jsx';

/**
 * Navigation : nav({ v: 'al', al: 'al1' }), nav({ v: 'tr', s: 's1', pl: true, k: 'a1' }).
 * v = home | pl | ed | prof | al | tr | ar (nav({ v: 'ar', ar: 'selim-vaux' })) ; pl = lancer l'extrait ; k = ouvrir l'annotation de cette punchline.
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
