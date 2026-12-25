import type { Metadata } from "next";
import { Header } from "../shell";
import { MailLink, type LinkAction } from "./link";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

const ACTIONS: LinkAction[] = ["confirm", "planned", "stop"];

export default async function LinkPage({ searchParams }: { searchParams: Promise<{ do?: string; t?: string }> }) {
  const { do: act, t } = await searchParams;
  return (
    <main>
      <Header />
      <MailLink act={ACTIONS.find((a) => a === act) ?? null} token={typeof t === "string" ? t : ""} />
    </main>
  );
}
