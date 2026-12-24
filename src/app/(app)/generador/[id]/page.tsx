import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Confirm } from "@/components/client";
import { Editor } from "@/components/editor";
import { borrarGenerado } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { one } from "@/lib/db";
import { tieneFirma } from "@/lib/planes";
export const metadata = { title: "Documento" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const { company } = await ctx(), { id } = await params;
  const g = /^[0-9a-f-]{36}$/i.test(id) ? await one<any>("select * from generated where id=$1 and company_id=$2", [id, company.id]) : null;
  if (!g) notFound();
  return <><div className="between" style={{ marginBottom: 14 }}><Link className="back" style={{ margin: 0 }} href={g.bid_id ? `/postulaciones/${g.bid_id}` : "/generador"}><ArrowLeft size={16} />{g.bid_id ? "Volver a la postulación" : "Generar documentos"}</Link><Confirm action={borrarGenerado} id={id} ask="¿Borrar este documento?">Borrar</Confirm></div>
    <h1 className="sr">{g.title}</h1><Editor id={id} title={g.title} body={g.body} empresa={company.name} nit={company.nit || "sin definir"} logo={company.logo_file} firmas={g.signatures} conFirma={tieneFirma(company)} firmante={[company.data.rep_nombre ? `**${company.data.rep_nombre}**` : "[COMPLETAR: nombre de quien firma]", company.data.rep_doc && `${company.data.rep_tipo_doc || "Documento"} n.º ${company.data.rep_doc}`, company.data.rep_cargo].filter(Boolean).join("; ")} /></>;
}
