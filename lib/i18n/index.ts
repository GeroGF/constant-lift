import type { Unit } from "../comeback";
import { de } from "./de";
import { en, type Messages } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";
import { pt } from "./pt";

/** Para añadir un idioma: un archivo como `en.ts` y una línea en cada lista. */
export const MESSAGES = { en, es, fr, de, it, pt };
export type Lang = keyof typeof MESSAGES;
export type { Messages };

export const LANGUAGES: Record<Lang, string> = {
  en: "English", es: "Español", fr: "Français", de: "Deutsch", it: "Italiano", pt: "Português",
};
const LOCALES: Record<Lang, string> = { en: "en-GB", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-BR" };

export const LANG_COOKIE = "lang";
export const isLang = (value: unknown): value is Lang => typeof value === "string" && Object.hasOwn(MESSAGES, value);

/** El idioma elegido a mano o, si no hay, el primero del navegador que tengamos. */
export function pickLang(chosen: string | undefined, accept: string | null): Lang {
  if (isLang(chosen)) return chosen;
  const wanted = (accept ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((w) => w.q > 0)
    .sort((a, b) => b.q - a.q);
  return wanted.map((w) => w.lang).find(isLang) ?? "en";
}

const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Fechas, números y pesos, escritos como en cada idioma. */
function makeFormat(locale: string) {
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  const compact = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const full = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" });
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const oneDecimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const kilos = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return {
    longDay: (date: Date) => long.format(date),
    shortDay: (date: Date) => short.format(date),
    fullDay: (date: Date) => full.format(date),
    dayAndYear: (date: Date) => compact.format(date),
    month: (date: Date) => capital(month.format(date)),
    // El 1 de enero de 2024 fue lunes.
    weekdays: Array.from({ length: 7 }, (_, i) => capital(weekday.format(Date.UTC(2024, 0, i + 1)).replace(".", ""))),
    time: (date: Date) => time.format(date),
    number: (n: number) => number.format(n),
    oneDecimal: (n: number) => oneDecimal.format(n),
    whole: (n: number) => whole.format(n),
    weight: (kg: number, unit: Unit) => `${kilos.format(unit === "lb" ? kg / 0.45359237 : kg)} ${unit}`,
    capital,
  };
}
export type Format = ReturnType<typeof makeFormat>;

const formats = new Map<Lang, Format>();
export function formatFor(lang: Lang) {
  let format = formats.get(lang);
  if (!format) formats.set(lang, (format = makeFormat(LOCALES[lang])));
  return format;
}
