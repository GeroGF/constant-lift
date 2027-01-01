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

export type ExerciseTemplate = {
  id: string;
  title?: string;
  type?: string;
  primary_muscle_group: string;
  secondary_muscle_groups: string[];
};

export type HevyTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  username?: string;
  /** Con él se identifica a la persona cuando Hevy avisa de un entreno nuevo. */
  user_id?: string;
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
  const ask = () => fetch(`${API}${path}?page=${page}&pageSize=${pageSize}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  let res = await ask();
  // Un tropiezo o demasiadas peticiones a la vez: se espera un poco y se prueba otra vez.
  if (res.status === 429 || res.status >= 500) {
    const wait = Number(res.headers.get("retry-after"));
    await new Promise((done) => setTimeout(done, wait > 0 && wait <= 5 ? wait * 1000 : 1000));
    res = await ask();
  }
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

/** Los 360 entrenos más recientes, del más nuevo al más antiguo. */
export async function getWorkouts(token: string, maxPages = 36): Promise<HevyWorkout[]> {
  const pages = await getAll<{ workouts: HevyWorkout[] }>(token, "/v1/workouts", 10, maxPages);
  return pages
    .flatMap((p) => p.workouts)
    .sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
}

/** De los últimos entrenos, solo cuáles son y cuándo fueron: es lo único que necesitan los avisos. */
export async function getWorkoutTimes(token: string, maxPages = 10): Promise<{ id: string; start: string }[]> {
  const pages = await getAll<{ workouts: HevyWorkout[] }>(token, "/v1/workouts", 10, maxPages);
  return pages.flatMap((p) => p.workouts.map((w) => ({ id: w.id, start: w.start_time })));
}
export const getWorkoutDates = async (token: string, maxPages?: number) => (await getWorkoutTimes(token, maxPages)).map((w) => w.start);

/** Qué músculos trabaja cada ejercicio, incluidos los que haya creado el usuario. */
export async function getExerciseTemplates(token: string): Promise<ExerciseTemplate[]> {
  const pages = await getAll<{ exercise_templates: ExerciseTemplate[] }>(token, "/v1/exercise_templates", 100, 20);
  return pages.flatMap((p) => p.exercise_templates);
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

export type NewRoutine = { title: string; notes: string; exercises: { exercise_template_id: string }[] };
type Listed = { id: string; title: string; updated_at?: string; exercises?: { exercise_template_id: string; rest_seconds?: number | string | null }[] };

/** Las rutinas de la cuenta, de la más reciente a la más antigua. */
async function getRoutines(token: string): Promise<Listed[]> {
  const time = (r: Listed) => Date.parse(r.updated_at ?? "") || 0;
  try {
    const pages = await getAll<{ routines: Listed[] }>(token, "/v1/routines", 10, 20);
    return pages.flatMap((p) => p.routines ?? []).filter((r) => typeof r.title === "string").sort((a, b) => time(b) - time(a));
  } catch (error) {
    // Sin permiso para leerlas o sin ninguna todavía. Con otro fallo no se sigue: se crearía una repetida.
    if (error instanceof HevyError && [403, 404].includes(error.status)) return [];
    throw error;
  }
}

/** El descanso entre series que la persona tiene puesto en cada ejercicio: primero en esta rutina y luego en las suyas. */
function withRests(exercises: NewRoutine["exercises"], routines: Listed[], mine: string | undefined) {
  const order = [...routines.filter((r) => r.id === mine), ...routines.filter((r) => r.id !== mine)].flatMap((r) => r.exercises ?? []);
  return exercises.map((e) => {
    const seconds = Number(order.find((o) => o.exercise_template_id === e.exercise_template_id && Number(o.rest_seconds) > 0)?.rest_seconds);
    return { ...e, rest_seconds: seconds > 0 && seconds <= 3600 ? Math.round(seconds) : null };
  });
}

/**
 * Guarda siempre en la misma rutina y solo crea una si no hay ninguna nuestra.
 * Al crearla, Hevy puede responder sin decir su id, y en otro navegador no se conoce:
 * entonces se busca en la cuenta por su título. Las demás rutinas no se tocan.
 */
export async function saveRoutine(token: string, known: string | null | undefined, plan: NewRoutine, ours: (title: string) => boolean) {
  const routines = await getRoutines(token);
  const found = (routines.find((r) => r.id === known) ?? routines.find((r) => ours(r.title)))?.id;
  const routine = { ...plan, exercises: withRests(plan.exercises, routines, found) };
  const send = (method: "POST" | "PUT", path: string, body: object) =>
    fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  const failed = async (res: Response) => {
    const data = await res.json().catch(() => null);
    return new HevyError(res.status, typeof data?.error === "string" ? data.error.slice(0, 200) : undefined);
  };
  /** Falso si esa rutina ya no existe. */
  const update = async (id: string) => {
    const res = await send("PUT", `/v1/routines/${encodeURIComponent(id)}`, { routine });
    if (!res.ok && res.status !== 404) throw await failed(res);
    return res.ok;
  };

  if (found && (await update(found))) return found;
  // Puede que no deje leer las rutinas, pero sí escribir en la que ya se conoce.
  if (known && known !== found && (await update(known))) return known;

  const res = await send("POST", "/v1/routines", { routine: { ...routine, folder_id: null } });
  if (!res.ok) throw await failed(res);
  const data = await res.json().catch(() => null);
  const created = Array.isArray(data?.routine) ? data.routine[0] : (data?.routine ?? data);
  if (typeof created?.id === "string") return created.id as string;
  return (await getRoutines(token).catch(() => [])).find((r) => ours(r.title))?.id;
}
