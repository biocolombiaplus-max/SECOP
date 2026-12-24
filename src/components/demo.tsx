"use client";
import { ArrowRight, Compass, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { entrarDemo } from "@/lib/actions";
import { manualEn } from "@/lib/manual";

export function BotonDemo({ children, className = "lp-b" }: { children: React.ReactNode; className?: string }) {
  const [r, run, pending] = useActionState(entrarDemo, {});
  const [, start] = useTransition();
  return <form className="demo-f" action={run} onSubmit={(e) => { e.preventDefault(); start(() => run()); }}><button className={className} disabled={pending} aria-busy={pending}>{pending ? "Preparando tu demo…" : children}</button>{r.error && <p className="demo-e" role="alert">{r.error}</p>}</form>;
}

/** Guía corta: en cada pantalla dice qué mirar y cuál es el siguiente paso. */
const PASOS: { en: RegExp; t: string; d: string; ir?: [string, string] }[] = [
  { en: /^\/inicio/, t: "Así empieza tu día", d: "Cierres próximos, oportunidades nuevas y documentos por vencer, sin buscar nada.", ir: ["/oportunidades", "Ver oportunidades"] },
  { en: /^\/oportunidades/, t: "Procesos reales, ordenados para ti", d: "La afinidad compara cada proceso con lo que vende la empresa. Pulsa Postularme en uno.", ir: ["/buscar", "Buscar lo mío"] },
  { en: /^\/proceso/, t: "Decide antes de gastar tiempo", d: "Revisa el valor, el cierre y qué tanto encaja con la empresa. Si te conviene, pulsa Postularme.", ir: ["/ia", "Ver la IA"] },
  { en: /^\/ia\/.+/, t: "Tu analista de pliegos", d: "Mira la probabilidad, qué te falta y el plan para superar a los demás. Es un ejemplo.", ir: ["/postulaciones", "Ver postulaciones"] },
  { en: /^\/ia/, t: "La IA lee el pliego por ti", d: "Abre el ejemplo para ver qué requisitos cumple la empresa y cómo puede ganar." },
  { en: /^\/postulaciones\/.+/, t: "La lista de requisitos ya está armada", d: "Lo vigente se enlazó solo. Genera un documento o descarga el expediente completo.", ir: ["/agenda", "Ver la agenda"] },
  { en: /^\/postulaciones/, t: "Cada oferta en su etapa", d: "Abre una en «Preparando oferta» para ver sus requisitos, la cotización y la carta.", ir: ["/documentos", "Ver documentos"] },
  { en: /^\/generador\/.+/, t: "Tus datos y los del proceso, ya escritos", d: "Edita lo que quieras, fírmalo con el dedo y descárgalo en PDF o Word, o imprímelo.", ir: ["/postulaciones", "Ver postulaciones"] },
  { en: /^\/buscar/, t: "Escribe lo que vende tu empresa", d: "Busca en vivo en SECOP II, SECOP I, páginas oficiales y próximas compras.", ir: ["/postulaciones", "Ver postulaciones"] },
  { en: /^\/documentos/, t: "Nunca más un documento vencido", d: "Cada archivo con su fecha. Te avisamos 30 y 7 días antes, y el día que vence.", ir: ["/generador", "Generar uno"] },
  { en: /^\/generador/, t: "19 plantillas listas", d: "Elige una: se llena con los datos de la empresa y del proceso.", ir: ["/mercado", "Ver el mercado"] },
  { en: /^\/mercado\/vencen/, t: "Llega antes que los demás", d: "Contratos reales que están por terminar. La entidad puede volver a comprar lo mismo.", ir: ["/mercado/competidores", "Vigilar competidores"] },
  { en: /^\/mercado\/competidores/, t: "Que no te tomen por sorpresa", d: "Pulsa «Vigilar» en uno. En tu cuenta, te escribimos cuando firme un contrato.", ir: ["/inicio", "Volver al inicio"] },
  { en: /^\/mercado/, t: "Conoce a tu competencia", d: "Quién le vende al Estado lo mismo que tú, a qué entidades y por cuánto.", ir: ["/mercado/vencen", "Ver contratos por vencer"] },
  { en: /^\/agenda/, t: "Todos los cierres en un calendario", d: "Con recordatorio al correo 7, 3 y 1 día antes.", ir: ["/mercado", "Ver el mercado"] },
  { en: /^\/alertas/, t: "Vigilan por ti", d: "En tu cuenta, lo nuevo te llega al correo sin que abras la plataforma.", ir: ["/oportunidades", "Ver lo que encontraron"] },
  { en: /^\/empresa/, t: "Se llena una sola vez", d: "Prueba a poner el nombre de tu empresa y genera una carta.", ir: ["/generador", "Generar documentos"] },
];
export function Recorrido() {
  const path = usePathname(), [fuera, setFuera] = useState(false), p = PASOS.find((x) => x.en.test(path));
  if (!p) return null;
  if (fuera) return <button className="guia-b" onClick={() => setFuera(false)}><Compass size={18} aria-hidden />Guía</button>;
  return <aside className="guia" aria-label="Guía del demo"><Compass size={22} aria-hidden /><div aria-live="polite"><b>{p.t}</b><p>{p.d} <a href={manualEn(path)} target="_blank" rel="noreferrer">Ver en el manual</a></p></div>{p.ir && <Link className="btn sm" href={p.ir[0]}>{p.ir[1]}<ArrowRight size={15} aria-hidden /></Link>}<button className="btn quiet icon" onClick={() => setFuera(true)} aria-label="Ocultar la guía"><X size={18} aria-hidden /></button></aside>;
}
