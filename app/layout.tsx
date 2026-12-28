import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LANG_COOKIE, MESSAGES, pickLang } from "@/lib/i18n";
import { LangProvider } from "./lang";
import { StatusBar } from "./status-bar";
import "@fontsource-variable/rubik";
import "@fontsource/lilita-one";
import "@fontsource/caveat/600.css";
import "./globals.css";

const currentLang = async () => pickLang((await cookies()).get(LANG_COOKIE)?.value);

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = MESSAGES[await currentLang()];
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const preview = { title: "Constant Lift", description: meta.description, images: [{ url: "/preview.jpg", width: 1200, height: 630, alt: "Rupert, the Constant Lift cat. Don't drop it." }] };
  return {
    ...meta,
    metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
    openGraph: { ...preview, siteName: "Constant Lift", type: "website" },
    twitter: { ...preview, card: "summary_large_image" },
  };
}

// Se ejecuta antes de pintar la página, para que no parpadee en el otro modo.
const applyTheme = `try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

// El navegador avisa muy pronto de que se puede instalar: se guarda para cuando se pulse el botón.
const keepInstaller = `addEventListener("beforeinstallprompt",e=>{e.preventDefault();window.installer=e;dispatchEvent(new Event("installer"))})`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${applyTheme};${keepInstaller}` }} />
      </head>
      <body><LangProvider initial={lang}>{children}</LangProvider><StatusBar /></body>
    </html>
  );
}
