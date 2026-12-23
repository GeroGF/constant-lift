import type { Metadata } from "next";
import "@fontsource-variable/rubik";
import "@fontsource/lilita-one";
import "./globals.css";

export const metadata: Metadata = {
  title: "Constant Lift. Don't drop it.",
  description: "Tells you if you're keeping up with your routines, and checks in when you start missing sessions.",
};

// Se ejecuta antes de pintar la página, para que no parpadee en el otro modo.
const applyTheme = `try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
