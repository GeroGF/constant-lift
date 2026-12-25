import type { MetadataRoute } from "next";

// Para añadirla a la pantalla de inicio. En iPhone es obligatorio para recibir avisos.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Constant Lift",
    short_name: "Constant Lift",
    description: "Don't drop it.",
    start_url: "/",
    display: "standalone",
    background_color: "#cfe4fb",
    theme_color: "#cfe4fb",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
