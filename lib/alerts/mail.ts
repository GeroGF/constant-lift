import { MESSAGES, type Lang } from "../i18n";
import type { Kind } from "../muscles";

export type MailKind = { kind: "confirm" } | { kind: "break"; level: 1 | 2; days: number; easy?: Kind } | { kind: "lost" };
export type Mail = { subject: string; html: string; text: string };

const COLORS = { bg: "#e9f1fe", sky: "#9ec8fa", ink: "#1f3058", main: "#38548f", soft: "#4f628c", well: "#dfe9fb" };
const FONT = "'Trebuchet MS', Verdana, Arial, sans-serif";

/** El correo entero. No usa nada del servidor: la página lo enseña tal cual como ejemplo. */
export function buildMail(what: MailKind, lang: Lang, base: string, token: string): Mail {
  const t = MESSAGES[lang];
  const page = (act: string) => `${base}/alerts?do=${act}&t=${token}`;
  const parts =
    what.kind === "confirm"
      ? { ...t.mail.confirm, cat: "happy", main: { label: t.mail.confirm.button, url: page("confirm") }, others: [], note: t.mail.confirm.ignore }
      : what.kind === "lost"
        ? { ...t.mail.lost, cat: "sad", main: { label: t.mail.lost.button, url: `${base}/` }, others: [], note: t.mail.why }
        : {
            subject: t.says.off.title[what.level - 1](what.days),
            title: t.says.off.title[what.level - 1](what.days),
            text: what.easy ? t.alerts.ready(what.easy === "mixed" ? null : t.kinds[what.easy].toLowerCase()) : what.level === 1 ? t.mail.first : t.says.off.long,
            cat: what.level === 1 ? "sad" : "very-sad",
            main: { label: t.replies.easy, url: `${base}/?open=session` },
            others: [
              { label: t.replies.planned, url: page("planned") },
              { label: t.replies.busy, url: `${base}/?open=phase` },
              { label: t.replies.away, url: `${base}/?open=trip` },
            ],
            note: t.mail.why,
          };
  const stop = what.kind === "confirm" ? null : { label: t.mail.stop, url: page("stop") };

  const small = `font:14px/1.5 ${FONT};color:${COLORS.soft}`;
  const html = `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(parts.subject)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.bg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.bg}"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td align="center" style="padding-bottom:18px"><img src="${base}/wordmark.png" width="220" alt="Constant Lift" style="display:block;width:220px;height:auto;border:0"></td></tr>
<tr><td align="center" style="background:${COLORS.sky};border:2px solid ${COLORS.ink};border-radius:26px;padding:26px 24px 28px">
<img src="${base}/mail-${parts.cat}.png" width="230" alt="" style="display:block;width:230px;height:auto;border:0;margin:0 auto 18px">
<h1 style="margin:0;font:bold 25px/1.25 ${FONT};color:${COLORS.ink}">${esc(parts.title)}</h1>
<p style="margin:12px 0 22px;font:16px/1.5 ${FONT};color:${COLORS.ink}">${esc(parts.text)}</p>
<a href="${esc(parts.main.url)}" style="display:inline-block;padding:14px 26px;border-radius:15px;background:${COLORS.main};color:#ffffff;font:bold 17px/1.2 ${FONT};text-decoration:none">${esc(parts.main.label)}</a>
${parts.others.length ? `<p style="margin:20px 0 0">${parts.others.map((o) => `<a href="${esc(o.url)}" style="display:inline-block;margin:4px;padding:10px 14px;border-radius:12px;background:${COLORS.well};color:${COLORS.ink};font:15px/1.2 ${FONT};text-decoration:none">${esc(o.label)}</a>`).join(" ")}</p>` : ""}
</td></tr>
<tr><td align="center" style="padding:18px 10px 0"><p style="margin:0;${small}">${esc(parts.note)}${stop ? ` <a href="${esc(stop.url)}" style="color:${COLORS.soft}">${esc(stop.label)}</a>` : ""}</p>
<p style="margin:8px 0 0;${small}">${esc(t.landing.disclaimer)}</p></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    parts.title,
    parts.text,
    ...[parts.main, ...parts.others].map((l) => `${l.label}: ${l.url}`),
    parts.note,
    ...(stop ? [`${stop.label}: ${stop.url}`] : []),
    t.landing.disclaimer,
  ].join("\n\n");
  return { subject: parts.subject, html, text };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
