import Link from "next/link";
import { Submit } from "@/components/client";
import { Postular } from "@/components/postular";
import { Empty, Ficha, Top } from "@/components/ui";
import { descartarHit } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import type { Proceso } from "@/lib/secop";

export const metadata = { title: "Oportunidades" };
const VISTAS = [["", "Por revisar"], ["nueva", "Nuevas"], ["descartada", "Descartadas"], ["cerradas", "Cerradas"]] as const;
export default async function P({ searchParams }: { searchParams: Promise<{ ver?: string; pagina?: string }> }) {
  const { company } = await ctx(), sp = await searchParams, ver = sp.ver ?? "", pag = Math.max(1, Number(sp.pagina) || 1);
  const viva = "(case when h.data->>'cierre' is null then h.data->>'fuente' is null or coalesce((h.data->>'publicado')::timestamptz,h.found_at)>now()-interval '20 days' else (h.data->>'cierre')::timestamptz>now() end)";
  const cond = ver === "cerradas" ? `not ${viva}` : ver === "descartada" ? "h.state='descartada'" : ver === "nueva" ? `h.state='nueva' and ${viva}` : `h.state<>'descartada' and ${viva}`;
  const hs = await q<{ id: string; data: Proceso; state: string; alerta: string | null }>(`select h.id,h.data,h.state,s.name alerta from hits h left join searches s on s.id=h.search_id where h.company_id=$1 and ${cond}
    and not exists(select 1 from bids b where b.company_id=h.company_id and b.process_id=h.process_id) order by h.score desc nulls last,h.found_at desc limit 31 offset $2`, [company.id, (pag - 1) * 30]);
  return <><Top title="Oportunidades" actions={<Link className="btn" href="/alertas">Administrar alertas</Link>}>Lo que encontraron tus alertas, de mayor a menor afinidad.</Top>
    <nav className="checks" style={{ marginBottom: 18 }} aria-label="Filtrar">{VISTAS.map(([k, l]) => <Link key={k} className={`btn sm ${ver === k ? "pri" : ""}`} aria-current={ver === k ? "page" : undefined} href={k ? `/oportunidades?ver=${k}` : "/oportunidades"}>{l}</Link>)}</nav>
    {hs.length ? <div className="fichas">{hs.slice(0, 30).map((h) => <Ficha key={h.id} p={h.data} c={company} tag={h.state === "nueva" ? <span className="tag brand">Nueva</span> : null} extra={<div className="row" style={{ justifyContent: "flex-end" }}><form action={descartarHit}><input type="hidden" name="id" value={h.id} /><Submit className="btn sm quiet">{h.state === "descartada" ? "Recuperar" : "Descartar"}</Submit></form>{h.state !== "descartada" && ver !== "cerradas" && <Postular id={h.data.id} sm />}</div>} />)}
      <div className="between">{pag > 1 ? <Link className="btn" href={`?ver=${ver}&pagina=${pag - 1}`}>Anterior</Link> : <span />}{hs.length > 30 && <Link className="btn" href={`?ver=${ver}&pagina=${pag + 1}`}>Siguiente</Link>}</div></div>
      : <Empty title={ver ? "No hay nada en esta lista" : "Todavía no hay oportunidades"} action={<Link className="btn pri" href="/alertas">Ir a alertas</Link>}>Crea una alerta con tus palabras clave y ejecútala: los procesos que coincidan aparecerán aquí y en tu correo.</Empty>}</>;
}
