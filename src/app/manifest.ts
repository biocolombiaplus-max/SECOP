import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "BIOadjudica", short_name: "BIOadjudica", description: "Encuentra, prepara y controla tus licitaciones del SECOP II.", start_url: "/inicio", scope: "/", display: "standalone", background_color: "#f1f3f9", theme_color: "#11162b", lang: "es-CO",
    icons: [{ src: "/web/icono-192.png", sizes: "192x192", type: "image/png" }, { src: "/web/icono-512.png", sizes: "512x512", type: "image/png" }, { src: "/web/icono-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
