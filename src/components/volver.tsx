"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/** Recorrido de esta pestaña: permite volver a la búsqueda exacta, con sus filtros, su página y su posición. */
type Paso = { u: string; y: number };
let pasos: Paso[] = [], atras = false;
const oyentes = new Set<() => void>();
const aqui = () => location.pathname + location.search;
const guardar = () => { try { sessionStorage.setItem("rastro", JSON.stringify(pasos)); } catch { /* sin almacenamiento */ } };
const suscribir = (f: () => void) => { oyentes.add(f); return () => void oyentes.delete(f); };
const previo = () => (pasos.length > 1 && pasos.at(-1)!.u === aqui() ? pasos.at(-2)!.u : "");
const busqueda = () => pasos.findLast((p) => /^\/buscar(\?|$)/.test(p.u))?.u ?? "/buscar";
export const useBusqueda = () => useSyncExternalStore(suscribir, busqueda, () => "/buscar");

/** Va una sola vez, en el menú: anota cada pantalla y devuelve la lista a donde estaba. */
export function useRastro(empresa: string) {
  const path = usePathname(), sp = useSearchParams().toString();
  useEffect(() => {
    // Solo cuenta si cambia la pantalla: cerrar el visor de archivos también es un «atrás».
    const pop = () => { if (pasos.at(-1)?.u !== aqui()) atras = true; };
    const mover = () => { const p = pasos.at(-1); if (p && p.u === aqui()) p.y = scrollY; };
    addEventListener("popstate", pop); addEventListener("scroll", mover, { passive: true }); addEventListener("pagehide", guardar);
    return () => { removeEventListener("popstate", pop); removeEventListener("scroll", mover); removeEventListener("pagehide", guardar); };
  }, []);
  useEffect(() => {
    if (!pasos.length) {
      try { if (sessionStorage.getItem("rastro-de") === empresa) pasos = JSON.parse(sessionStorage.getItem("rastro") ?? "[]"); } catch { pasos = []; }
      atras = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "back_forward";
    }
    try { if (sessionStorage.getItem("rastro-de") !== empresa) { pasos = []; sessionStorage.setItem("rastro-de", empresa); } } catch { /* sin almacenamiento */ }
    const u = aqui(), i = atras ? pasos.findLastIndex((p) => p.u === u) : -1;
    atras = false;
    let parar = () => {};
    if (i >= 0) {
      pasos = pasos.slice(0, i + 1);
      const y = pasos[i].y, fin = Date.now() + 10000;
      // La lista puede tardar en llegar: se espera a que tenga altura, salvo que la persona ya esté moviéndose.
      const t = setInterval(() => { const cabe = document.documentElement.scrollHeight - innerHeight >= y - 2; if (cabe) scrollTo({ top: y, behavior: "instant" }); if (cabe || Date.now() > fin) parar(); }, 60);
      parar = () => { clearInterval(t); removeEventListener("touchstart", parar); removeEventListener("wheel", parar); };
      if (y > 0) { addEventListener("touchstart", parar, { passive: true }); addEventListener("wheel", parar, { passive: true }); } else parar();
    } else if (pasos.at(-1)?.u !== u) pasos = [...pasos, { u, y: 0 }].slice(-40);
    guardar(); oyentes.forEach((f) => f());
    return () => parar();
  }, [path, sp, empresa]);
}
const NOMBRES: [RegExp, string][] = [[/^\/buscar/, "a la búsqueda"], [/^\/oportunidades/, "a Oportunidades"], [/^\/inicio/, "a Inicio"], [/^\/agenda/, "a la agenda"], [/^\/mercado/, "a Mercado"], [/^\/documentos/, "a Documentos"], [/^\/empresa/, "a Mi empresa"], [/^\/alertas/, "a Alertas"],
  [/^\/proceso\//, "al proceso"], [/^\/postulaciones\/./, "a la postulación"], [/^\/postulaciones/, "a Postulaciones"], [/^\/generador\/./, "al documento"], [/^\/generador/, "a Generar documentos"], [/^\/ia\/./, "al análisis"], [/^\/ia/, "a Pliegos con IA"]];
/** Lo que una pantalla con cambios sin guardar debe hacer antes de irse. Devuelve false si no guardó. */
let pendiente: (() => Promise<boolean>) | null = null;
export const alSalir = (f: typeof pendiente) => { pendiente = f; };
/** En el celular queda fijo en la barra de arriba. Sin pantalla anterior (por ejemplo, desde un correo) va a `href`. */
export function Volver({ href }: { href: string }) {
  const router = useRouter(), antes = useSyncExternalStore(suscribir, previo, () => ""), a = antes || href;
  return <Link className="back" href={a} onClick={async (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || (!antes && !pendiente)) return;
    e.preventDefault();
    if (pendiente && !(await pendiente().catch(() => false)) && !confirm("Los cambios no se guardaron. ¿Salir de todas formas?")) return;
    if (antes) router.back(); else router.push(href);
  }}><ArrowLeft size={16} aria-hidden /><span>Volver<span className="solo-pc"> {NOMBRES.find(([r]) => r.test(a))?.[1]}</span></span></Link>;
}
