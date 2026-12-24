import type { Metadata } from "next";
import Link from "next/link";
import { BotonDemo } from "@/components/demo";
import { Marca } from "@/components/ui";
import { COMPARTIR } from "@/lib/compartir";
import "../landing.css";

const D = "Entra a la plataforma completa con una empresa de ejemplo y procesos reales de hoy. Sin registrarte.";
export const metadata: Metadata = { title: "Prueba BIOadjudica gratis", description: D, robots: { index: true, follow: true }, openGraph: { ...COMPARTIR, title: "Prueba BIOadjudica ahora, sin registrarte", description: D, url: "/demo" } };
export default function P() {
  return <main className="lp dm"><Link href="/" className="brand"><Marca /></Link><h1>Pruébala por dentro, sin registrarte</h1><p>Entras a la plataforma completa con una empresa de ejemplo y procesos reales de hoy. Puedes buscar, postularte y generar documentos.</p><BotonDemo>Entrar al demo</BotonDemo><p className="dm-n">Dura 2 horas y es solo tuyo: nadie más ve lo que escribas. <Link href="/manual">Ver el manual</Link> <Link href="/#planes">Ver planes</Link></p></main>;
}
