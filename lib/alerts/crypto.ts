import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

// Las claves salen del Client Secret de Hevy: así no hay otro secreto que guardar.
// Si algún día se cambia, los permisos guardados dejan de valer y hay que reconectar.
function key(use: string) {
  const secret = process.env.HEVY_CLIENT_SECRET?.trim();
  if (!secret) throw new Error("Falta HEVY_CLIENT_SECRET");
  return Buffer.from(hkdfSync("sha256", secret, "constant-lift", use, 32));
}

export function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("tokens"), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(sealed: string) {
  const raw = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key("tokens"), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

export const hash = (text: string) => createHash("sha256").update(text).digest("base64url");
export const newSecret = () => randomBytes(32).toString("base64url");

export function same(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isId = (id: string | undefined): id is string => !!id && UUID.test(id);

/** El enlace de los correos: identifica a la persona sin que haga falta iniciar sesión. */
const signature = (id: string) => createHmac("sha256", key("links")).update(id).digest("base64url");
export const linkToken = (id: string) => `${id}.${signature(id)}`;
export function readLink(token: unknown) {
  if (typeof token !== "string") return null;
  const [id, sig] = token.split(".");
  return isId(id) && sig && same(sig, signature(id)) ? id : null;
}
