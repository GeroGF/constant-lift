// Recibe los avisos y responde a sus botones, aunque la web esté cerrada.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Las páginas abiertas se ponen al día en cuanto se guarda un entreno.
const tell = async (message) => {
  for (const client of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) client.postMessage(message);
};

const show = (data, extra) =>
  self.registration.showNotification(data.title, { body: data.body, badge: "/push-badge.png", tag: "constant-lift", ...extra });

self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data.json();
  } catch {
    return;
  }
  if (data.workout) event.waitUntil(tell({ type: "workout" }));
  event.waitUntil(show(data, { icon: data.icon, lang: data.lang, actions: data.actions, data, renotify: true }));
});

const open = async (path) => {
  const url = new URL(path, self.location.origin);
  // Nunca se abre otra web, venga lo que venga en el aviso.
  if (url.origin !== self.location.origin) return;
  for (const client of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) {
    try {
      await client.focus();
      return await client.navigate(url.href);
    } catch {}
  }
  return self.clients.openWindow(url.href);
};

const link = (act, token) => `do=${act}&t=${encodeURIComponent(token)}`;

async function stop(data) {
  // Con la sesión de la web, para que siga abierta. Si no la hay, con el código del aviso.
  let ok = await fetch("/api/alerts", { method: "DELETE" }).then((r) => r.ok && r.json(), () => null);
  if (!ok || !ok.found) ok = await fetch(`/api/alerts/link?${link("stop", data.token)}`, { method: "POST" }).then((r) => r.ok, () => false);
  if (!ok) return open(`/alerts?${link("stop", data.token)}`);
  const subscription = await self.registration.pushManager.getSubscription();
  await show(data.stopped, { icon: "/push-happy.png", silent: true });
  await subscription?.unsubscribe();
}

async function planned(data) {
  const ok = await fetch(`/api/alerts/link?${link("planned", data.token)}`, { method: "POST" }).then((r) => r.ok, () => false);
  if (ok) await tell({ type: "planned" });
  return ok ? show(data.planned, { icon: "/push-happy.png", silent: true }) : open(`/alerts?${link("planned", data.token)}`);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data;
  event.waitUntil(!data ? open("/") : event.action === "stop" ? stop(data) : event.action === "planned" ? planned(data) : open(data.url));
});
