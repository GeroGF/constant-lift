/** Lo que se puede abrir directamente desde un correo: `/?open=session`. */
const OPEN = ["session", "phase", "trip"] as const;
export type Open = (typeof OPEN)[number];
export const isOpen = (value: unknown): value is Open => OPEN.includes(value as Open);
