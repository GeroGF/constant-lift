import { useState } from "react";

type Status = { kind: "idle" | "saving" | "saved" | "error"; error?: string };

/** Guardar una rutina en Hevy. En la demo solo lo parece: no se envía nada. */
export function useSave(url: string, body: object, demo?: boolean) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  // Lo guardado deja de coincidir en cuanto se cambia algo.
  const key = JSON.stringify(body);
  const [savedKey, setSavedKey] = useState("");
  const saved = status.kind === "saved" && savedKey === key;

  async function save() {
    const done = () => {
      setSavedKey(key);
      setStatus({ kind: "saved" });
    };
    if (demo) return done();
    setStatus({ kind: "saving" });
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: key });
      if (res.ok) done();
      else setStatus({ kind: "error", error: (await res.json().catch(() => ({}))).error });
    } catch {
      setStatus({ kind: "error" });
    }
  }
  return { status, saved, save };
}
