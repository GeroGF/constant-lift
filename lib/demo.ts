// Una persona inventada que entrena cuatro días por semana. Sirve para probar la
// página sin cuenta de Hevy: los datos son falsos, pero los cálculos son los de verdad.
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import type { Lang } from "./i18n";
import { KNOWN } from "./fresh";
import { buildView } from "./view";

const DAY = 86_400_000;

/** Días sin entrenar de cada situación: en ritmo y los tres niveles de tristeza. */
export const SCENARIOS = [0, 6, 12, 24] as const;
/** Además de los parones, el día en que se vuelve de uno largo. */
export const MOMENTS = [...SCENARIOS, "back"] as const;
export type Moment = (typeof MOMENTS)[number];
export const readMoment = (raw: string | undefined): Moment | undefined => MOMENTS.find((m) => String(m) === raw);

/** Un ejercicio que hizo unas pocas veces y dejó: así hay algo que recomendar. */
const DROPPED = { at: [30, 36, 42], lift: { id: "hipthrust", muscle: "glutes", also: ["hamstrings"], kg: 80, step: 5 } };

/** El que hacía antes del press de banca con barra: se ofrece para salir del atasco. */
const OLD = { at: [41, 44, 47, 50], lift: { id: "dumbbells", muscle: "chest", also: ["triceps"], kg: 30, step: 2 } };

/** Core hizo hasta hace unas semanas: así se ve el aviso. Sin peso, en segundos. */
const CORE = { until: 20, lift: { id: "plank", muscle: "abdominals", also: [], kg: 0, step: 1 } };

type Lift = { id: string; muscle: string; also: string[]; kg: number; step: number };
const DAYS: { id: "push" | "pull" | "legs"; lifts: Lift[] }[] = [
  { id: "push", lifts: [
    { id: "bench", muscle: "chest", also: ["triceps", "shoulders"], kg: 80, step: 2.5 },
    { id: "shoulder", muscle: "shoulders", also: ["triceps"], kg: 22, step: 2 },
    { id: "pushdown", muscle: "triceps", also: [], kg: 30, step: 2.5 },
  ] },
  { id: "pull", lifts: [
    { id: "pulldown", muscle: "lats", also: ["biceps"], kg: 65, step: 5 },
    { id: "row", muscle: "upper_back", also: ["biceps"], kg: 60, step: 5 },
    { id: "curl", muscle: "biceps", also: [], kg: 14, step: 1 },
  ] },
  { id: "legs", lifts: [
    { id: "squat", muscle: "quadriceps", also: ["glutes"], kg: 95, step: 5 },
    { id: "legcurl", muscle: "hamstrings", also: [], kg: 45, step: 5 },
    { id: "calf", muscle: "calves", also: [], kg: 60, step: 5 },
  ] },
];

const NAMES: Record<Lang, Record<string, string>> = {
  en: { push: "Push day", pull: "Pull day", legs: "Leg day", bench: "Bench Press (Barbell)", shoulder: "Shoulder Press (Dumbbell)", pushdown: "Triceps Pushdown", pulldown: "Lat Pulldown (Cable)", row: "Seated Row (Cable)", curl: "Bicep Curl (Dumbbell)", squat: "Squat (Barbell)", legcurl: "Lying Leg Curl (Machine)", calf: "Standing Calf Raise", hipthrust: "Hip Thrust (Barbell)", dumbbells: "Bench Press (Dumbbell)", plank: "Plank" },
  es: { push: "Día de empuje", pull: "Día de tirón", legs: "Pierna", bench: "Press de banca (barra)", shoulder: "Press de hombros (mancuerna)", pushdown: "Extensión de tríceps en polea", pulldown: "Jalón al pecho", row: "Remo sentado en polea", curl: "Curl de bíceps (mancuerna)", squat: "Sentadilla (barra)", legcurl: "Curl femoral tumbado", calf: "Elevación de gemelos de pie", hipthrust: "Hip thrust (barra)", dumbbells: "Press de banca (mancuerna)", plank: "Plancha" },
  fr: { push: "Jour poussée", pull: "Jour tirage", legs: "Jambes", bench: "Développé couché (barre)", shoulder: "Développé épaules (haltères)", pushdown: "Extension triceps à la poulie", pulldown: "Tirage vertical", row: "Tirage horizontal à la poulie", curl: "Curl biceps (haltères)", squat: "Squat (barre)", legcurl: "Leg curl allongé", calf: "Mollets debout", hipthrust: "Hip thrust (barre)", dumbbells: "Développé couché (haltères)", plank: "Gainage (planche)" },
  de: { push: "Push-Tag", pull: "Pull-Tag", legs: "Beintag", bench: "Bankdrücken (Langhantel)", shoulder: "Schulterdrücken (Kurzhantel)", pushdown: "Trizepsdrücken am Kabel", pulldown: "Latzug", row: "Rudern am Kabel", curl: "Bizepscurl (Kurzhantel)", squat: "Kniebeuge (Langhantel)", legcurl: "Beinbeuger liegend", calf: "Wadenheben stehend", hipthrust: "Hip Thrust (Langhantel)", dumbbells: "Bankdrücken (Kurzhantel)", plank: "Unterarmstütz" },
  it: { push: "Giorno di spinta", pull: "Giorno di tirata", legs: "Gambe", bench: "Panca piana (bilanciere)", shoulder: "Spinte spalle (manubri)", pushdown: "Push down tricipiti", pulldown: "Lat machine", row: "Pulley basso", curl: "Curl bicipiti (manubri)", squat: "Squat (bilanciere)", legcurl: "Leg curl sdraiato", calf: "Calf in piedi", hipthrust: "Hip thrust (bilanciere)", dumbbells: "Panca piana (manubri)", plank: "Plank" },
  pt: { push: "Dia de empurrar", pull: "Dia de puxar", legs: "Pernas", bench: "Supino reto (barra)", shoulder: "Desenvolvimento (halteres)", pushdown: "Tríceps na polia", pulldown: "Puxada alta", row: "Remada baixa", curl: "Rosca direta (halteres)", squat: "Agachamento (barra)", legcurl: "Mesa flexora", calf: "Panturrilha em pé", hipthrust: "Elevação pélvica (barra)", dumbbells: "Supino reto (halteres)", plank: "Prancha" },
};

