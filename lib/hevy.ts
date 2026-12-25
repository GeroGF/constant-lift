// Todo lo que habla con Hevy pasa por aquí. Solo se usa en el servidor.
const WEB = process.env.HEVY_WEB_URL ?? "https://hevy.com";
const API = process.env.HEVY_API_URL ?? "https://api.hevyapp.com";

export type HevySet = {
  type: string;
  weight_kg: number | null;
  reps: number | null;
  distance_meters?: number | null;
  duration_seconds?: number | null;
};

export type HevyWorkout = {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  routine_id?: string | null;
  exercises: { title: string; exercise_template_id: string; superset_id?: number | null; sets: HevySet[] }[];
};

export type HevyRoutine = {
  id: string;
  title: string;
  exercises: { title: string; exercise_template_id: string; sets: { type: string }[] }[];
};

export type ExerciseTemplate = {
  id: string;
  type?: string;
  primary_muscle_group: string;
  secondary_muscle_groups: string[];
};

export type HevyTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  username?: string;
};

export class HevyError extends Error {
  constructor(public status: number, public code?: string) {
    super(`Hevy respondió ${status}${code ? ` (${code})` : ""}`);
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

async function getPage<T>(token: string, path: string, page: number, pageSize: number) {
  const res = await fetch(`${API}${path}?page=${page}&pageSize=${pageSize}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HevyError(res.status);
  return (await res.json()) as { page_count: number } & T;
}

async function getAll<T>(token: string, path: string, pageSize: number, maxPages: number) {
  const first = await getPage<T>(token, path, 1, pageSize);
  const pages = [first];
  const last = Math.min(first.page_count, maxPages);
  // De 4 en 4 para no saturar la API de Hevy.
  for (let page = 2; page <= last; page += 4) {
    const batch = [page, page + 1, page + 2, page + 3].filter((p) => p <= last);
    pages.push(...(await Promise.all(batch.map((p) => getPage<T>(token, path, p, pageSize)))));
  }
  return pages;
}

/** Los 300 entrenos más recientes, del más nuevo al más antiguo. */
export async function getWorkouts(token: string): Promise<HevyWorkout[]> {
  const pages = await getAll<{ workouts: HevyWorkout[] }>(token, "/v1/workouts", 10, 30);
  return pages
    .flatMap((p) => p.workouts)
    .sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
}

/** Solo las fechas de los últimos entrenos, que es lo único que necesita el aviso diario. */
export async function getWorkoutDates(token: string, maxPages = 10): Promise<string[]> {
  const pages = await getAll<{ workouts: HevyWorkout[] }>(token, "/v1/workouts", 10, maxPages);
  return pages.flatMap((p) => p.workouts.map((w) => w.start_time));
}

/** Qué músculos trabaja cada ejercicio, incluidos los que haya creado el usuario. */
export async function getExerciseTemplates(token: string): Promise<ExerciseTemplate[]> {
  const pages = await getAll<{ exercise_templates: ExerciseTemplate[] }>(token, "/v1/exercise_templates", 100, 20);
  return pages.flatMap((p) => p.exercise_templates);
}

/** Las rutinas guardadas en Hevy. */
export async function getRoutines(token: string): Promise<HevyRoutine[]> {
  const pages = await getAll<{ routines: HevyRoutine[] }>(token, "/v1/routines", 10, 20);
  return pages.flatMap((p) => p.routines);
}

export async function getWorkout(token: string, id: string): Promise<HevyWorkout> {
  const res = await fetch(`${API}/v1/workouts/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HevyError(res.status);
  const data = await res.json();
  return data.workout ?? data;
}

/**
 * Actualiza la rutina que creó Constant Lift o, si ya no existe, crea una nueva.
 * Nunca toca otras rutinas: solo se usa el id que guardamos al crearla.
 */
export async function saveRoutine(token: string, routineId: string | undefined, routine: { title: string; notes: string; exercises: object[] }) {
  const send = (method: "POST" | "PUT", path: string, body: object) =>
    fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

  let res = routineId ? await send("PUT", `/v1/routines/${encodeURIComponent(routineId)}`, { routine }) : null;
  if (res?.ok) return routineId;
  if (!res || res.status === 404) res = await send("POST", "/v1/routines", { routine: { ...routine, folder_id: null } });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new HevyError(res.status, typeof data?.error === "string" ? data.error.slice(0, 200) : undefined);
  }
  const data = await res.json().catch(() => null);
  const created = Array.isArray(data?.routine) ? data.routine[0] : (data?.routine ?? data);
  return typeof created?.id === "string" ? (created.id as string) : undefined;
}
