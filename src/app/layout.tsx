import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/onest/index.css";
import { appUrl } from "@/lib/mail";
import { COMPARTIR } from "@/lib/compartir";
import { Visor } from "@/components/visor";
import "./globals.css";

export const metadata: Metadata = { metadataBase: new URL(appUrl()), openGraph: COMPARTIR, twitter: { card: "summary_large_image" }, title: { default: "BIOadjudica", template: "%s · BIOadjudica" }, description: "Encuentra, prepara y controla tus licitaciones del SECOP.", robots: { index: false }, appleWebApp: { capable: true, title: "BIOadjudica", statusBarStyle: "default" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f1f3f9" }, { media: "(prefers-color-scheme: dark)", color: "#0c1020" }] };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="es-CO"><body>{children}<Visor /></body></html>;
}