/** Cómo llama Hevy a cada músculo. */
const HEVY: Record<string, string> = { Chest: "chest", Shoulders: "shoulders", Triceps: "triceps", Back: "lats", Biceps: "biceps", Quads: "quadriceps", Hamstrings: "hamstrings", Glutes: "glutes", Calves: "calves", Core: "abdominals" };

/** Descansos entre entrenos, de atrás hacia delante: cuatro por semana, con un parón antiguo. */
const RESTS = [1, 2, 1, 3];
const PAST_BREAK = { after: 27, days: 7 };
/** Antes de la racha, un parón de tres semanas: así la vuelta tiene de dónde aprender. `back` es cómo volvió en cada ronda. */
const LONG_BREAK = { after: 61, days: 21, back: [0.95, 0.87] };
const SESSIONS = 80;

export function demoData(lang: Lang, moment: Moment, now: number) {
  const name = NAMES[lang];
  const workouts: HevyWorkout[] = [];
  for (let i = 0, ago = moment === "back" ? 0 : moment; i < SESSIONS; i++) {
    const day = DAYS[(SESSIONS - i) % DAYS.length];
    const start = now - ago * DAY - (3 * 60 + ((i * 17) % 40)) * 60_000;
    // El peso sube un escalón cada seis semanas o así, y se repite entre medias.
    const steps = Math.floor(i / 19);
    // De vez en cuando se salta el último ejercicio, como cualquiera.
    const lifts: Lift[] = i % 7 === 1 ? day.lifts.slice(0, -1) : DROPPED.at.includes(i) ? [...day.lifts, DROPPED.lift] : OLD.at.includes(i) ? [...day.lifts, OLD.lift] : day.id === "pull" && i > CORE.until ? [...day.lifts, CORE.lift] : day.lifts;
    workouts.push({
      id: `demo-${i}`,
      title: name[day.id],
      routine_id: day.id,
      start_time: new Date(start).toISOString(),
      end_time: new Date(start + (52 + ((i * 11) % 23)) * 60_000).toISOString(),
      exercises: lifts.map((lift, k) => {
        const round = Math.floor((LONG_BREAK.after - i) / DAYS.length);
        const easier = i <= LONG_BREAK.after ? (LONG_BREAK.back.at(-1 - round) ?? 1) : 1;
        const kg = Math.round(((lift.kg - steps * lift.step) * easier) / lift.step) * lift.step;
        // Los dos últimos press de hombros costaron más de la cuenta: así se ve también un peso que baja.
        // El press de banca lleva semanas igual; en los demás, las repeticiones suben poco a poco hasta el siguiente peso.
        const more = lift.id === "bench" ? 0 : Math.floor((18 - (i % 19)) / (k === 1 ? 12 : 9));
        const reps = lift.id === "shoulder" && i < DAYS.length * 2 ? [7, 6, 5] : [8 + more, 8 + more, (i + k) % 4 === 1 ? 7 + more : 8 + more];
        return {
          title: name[lift.id],
          exercise_template_id: lift.id,
          superset_id: null,
          sets: [
            ...(k === 0 ? [{ type: "warmup", weight_kg: 20, reps: 10 }] : []),
            ...(lift.id === "plank"
              ? [40, 40, 30].map((s) => ({ type: "normal", weight_kg: null, reps: null, duration_seconds: s }))
              : reps.map((r) => ({ type: "normal", weight_kg: kg, reps: r }))),
          ],
        };
      }),
    });
    if (i === 0 && moment === "back") ago += 24;
    else ago += i === LONG_BREAK.after ? LONG_BREAK.days : i === PAST_BREAK.after ? PAST_BREAK.days : RESTS[i % RESTS.length];
  }
  const mine = [...DAYS.flatMap((d) => d.lifts), DROPPED.lift, OLD.lift, CORE.lift];
  const templates: ExerciseTemplate[] = [
    ...mine.map((l) => ({ id: l.id, primary_muscle_group: l.muscle, secondary_muscle_groups: l.also })),
    // Y los conocidos de Hevy, menos los que ya hace, para poder cambiar y añadir como con una cuenta.
    ...Object.entries(KNOWN).flatMap(([muscle, list]) => list.filter(([, title]) => !Object.values(NAMES.en).includes(title))
      .map(([id, title, , type]) => ({ id, title, type, primary_muscle_group: HEVY[muscle], secondary_muscle_groups: [] }))),
  ];
  return { workouts, templates };
}

export function demoView(lang: Lang, moment: Moment, now: number) {
  const { workouts, templates } = demoData(lang, moment, now);
  return buildView(workouts, templates, now)!;
}
