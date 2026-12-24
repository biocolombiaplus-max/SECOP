import { ArrowRight, BookOpen, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BotonDemo } from "@/components/demo";
import { Marca } from "@/components/ui";
import { COMPARTIR } from "@/lib/compartir";
import { appUrl } from "@/lib/mail";
import { MANUAL, textoManual } from "@/lib/manual";
import "../landing.css";

const D = "Paso a paso y con pantallas: busca procesos, crea alertas, genera y firma tus documentos, y prepara la oferta.";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manual de usuario", description: D, robots: { index: true, follow: true }, openGraph: { ...COMPARTIR, title: "Manual de usuario de BIOadjudica", description: D, url: "/manual", images: [{ url: "/web/manual-compartir-2.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Manual de usuario de BIOadjudica" }] } };
export default function P() {
  return <main className="lp mn"><div className="mn-t"><Link href="/" className="brand"><Marca /></Link><h1>Manual de usuario</h1><p>{D} Incluye ejercicios para practicar en el demo.</p>
    <div className="mn-b"><a className="lp-b" href={MANUAL} target="_blank" rel="noreferrer"><BookOpen size={21} aria-hidden />Abrir el manual</a><a className="lp-b alt" href={`https://wa.me/?text=${encodeURIComponent(textoManual(appUrl()))}`} target="_blank" rel="noreferrer"><MessageCircle size={20} aria-hidden />Enviar por WhatsApp</a></div>
    <div className="mn-d"><p>¿Prefieres aprender usándola?</p><BotonDemo className="lp-b alt">Entrar al demo<ArrowRight size={19} aria-hidden /></BotonDemo></div></div>
    <a className="mn-i" href={MANUAL} target="_blank" rel="noreferrer"><img src="/web/manual.webp" width={1000} height={1000} alt="Páginas del manual de usuario" /></a></main>;
}
