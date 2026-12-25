/** Lo que se puede abrir directamente desde un aviso o un correo: `/?open=session`.
 * `push` abre la sesión fácil y deja a mano el botón de no avisar más. */
const OPEN = ["session", "phase", "trip", "push"] as const;
export type Open = (typeof OPEN)[number];
export const isOpen = (value: unknown): value is Open => OPEN.includes(value as Open);
