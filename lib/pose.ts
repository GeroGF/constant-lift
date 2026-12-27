import type { Coat, Look } from "./band";
import type { Kind } from "./muscles";

/** Lo que hace el gato cuando vas a buen ritmo. `press` es el dibujo de siempre. */
export type Pose = "press" | "curl" | "deadlift" | "double";

const OF_KIND: Partial<Record<Kind, Pose>> = { pull: "curl", legs: "deadlift", full: "double" };

/** Depende del último entreno. Con el objetivo de la semana cumplido, levanta las dos mancuernas. */
export function poseFor(last: Kind | undefined, met: boolean): Pose {
  return met ? "double" : ((last && OF_KIND[last]) ?? "press");
}

const suffix = (state: string) => (state === "happy" || state === "press" ? "" : `-${state}`);

/** Cada cinta tiene su dibujo de cada estado y de cada postura; la blanca es el gato original. */
export const catImage = (state: string, look: Look) => `${look === "white" ? "/mascot" : `/bands/${look}`}${suffix(state)}.webp`;
/** El pelo de otro color va en una capa encima, igual para todas las cintas. El gris no la necesita. */
export const coatImage = (state: string, coat: Coat) => (coat === "gray" ? null : `/coats/${coat}${suffix(state)}.webp`);
