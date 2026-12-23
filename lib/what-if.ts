export const RISK_START = 21; // hasta aquí los estudios apenas ven cambios
export const RISK_HIGH = 56; // a partir de aquí las pérdidas son claras
export const MAX_DAYS = 84;

export type Stage = "rest" | "longer" | "slipping" | "likely";

/**
 * En qué punto está alguien tras `days` días sin entrenar.
 * Son referencias generales de estudios, no una medida de su cuerpo, y por eso
 * no se dan porcentajes de músculo perdido.
 */
export function stageAt(days: number, limit: number): Stage {
  if (days >= RISK_HIGH) return "likely";
  if (days >= RISK_START) return "slipping";
  return days >= limit ? "longer" : "rest";
}

/** Músculos que ya habrían pasado su descanso normal ese día. */
export function musclesPastRest(muscles: { name: string; days: number; limit: number }[], daysAhead: number) {
  return muscles.filter((m) => m.days + daysAhead >= m.limit).map((m) => m.name);
}
