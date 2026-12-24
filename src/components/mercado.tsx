import Link from "next/link";
import { Empty, Top } from "./ui";

const VISTAS = [["/mercado", "Análisis"], ["/mercado/vencen", "Contratos por vencer"], ["/mercado/competidores", "Competidores"]] as const;
export const NavMercado = ({ en }: { en: (typeof VISTAS)[number][0] }) => <nav className="fuentes tres" aria-label="Mercado">{VISTAS.map(([h, l]) => <Link key={h} href={h} aria-current={h === en ? "page" : undefined}>{l}</Link>)}</nav>;
export const SinMercado = () => <><Top title="Mercado" /><Empty title="Adelántate a tu competencia" action={<Link className="btn pri" href="/ajustes#plan">Ver planes</Link>}>Mercado viene en los planes Profesional y Agencia: quién compra lo que vendes y por cuánto, qué contratos están por vencer y qué firma cada competidor.</Empty></>;
