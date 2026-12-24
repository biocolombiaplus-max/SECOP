import Link from "next/link";
import { Empty, Top } from "@/components/ui";
import { Tablero } from "@/components/tablero";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { totales } from "@/lib/docs/vars";
export const metadata = { title: "Postulaciones" };
export default async function P() {
  const { company } = await ctx();
  const bs = await q<any>(`select b.id,b.stage,b.data,b.deadline,b.offer_value,b.lines,u.name resp,(select count(*)::int from bid_items i where i.bid_id=b.id) total,(select count(*)::int from bid_items i where i.bid_id=b.id and i.done) listos
    from bids b left join users u on u.id=b.responsible where b.company_id=$1 order by b.deadline nulls last`, [company.id]);
  return <><Top title="Postulaciones" actions={<Link className="btn pri" href="/buscar">Buscar procesos</Link>}>Cambia la etapa de cada proceso a medida que avanza.</Top>
    {bs.length ? <Tablero cards={bs.map((b) => ({ id: b.id, stage: b.stage, titulo: b.data.descripcion || b.data.nombre, entidad: b.data.entidad, cierre: b.deadline ? new Date(b.deadline).toISOString() : null, valor: b.lines.length ? totales(b.lines).total : b.offer_value ?? b.data.precio, listos: b.listos, total: b.total, resp: b.resp?.split(" ")[0] ?? null }))} />
      : <Empty title="Aún no te has postulado" action={<Link className="btn pri" href="/buscar">Buscar procesos</Link>}>Cuando elijas «Postularme» en un proceso, armamos la lista de requisitos y enlazamos los documentos que ya tengas vigentes.</Empty>}</>;
}
