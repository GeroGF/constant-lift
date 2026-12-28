// Activar y apagar los avisos en este dispositivo.
export type PushSupport = "ok" | "ios" | "blocked" | "none";

export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Abierta desde su icono, no desde el navegador. */
export const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

export function pushSupport(): PushSupport {
  if (isIos() && !isInstalled()) return "ios";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "none";
  return Notification.permission === "denied" ? "blocked" : "ok";
}

/** Pide permiso y devuelve la suscripción. Hay que llamarla justo al pulsar el botón. */
export async function subscribe(publicKey: string) {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  return subscription.toJSON();
}

/** Si los avisos se quitaron desde los ajustes del móvil, la web tiene que saberlo. */
export async function stillSubscribed() {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return false;
  const registration = await navigator.serviceWorker.getRegistration();
  return Boolean(await registration?.pushManager.getSubscription());
}

/** Deja de avisar y borra lo guardado en el servidor. */
export async function stopAlerts() {
  const ok = await fetch("/api/alerts", { method: "DELETE" }).then((r) => r.ok, () => false);
  if (!ok) return false;
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
  } catch {}
  return true;
}
