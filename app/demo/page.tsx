import { readMoment } from "@/lib/demo";
import { Footer, Header } from "../shell";
import { Demo } from "./demo";

/** Se puede abrir directamente en un momento concreto, por ejemplo `/demo?days=24`. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days } = await searchParams;
  return (
    <main>
      <Header help join />
      <Demo now={Date.now()} initial={readMoment(days) ?? 6} />
      <Footer />
    </main>
  );
}
