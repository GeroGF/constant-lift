// Ejercicios que la persona no ha hecho nunca, para los músculos que no entrena.
import { GEAR } from "./gym";
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { mainMuscle } from "./muscles";

type Gear = keyof typeof GEAR | "none";
/** Conocidos y fáciles de empezar, con el código y el nombre que tienen en Hevy. El primero es el más sencillo. */
export const KNOWN: Record<string, [id: string, title: string, gear: Gear, type?: string][]> = {
  Chest: [["7EB3F7C3", "Chest Press (Machine)", "machine"], ["3601968B", "Bench Press (Dumbbell)", "dumbbell"], ["79D0BB3A", "Bench Press (Barbell)", "barbell"], ["78683336", "Chest Fly (Machine)", "machine"]],
  Shoulders: [["422B08F1", "Lateral Raise (Dumbbell)", "dumbbell"], ["9237BAD1", "Seated Shoulder Press (Machine)", "machine"], ["878CD1D0", "Shoulder Press (Dumbbell)", "dumbbell"], ["7B8D84E8", "Overhead Press (Barbell)", "barbell"]],
  Triceps: [["93A552C6", "Triceps Pushdown", "machine"], ["94B7239B", "Triceps Rope Pushdown", "machine"], ["3765684D", "Triceps Extension (Dumbbell)", "dumbbell"], ["21310F5F", "Triceps Extension (Cable)", "machine"]],
  Back: [["6A6C31A5", "Lat Pulldown (Cable)", "machine"], ["1DF4A847", "Seated Row (Machine)", "machine"], ["F1E57334", "Dumbbell Row", "dumbbell"], ["55E6546F", "Bent Over Row (Barbell)", "barbell"]],
  Biceps: [["37FCC2BB", "Bicep Curl (Dumbbell)", "dumbbell"], ["7E3BC8B6", "Hammer Curl (Dumbbell)", "dumbbell"], ["A5AC6449", "Bicep Curl (Barbell)", "barbell"], ["36E8F14E", "Hammer Curl (Cable)", "machine"]],
  Quads: [["C7973E0E", "Leg Press (Machine)", "machine"], ["75A4F6C4", "Leg Extension (Machine)", "machine"], ["3D0C7C75", "Goblet Squat", "dumbbell"], ["B537D09F", "Lunge (Dumbbell)", "dumbbell"]],
  Hamstrings: [["11A123F3", "Seated Leg Curl (Machine)", "machine"], ["B8127AD1", "Lying Leg Curl (Machine)", "machine"], ["72CFFAD5", "Romanian Deadlift (Dumbbell)", "dumbbell"], ["2B4B7310", "Romanian Deadlift (Barbell)", "barbell"]],
  Glutes: [["68CE0B9B", "Hip Thrust (Machine)", "machine"], ["D57C2EC7", "Hip Thrust (Barbell)", "barbell"], ["CBA02382", "Glute Kickback (Machine)", "machine"]],
  Calves: [["06745E58", "Standing Calf Raise", "machine"], ["062AB91A", "Seated Calf Raise", "machine"], ["47B9DF13", "Calf Extension (Machine)", "machine"]],
  Core: [["C6C9B8A0", "Plank", "none", "duration"], ["DCF3B31B", "Crunch", "none", "reps_only"], ["09C9F635", "Lying Leg Raise", "none", "reps_only"], ["23A48484", "Cable Crunch", "machine"], ["F8356514", "Hanging Leg Raise", "none", "reps_only"], ["EB43ADD4", "Crunch (Machine)", "machine"], ["99D5F10E", "Ab Wheel", "none", "reps_only"]],
};

export type Choice = { id: string; title: string; /** Cómo se mide en Hevy: con peso, solo repeticiones o segundos. */ type?: string };
export type Fresh = Record<string, Choice[]>;

/** Para cada músculo, los de la lista que existen en su Hevy y no ha hecho nunca. Primero los que encajan con el material que usa. */
export function freshFor(workouts: HevyWorkout[], templates: ExerciseTemplate[]): Fresh {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const used = new Map(workouts.flatMap((w) => w.exercises.map((e) => [e.exercise_template_id, e.title] as const)));
  const titles = [...used.values()].join("\n");
  return Object.fromEntries(Object.entries(KNOWN).flatMap(([muscle, list]) => {
    // Hevy puede quitar o cambiar un ejercicio: solo vale si sigue ahí y es de ese músculo.
    const real = list.filter(([id]) => mainMuscle(byId.get(id)) === muscle && !used.has(id));
    // Quien solo entrena con mancuernas no tiene por qué tener una máquina a mano.
    const handy = (gear: Gear) => gear === "none" || GEAR[gear].test(titles);
    const sorted = [...real.filter(([, , gear]) => handy(gear)), ...real.filter(([, , gear]) => !handy(gear))];
    return sorted.length ? [[muscle, sorted.map(([id, title, , type]) => ({ id, title: byId.get(id)!.title ?? title, type: byId.get(id)!.type ?? type }))]] : [];
  }));
}
