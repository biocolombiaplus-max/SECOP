import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { money } from "@/lib/format";
import { PLANES } from "@/lib/planes";
export const metadata = { title: "Activa tu cuenta" };
export default async function P() {
  if (!(await ctx()).company.demo) redirect("/inicio");
  return <><Top title="Esto funciona en tu propia cuenta">El demo te deja buscar, postularte y generar documentos. Los correos, las alertas nuevas y tus archivos se activan con un plan.</Top>
    <div className="act">{PLANES.map((p) => <a key={p.key} href={`/?plan=${p.key}#cuenta`} className={p.destacado ? "des" : ""}><b>{p.nombre}</b><span className="act-p num">{money(p.precio)}<small> al mes</small></span><span>{p.para}</span><span className="act-b">Elegir {p.nombre}<ArrowRight size={18} aria-hidden /></span></a>)}</div>
    <p style={{ marginTop: 22 }}>Sin permanencia: pagas cada mes y te retiras cuando quieras. <Link href="/inicio">Seguir en el demo</Link></p></>;
}
