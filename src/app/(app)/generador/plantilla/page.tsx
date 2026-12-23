import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Form } from "@/components/client";
import { Top } from "@/components/ui";
import { guardarPlantilla } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { one } from "@/lib/db";
import { VARIABLES } from "@/lib/docs/vars";
export const metadata = { title: "Plantilla" };
export default async function P({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { company } = await ctx(), id = (await searchParams).id ?? "";
  const m = /^[0-9a-f-]{36}$/i.test(id) ? await one<any>("select * from templates where id=$1 and company_id=$2", [id, company.id]) : null;
  return <><Link className="back" href="/generador"><ArrowLeft size={16} />Generar documentos</Link><Top title={m ? "Editar plantilla" : "Nueva plantilla"}>Pega el formato que exige la entidad y cambia los espacios en blanco por las variables de la lista.</Top>
    <div className="split"><section className="panel"><Form action={guardarPlantilla} submit="Guardar plantilla">{m && <input type="hidden" name="id" value={m.id} />}<label className="field"><span>Nombre</span><input name="name" required defaultValue={m?.name} placeholder="Formato 3 del Hospital San José" /></label><label className="field"><span>Descripción</span><input name="description" defaultValue={m?.description} /></label><label className="field"><span>Contenido</span><textarea name="body" required style={{ minHeight: 460 }} defaultValue={m?.body ?? "# Título del documento\n\n{{ciudad}}, {{fecha}}\n\nYo, {{rep_nombre}}, representante de {{empresa}}, certifico que…\n\nfirma: **{{rep_nombre}}**; {{rep_cargo}}; {{empresa}}"} /><small># título, ## subtítulo, **negrita**, - lista, | columna | columna |, firma: nombre; cargo</small></label></Form></section>
      <aside className="panel"><h2>Variables</h2><p>Escríbelas con dobles llaves.</p><div className="stack-s small" style={{ maxHeight: 560, overflow: "auto" }}>{Object.entries(VARIABLES).map(([k, l]) => <div key={k}><code>{`{{${k}}}`}</code><br /><span className="mute">{l}</span></div>)}</div></aside></div></>;
}
