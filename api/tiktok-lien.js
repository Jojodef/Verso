/* Fonction Vercel : traduit un lien court TikTok (« Copier le lien » de l'appli) en adresse complète de la vidéo. Le
   navigateur n'a pas le droit de lire cette redirection, un serveur si. Elle ne lit qu'un en-tête, aucune page ; l'hôte
   est fixe et le code n'est fait que de lettres et de chiffres : on ne peut rien lui faire demander d'autre. */
import { editLink, isShortCode } from '../src/lib/edit-link.js';

export default async function handler(req, res) {
  const code = String(req.query?.code || '');
  if (!isShortCode(code)) return res.status(400).json({ error: 'code' });
  try {
    const r = await fetch(`https://www.tiktok.com/t/${code}/`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    const to = r.headers.get('location') || '';
    const link = editLink(to);
    if (link?.vid) {
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(200).json({ url: link.url, vid: link.vid });
    }
    // un lien mort renvoie à l'accueil de TikTok ; le reste est une réponse qu'on ne sait pas lire
    if (to && new URL(to, 'https://www.tiktok.com').pathname === '/')
      return res.status(404).json({ error: 'introuvable' });
    throw new Error('HTTP ' + r.status);
  } catch {
    return res.status(502).json({ error: 'tiktok' });
  }
}
