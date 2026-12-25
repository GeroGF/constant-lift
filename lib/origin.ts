import { getConfig } from "./hevy";

/** Solo se aceptan cambios pedidos desde la propia web. */
export function sameOrigin(request: Request) {
  const config = getConfig();
  return config !== null && request.headers.get("origin") === new URL(config.redirectUri).origin;
}
