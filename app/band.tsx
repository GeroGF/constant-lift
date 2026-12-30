"use client";

import { BANDS, COATS, COST, type Band, type Coat, type Look, type Progress, type Streak } from "@/lib/band";
import { useState } from "react";
import { More } from "./more";
import { useLang } from "./lang";
import { shareCard, type Card } from "./share";

export function Flame() {
  return (
    <svg className="fire" viewBox="0 0 48 56" width="60" height="70" aria-hidden="true">
      <path className="flame" d="M25 3c2 8 15 14 15 30a16 16 0 0 1-32 1c0-7 4-11 6-16 1 4 3 6 5 7 1-8 0-15 6-22Z" />
      <path className="ember" d="M24.5 28c1 5 7 7 7 14a7.5 7.5 0 0 1-15 0c0-6 6-8 8-14Z" />
    </svg>
  );
}

/** Dibuja la imagen y abre el menú de compartir, o la descarga. */
export function ShareButton({ card, label }: { card: Card; label: string }) {
  const s = useLang().t.streak;
  const [state, setState] = useState<"busy" | "saved" | "failed" | null>(null);
  async function share() {
    setState("busy");
    const result = await shareCard(card).catch(() => "failed" as const);
    setState(result === "saved" || result === "failed" ? result : null);
  }
  return (
    <div className="share">
      <button className="button" disabled={state === "busy"} onClick={share}>{label}</button>
      {(state === "saved" || state === "failed") && <span role="status">{state === "saved" ? s.saved : s.failed}</span>}
    </div>
  );
}

/** Las semanas seguidas y los días de esta. El fuego se enciende con el primer entreno de la semana. */
/** En un parón no se ofrece compartir: `card` llega vacío. */
export function StreakCard({ streak, best, count, card }: { streak: Streak; best: number; count: string; card: Card | null }) {
  const { t, f } = useLang();
  const s = t.streak;
  const lit = streak.thisWeek.includes(true);
  const text = streak.frozen && streak.weeks > 0 ? s.frozen : streak.weeks === 0 ? s.start : lit ? "" : s.risk;
  return (
    <section className="streak" aria-label={s.label} data-lit={lit ? "" : undefined}>
      <div className="streak-top">
        <Flame />
        <p><strong>{count}</strong>{s.weeks(streak.weeks)}</p>
      </div>
      <ol>
        {f.weekdays.map((d, i) => (
          <li key={d} data-done={streak.thisWeek[i] ? "" : undefined}>
            <i aria-hidden="true" />
            {d}{streak.thisWeek[i] && <span className="sr-only">, {s.trained}</span>}
          </li>
        ))}
      </ol>
      {(text || best > streak.weeks) && <p>{text}{best > streak.weeks && ` ${s.best(best)}`}</p>}
      {card && streak.weeks > 0 && <ShareButton card={card} label={s.share} />}
    </section>
  );
}

/** Los dos tonos de la tela de cada cinta: la luz y la sombra. La dorada, además, brilla. */
const DISC: Record<Band, [string, string]> = {
  white: ["#fdfdfe", "#d1d2e4"], yellow: ["#fef033", "#fbbc14"], orange: ["#fd7a18", "#ff4e06"], green: ["#1cd661", "#03aa47"],
  blue: ["#1a79fd", "#0d4bfb"], black: ["#464644", "#282827"], gold: ["url(#gold-light)", "url(#gold-shade)"],
};
const SHINE = {
  light: [[0, "#e2b550"], [0.2, "#f1c95d"], [0.33, "#fff6bd"], [0.43, "#f3cd62"], [0.68, "#e9bd55"], [0.8, "#fdeb9c"], [1, "#dcae48"]],
  shade: [[0, "#b98527"], [0.33, "#ecc766"], [0.45, "#cd9b35"], [0.8, "#e2b550"], [1, "#b98527"]],
} as const;
const RX = 70;
const RY = 19;

/** El último disco que se ha puesto esta semana. */
const FRESH = ["#ff5b4b", "#d6281c"];

