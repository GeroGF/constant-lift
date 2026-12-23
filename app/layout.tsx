import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Constant Lift. Don't drop it.",
  description: "Tells you if you're keeping up with your routines, and checks in when you start missing sessions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
