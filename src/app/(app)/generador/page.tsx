import { FilePlus, Pencil } from "lucide-react";
import Link from "next/link";
import { Confirm } from "@/components/client";
import { Galeria } from "@/components/galeria";
import { Top } from "@/components/ui";
import { borrarPlantilla } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { estadoFirma, pendientes } from "@/lib/docs/markup";
import { PLANTILLAS } from "@/lib/docs/templates";
import { date } from "@/lib/format";
import { tieneFirma } from "@/lib/planes";
export const metadata = { title: "Generar documentos" };
export default async function P() {
  const { company } = await ctx();
  const [gs, bids, mias] = await Promise.all([
    q<any>("select g.id,g.title,g.body,(select count(*)::int from jsonb_object_keys(g.signatures)) nf,g.updated_at,b.data->>'entidad' ent from generated g left join bids b on b.id=g.bid_id where g.company_id=$1 order by g.updated_at desc limit 60", [company.id]),
    q<any>("select id,data->>'entidad' e,data->>'ref' r from bids where company_id=$1 and stage in ('analisis','preparando','presentada','evaluacion','ganada') order by updated_at desc", [company.id]),
    q<any>("select * from templates where company_id=$1 order by name", [company.id])]);
  return <><Top title="Generar documentos" actions={<Link className="btn" href="/generador/plantilla"><FilePlus size={17} />Crear plantilla propia</Link>}>{tieneFirma(company) ? "Con tu logo, tus datos y los del proceso. Fírmalos con el dedo y descárgalos en Word o PDF." : "Con tu logo, tus datos y los del proceso. Descárgalos en Word o PDF."}</Top><div className="stack">
    <Galeria bids={bids} plantillas={[...mias.map((m) => ({ key: m.id, name: m.name, description: m.description, grupo: "Mis plantillas" })), ...PLANTILLAS.map(({ body: _, ...p }) => p)]} />
    {mias.length > 0 && <section className="panel flush"><div className="between"><h2>Administrar mis plantillas</h2></div><div className="list">{mias.map((m) => <div className="between" key={m.id}><span className="strong">{m.name}</span><span className="row"><Link className="btn sm quiet" href={`/generador/plantilla?id=${m.id}`}><Pencil size={15} />Editar</Link><Confirm action={borrarPlantilla} id={m.id} ask={`¿Borrar la plantilla «${m.name}»?`}>Borrar</Confirm></span></div>)}</div></section>}
    <section className="panel flush"><div className="between"><h2>Documentos generados</h2></div><div className="list">{gs.length ? gs.map((g) => { const n = pendientes(g.body), e = estadoFirma(g.body, g.nf); return <Link key={g.id} className="li" href={`/generador/${g.id}`}><div><p className="strong">{g.title}</p><p className="small mute">{g.ent ? `${g.ent} · ` : ""}{date(g.updated_at, true)}</p></div>{n ? <span className="tag warm">{n === 1 ? "Falta 1 dato" : `Faltan ${n} datos`}</span> : e === "firmado" ? <span className="tag calm">Firmado</span> : e ? <span className="tag warm">Falta una firma</span> : <span className="tag">Por firmar</span>}</Link>; }) : <p className="mute">Elige una plantilla para crear el primero.</p>}</div></section></div></>;
}