/** La pila de una semana: los discos ganados, de abajo arriba, y los que faltan, a rayas. */
function Pile({ of, on, band, fresh }: { of: number; on: number; band: Band; fresh: boolean }) {
  const ink = { stroke: "#0b0d18", strokeWidth: 3.5 };
  const thick = of > 5 ? 17 : of > 4 ? 20 : 24;
  const topOf = (i: number) => RY + 4 + (of - i - 1) * thick;
  const sideOf = (i: number) => `M4 ${topOf(i)}v${thick}a${RX} ${RY} 0 0 0 ${2 * RX} 0v${-thick}`;
  const height = 2 * (RY + 4) + of * thick;
  const discs = Array.from({ length: of }, (_, i) => i);
  const last = topOf(on - 1);
  const toneOf = (i: number) => (fresh && i === on - 1 ? FRESH : DISC[band]);
  return (
    <svg viewBox={`0 0 148 ${height}`} width="148" height={height}>
      {band === "gold" && (
        <defs>
          {(["light", "shade"] as const).map((k) => (
            <linearGradient key={k} id={`gold-${k}`} gradientUnits="userSpaceOnUse" x1="4" y1="0" x2="144" y2="16">
              {SHINE[k].map(([at, color]) => <stop key={at} offset={at} stopColor={color} />)}
            </linearGradient>
          ))}
        </defs>
      )}
      {/* El borde blanco de las cintas, como línea: Safari no aplica filtros dentro de un SVG. */}
      {on > 0 && <path d={`M4 ${last}v${on * thick}a${RX} ${RY} 0 0 0 ${2 * RX} 0v${-on * thick}a${RX} ${RY} 0 0 0 ${-2 * RX} 0z`} fill="none" stroke="#fff" strokeWidth="7" />}
      {discs.slice(0, on).map((i) => {
        const y = topOf(i);
        const [light, shade] = toneOf(i);
        return (
          <g key={i}>
            <path d={`${sideOf(i)}z`} fill={light} />
            <path d={`M4 ${y + thick * 0.6}C24 ${y + thick * 1.45} 62 ${y + thick * 1.6} 88 ${y + thick * 1.35}S132 ${y + thick * 0.6} 144 ${y + 5}V${y + thick}A${RX} ${RY} 0 0 1 4 ${y + thick}Z`} fill={shade} />
            <path d={`${sideOf(i)}z`} fill="none" {...ink} />
            <ellipse cx="74" cy={y} rx={RX} ry={RY} fill={light} {...ink} />
          </g>
        );
      })}
      {on > 0 && (
        <>
          <path d={`M24 ${last}a50 12.5 0 0 0 100 0a50 9 0 0 1-100 0z`} fill={toneOf(on - 1)[1]} />
          <ellipse cx="74" cy={last} rx="50" ry="12.5" fill="none" stroke="#0b0d18" strokeWidth="2" opacity="0.35" />
          <ellipse cx="74" cy={last} rx="13" ry="4.5" fill="#0b0d18" />
        </>
      )}
      {/* Por delante de los ganados: por detrás, las rayas se cortaban a medias. */}
      {on < of && (
        <g fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="7 6.5" strokeLinecap="round">
          <ellipse cx="74" cy={topOf(of - 1)} rx={RX} ry={RY} />
          <path d={`M4 ${topOf(of - 1) + 6}V${topOf(on) + thick}M144 ${topOf(of - 1) + 6}V${topOf(on) + thick}`} />
          {discs.slice(on > 0 ? on + 1 : 0).map((i) => <path key={i} d={`M4 ${topOf(i) + thick}a${RX} ${RY} 0 0 0 ${2 * RX} 0`} />)}
        </g>
      )}
    </svg>
  );
}

type BandProps = { progress: Progress; isNew: boolean; /** Con el punto de lo que aún no se ha mirado. */ bang: boolean; newCoat: boolean; look: Look; coat: Coat; ask: boolean };

/** Las cintas ganadas, la siguiente y las que aún son sorpresa, y cuánto falta para subir. */
export function BandCard({ progress, isNew, bang, newCoat, look, coat, ask }: BandProps) {
  const { t } = useLang();
  const b = t.band;
  const { band, pile, discs, of, done, target, extra } = progress;
  // La semana de la vuelta se lleva la del amanecer, y después vuelve la propia.
  const back = look === "sunrise";
  const worn: Look = back ? "sunrise" : band;
  const at = BANDS.indexOf(band);
  const gold = band === "gold";
  // Después de la última dorada, la de Rupert dorado, ya no queda nada.
  const top = gold && coat === COATS.at(-1);
  const left = of - discs;
  const piles = Array.from({ length: COST[band] }, (_, i) => Math.min(pile, Math.max(0, discs - i * pile)));
  // Siempre tres: normalmente la anterior, la puesta y la siguiente. Tras la dorada, lo que viene es otro Rupert.
  const start = Math.min(Math.max(at - 1, 0), BANDS.length - (gold && !top ? 2 : 3));
  const row: (Look | "cat")[] = back ? ["sunrise", ...BANDS.slice(at, at + 2)] : BANDS.slice(start, start + 3);
  if (gold && !top) row.push("cat");
  return (
    <section id="band" className="band-card" data-new={isNew && !back ? "" : undefined} aria-labelledby="band-title">
      <div className="band-top">
        <div>
          <h2 id="band-title">{newCoat ? b.newCoat : isNew && !back ? b.fresh(b.names[band]) : b.names[worn]}</h2>
          {/* Sin objetivo no hay nada que contar todavía. */}
          {ask ? <p>{t.start.band}</p> : (
            <>
              <p>{back && `${b.returns(b.names[band])} `}{top ? b.top : gold ? b.nextCat(left) : b.next(left)}</p>
              {target > 0 && <p>{done < target ? b.week(done, target) : extra ? b.extra[extra] : b.counted}</p>}
            </>
          )}
        </div>
        {!ask && !top && (
          <div className="stack" data-piles={piles.length} aria-hidden="true">
            {piles.map((on, i) => (
              <div key={i}>
                <Pile of={pile} on={on} band={band} fresh={done > 0 && on > 0 && discs <= (i + 1) * pile} />
                {piles.length > 1 && b.pile(i + 1)}
              </div>
            ))}
          </div>
        )}
      </div>
      <ol className="bands" data-worn={row.indexOf(worn)}>
        {row.map((name) => {
          if (name === "cat") return (
            <li key={name} data-secret="">
              <div className="belt next-cat"><img src="/headbands/cat-dark.webp" alt="" width="380" height="345" /><b aria-hidden="true">?</b></div>
              <strong>{b.secret}</strong>
            </li>
          );
          const secret = name !== "sunrise" && BANDS.indexOf(name) > at;
          return (
            <li key={name} data-secret={secret ? "" : undefined} aria-current={name === worn ? "step" : undefined}>
              <div className="belt"><img src={`/headbands/${name}${secret ? "-dark" : ""}.webp`} alt="" width="320" height="118" />{secret && <b aria-hidden="true">?</b>}{bang && name === band && <i className="new-dot" aria-hidden="true">!</i>}</div>
              <strong>{secret ? b.secret : b.names[name]}</strong>
            </li>
          );
        })}
      </ol>
      {/* Debajo de todo: al abrirlo no mueve las cintas. */}
      <More label={t.more.rules}><p>{b.rule}</p></More>
    </section>
  );
}
