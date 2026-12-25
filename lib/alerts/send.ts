import { getConfig } from "../hevy";
import type { Lang } from "../i18n";
import { hash, linkToken } from "./crypto";
import { db } from "./db";
import { buildMail, type MailKind } from "./mail";

const PER_ADDRESS = 5; // al día, para que nadie use la página para molestar
const PER_DAY = 280; // Brevo permite 300 gratis

export const siteUrl = () => new URL(getConfig()!.redirectUri).origin;

export class LimitError extends Error {}

export async function sendMail(to: { id: string; email: string; lang: Lang }, what: MailKind) {
  const sql = await db();
  const key = hash(to.email);
  const [count] = await sql`
    select count(*)::int as total, (count(*) filter (where email_hash = ${key}))::int as own,
      max(at) filter (where email_hash = ${key}) as latest
    from mails where at > now() - interval '1 day'`;
  const soon = what.kind === "confirm" && count.latest && Date.now() - count.latest.getTime() < 60_000;
  if (count.own >= PER_ADDRESS || count.total >= PER_DAY || soon) throw new LimitError("límite de correos");

  const token = linkToken(to.id);
  const mail = buildMail(what, to.lang, siteUrl(), token);
  const res = await fetch(`${process.env.BREVO_API_URL ?? "https://api.brevo.com"}/v3/smtp/email`, {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!.trim(), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Constant Lift", email: process.env.EMAIL_FROM!.trim() },
      to: [{ email: to.email }],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
      headers: {
        "List-Unsubscribe": `<${siteUrl()}/api/alerts/link?do=stop&t=${token}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Brevo respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
  await sql`insert into mails (email_hash) values (${key})`;
}
