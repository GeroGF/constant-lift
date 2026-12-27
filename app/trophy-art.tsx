import type { Trophy } from "@/lib/trophies";

/** Ancho y alto de cada dibujo, para que en la vitrina guarden la proporción entre ellos. */
const SIZE: Record<Trophy, [number, number]> = {
  gold: [270, 315],
  unbroken: [156, 314],
  back: [278, 303],
  silver: [240, 270],
  hundred: [200, 245],
  ten: [218, 244],
  first: [256, 215],
  rest: [180, 189],
  week: [162, 195],
  newyear: [172, 218],
  note: [134, 196],
  explorer: [238, 214],
  month: [178, 205],
  legs: [170, 195],
  whole: [210, 226],
  pull: [212, 220],
  push: [296, 219],
  early: [138, 205],
  night: [166, 213],
  short: [158, 212],
  fifty: [204, 198],
  diamond: [146, 242],
  record: [266, 232],
  weekend: [192, 236],
  flame: [222, 236],
  long: [208, 228],
  year: [150, 228],
  many: [224, 222],
};

/** Lo que mide en la balda, en rem: según su dibujo, sin salirse mucho de su sitio. */
export const heightOf = (id: Trophy) => {
  const [w, h] = SIZE[id];
  return Math.min(h * 0.038, (9.4 * h) / w);
};

/** `dark` es la silueta de los que aún no se han ganado: ya viene pintada, que en un iPhone los filtros pesan. */
export function TrophyArt({ id, dark }: { id: Trophy; dark?: boolean }) {
  const [w, h] = SIZE[id];
  return <img className="art" src={`/trophies/${id}${dark ? "-dark" : ""}.webp`} width={w} height={h} alt="" />;
}
