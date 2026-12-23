// Todo lo que habla con Hevy pasa por aquí. Solo se usa en el servidor.
const WEB = process.env.HEVY_WEB_URL ?? "https://hevy.com";
const API = process.env.HEVY_API_URL ?? "https://api.hevyapp.com";
const PAGE_SIZE = 10; // máximo que permite la API
const MAX_PAGES = 30; // los 300 entrenos más recientes

export type HevySet = {
  type: string;
  weight_kg: number | null;
  reps: number | null;
};

export type HevyWorkout = {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  exercises: { title: string; exercise_template_id: string; sets: HevySet[] }[];
};

export type HevyTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  username?: string;
};

export class HevyError extends Error {
  constructor(public status: number) {
    super(`Hevy respondió ${status}`);
  }
}

export function getConfig() {
  const clientId = process.env.HEVY_CLIENT_ID?.trim();
  const clientSecret = process.env.HEVY_CLIENT_SECRET?.trim();
  const redirectUri = process.env.HEVY_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

export function authorizeUrl(state: string) {
  const config = getConfig();
  if (!config) return null;
  const url = new URL("/oauth/authorize", WEB);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("state", state);
  return url;
}

async function requestTokens(params: Record<string, string>): Promise<HevyTokens> {
  const config = getConfig();
  if (!config) throw new Error("Faltan variables en .env");
  const res = await fetch(new URL("/api/token", WEB), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...params,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HevyError(res.status);
  return res.json();
}

export function exchangeCode(code: string) {
  return requestTokens({
    grant_type: "authorization_code",
    code,
    redirect_uri: getConfig()?.redirectUri ?? "",
  });
}

export function refreshTokens(refreshToken: string) {
  return requestTokens({ grant_type: "refresh_token", refresh_token: refreshToken });
}

async function getPage(token: string, page: number) {
  const res = await fetch(`${API}/v1/workouts?page=${page}&pageSize=${PAGE_SIZE}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HevyError(res.status);
  return (await res.json()) as { page_count: number; workouts: HevyWorkout[] };
}

export async function getWorkouts(token: string): Promise<HevyWorkout[]> {
  const first = await getPage(token, 1);
  const all = [...first.workouts];
  const last = Math.min(first.page_count, MAX_PAGES);
  // De 4 en 4 para no saturar la API de Hevy.
  for (let page = 2; page <= last; page += 4) {
    const pages = [page, page + 1, page + 2, page + 3].filter((p) => p <= last);
    const results = await Promise.all(pages.map((p) => getPage(token, p)));
    all.push(...results.flatMap((r) => r.workouts));
  }
  return all.sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
}
