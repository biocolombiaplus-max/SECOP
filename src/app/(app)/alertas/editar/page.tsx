import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Form } from "@/components/client";
import { CamposFiltro } from "@/components/filtros";
import { Top } from "@/components/ui";
import { guardarAlerta } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { one } from "@/lib/db";
import { filtrosDeParams, type Filtros } from "@/lib/secop";

export const metadata = { title: "Alerta" };
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { company, user } = await ctx(), sp = await searchParams, id = typeof sp.id === "string" ? sp.id : "";
  const s = /^[0-9a-f-]{36}$/i.test(id) ? await one<{ name: string; filters: Filtros; frequency: string; recipients: string[] }>("select * from searches where id=$1 and company_id=$2", [id, company.id]) : null;
  if (id && !s) notFound();
  const f = s?.filters ?? filtrosDeParams(sp);
  return <><Link className="back" href="/alertas"><ArrowLeft size={16} />Alertas</Link><Top title={s ? "Editar alerta" : "Nueva alerta"}>Solo avisa sobre procesos abiertos y no repite los que ya viste.</Top>
    <section className="panel" style={{ maxWidth: 860 }}><Form action={guardarAlerta} submit="Guardar alerta" className="grid-f">
      {s && <input type="hidden" name="id" value={id} />}
      <label className="field full"><span>Nombre de la alerta</span><input name="name" required defaultValue={s?.name ?? (typeof sp.name === "string" ? sp.name : "")} placeholder="Laboratorio clínico en Antioquia" /></label>
      <CamposFiltro f={f} alerta />
      <label className="field"><span>Enviar a</span><input name="recipients" defaultValue={s ? s.recipients.join(", ") : user.email} placeholder="correo@empresa.com" /><small>Separa varios correos con comas.</small></label>
      <label className="field"><span>Frecuencia</span><select name="frequency" defaultValue={s?.frequency ?? "siempre"}><option value="siempre">Apenas aparezcan</option><option value="diaria">Un resumen al día</option><option value="pausada">Pausada</option></select></label>
    </Form></section></>;
}
