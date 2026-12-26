/* Formes que plusieurs modules partagent. */
import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  SphereGeometry,
  Vector2,
} from 'three';

export const sphere = r => new SphereGeometry(r, 24, 16);
/** Abat-jour : un cône ouvert, la base à y = 0. */
export const openCone = (r0, r1, h) => new CylinderGeometry(r0, r1, h, 40, 1, true).translate(0, h / 2, 0);
/** Un profil [[rayon, hauteur], …] qui tourne : pot, pouf. */
export const lathe = (profile, n = 48) =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    n
  );
/** Une feuille : une lame pointue qui se courbe en montant. */
export function leaf(len, width, bend) {
  const N = 8,
    pos = [],
    idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      w = Math.sin(Math.PI * Math.pow(t, 0.72)) * width * 0.5,
      a = t * bend,
      y = bend ? (Math.sin(a) / bend) * len : t * len,
      z = bend ? ((1 - Math.cos(a)) / bend) * len : 0;
    pos.push(-w, y, z + w * 0.35, 0, y, z, w, y, z + w * 0.35); // en gouttière : la nervure au creux
    if (i < N) {
      const b = i * 3;
      idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
