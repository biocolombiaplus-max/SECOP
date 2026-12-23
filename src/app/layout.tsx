import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/onest/index.css";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Adjudica", template: "%s · Adjudica" }, description: "Encuentra, prepara y controla tus licitaciones del SECOP.", robots: { index: false } };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f1f3f9" }, { media: "(prefers-color-scheme: dark)", color: "#0c1020" }] };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="es-CO"><body>{children}</body></html>;
}
