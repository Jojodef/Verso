/* Audio de calage des edits (fenêtre « Créer un visuel ») : un fichier choisi sur l'appareil, décodé et joué dans le navigateur.
   Rien n'est envoyé ni enregistré : tout disparaît à la fermeture de la fenêtre. Web Audio plutôt qu'une balise <audio> : le
   départ est exact à l'échantillon près et le même son peut partir dans l'export. */

/** Au-delà, le fichier décodé prendrait trop de mémoire sur un téléphone. */
const MAX_BYTES = 80 * 1024 * 1024;
export const AUDIO_ACCEPT = '.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav';

/** Décode le fichier et renvoie son lecteur. Erreurs : 'type', 'size', 'decode'. */
export async function openAudio(file) {
  if (!/\.(mp3|m4a|wav)$/i.test(file.name)) throw new Error('type');
  if (file.size > MAX_BYTES) throw new Error('size');
  // iPhone : jouer même quand l'interrupteur silencieux est actif, comme une vidéo
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const ctx = new AudioContext();
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    ctx.close();
    throw new Error('decode');
  }
  return makeTrack(ctx, buffer, file.name);
}

function makeTrack(ctx, buffer, name) {
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  let src = null,
    on = false,
    from = 0, // position de l'edit au départ du son
    t0 = 0, // heure du contexte audio à ce moment-là
    last = 0;
  const source = (at, out) => {
    const s = ctx.createBufferSource(),
      pos = track.offset + at;
    s.buffer = buffer;
    s.connect(out);
    if (pos < buffer.duration) s.start(0, pos);
    return s;
  };
  const start = at => {
    track.stop();
    src = source(at, gain);
    on = true;
    from = last = at;
    t0 = ctx.currentTime;
  };
  const hide = () => document.hidden && track.stop();
  document.addEventListener('visibilitychange', hide);

  const track = {
    name,
    dur: buffer.duration,
    /** seconde du fichier jouée au début de l'edit */
    offset: 0,
    mute: v => (gain.gain.value = v ? 0 : 1),
    /** Position entendue, en secondes d'edit (retard du casque ou de l'enceinte compris) ; null si le son est à l'arrêt. */
    time: () =>
      on && ctx.state === 'running'
        ? Math.max(from, from + ctx.currentTime - t0 - (ctx.outputLatency || ctx.baseLatency || 0))
        : null,
    /**
     * Appelé à chaque image avec la position de l'aperçu ; renvoie celle du son, qui fait foi. Si l'aperçu a sauté (boucle, clic
     * sur un plan), le son le rejoint. null = le navigateur n'a pas encore autorisé le son : l'aperçu avance seul.
     */
    sync(t) {
      if (ctx.state !== 'running') {
        track.stop();
        ctx.resume().catch(() => {});
        return null;
      }
      if (!on || t !== last) start(t);
      return (last = track.time());
    },
    stop() {
      if (on) src.disconnect();
      src = null;
      on = false;
    },
    /** Pour l'export : piste audio à enregistrer (inaudible ici), à lancer avec begin(durée), à couper avec end(). */
    async record() {
      track.stop();
      await ctx.resume();
      const out = ctx.createMediaStreamDestination(),
        fade = ctx.createGain();
      let s;
      fade.connect(out);
      return {
        media: out.stream.getAudioTracks()[0],
        begin(dur) {
          const end = ctx.currentTime + dur;
          fade.gain.setValueAtTime(1, end - 0.15);
          fade.gain.linearRampToValueAtTime(0, end);
          s = source(0, fade);
        },
        end() {
          s?.disconnect();
          fade.disconnect();
        },
      };
    },
    close() {
      track.stop();
      document.removeEventListener('visibilitychange', hide);
      ctx.close();
    },
  };
  return track;
}
