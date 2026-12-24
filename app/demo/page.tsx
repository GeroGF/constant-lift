import { isScenario } from "@/lib/demo";
import { Header } from "../shell";
import { Demo } from "./demo";

/** Se puede abrir directamente en un momento concreto, por ejemplo `/demo?days=24`. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const days = Number((await searchParams).days);
  return (
    <main>
      <Header />
      <Demo now={Date.now()} initial={isScenario(days) ? days : 6} />
    </main>
  );
}
