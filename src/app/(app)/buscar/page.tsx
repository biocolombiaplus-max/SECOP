import { BellPlus, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AutoSelect } from "@/components/client";
import { CamposFiltro } from "@/components/filtros";
import { Postular } from "@/components/postular";
import { Empty, Ficha, Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { moneyShort, num } from "@/lib/format";
import { ORDENES, buscar, contar, filtrosDeParams, paramsDeFiltros, type Filtros } from "@/lib/secop";

export const metadata = { title: "Buscar procesos" };
type SP = Record<string, string | string[] | undefined>;
export default async function P({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams, { company } = await ctx();
  const nuevo = !Object.keys(sp).length;
  // La primera visita ya muestra lo que encaja con la empresa.
  const f = nuevo ? { ...filtrosDeParams({}), q: company.keywords.join(", "), unspsc: company.unspsc } : filtrosDeParams(sp);
  const orden = String(sp.orden ?? "recientes"), pagina = Math.max(1, Number(sp.pagina) || 1), qs = paramsDeFiltros(f);
  return <>
    <Top title="Buscar procesos" actions={<Link className="btn" href={`/alertas/editar?${qs}`}><BellPlus size={17} />Crear alerta con esta búsqueda</Link>}>Procesos del SECOP II, tomados directamente de los datos abiertos de Colombia Compra Eficiente.</Top>
    <div className="split buscar">
      <Suspense key={`${qs}${orden}${pagina}`} fallback={<div className="load" role="status" aria-label="Buscando"><i /><i /><i /></div>}><Resultados f={f} orden={orden} pagina={pagina} /></Suspense>
      <aside className="panel" id="filtros"><form action="/buscar" className="stack-s" key={qs.toString()}>
        <CamposFiltro f={f} />
        <label className="tick"><input type="checkbox" name="cerradas" value="1" defaultChecked={!f.abiertas} />Incluir procesos cerrados y adjudicados</label>
        <input type="hidden" name="orden" value={orden} />
        <div className="row"><button className="btn pri"><Search size={17} />Buscar</button><Link className="btn quiet" href="/buscar?q=">Limpiar</Link></div></form></aside>
    </div></>;
}
async function Resultados({ f, orden, pagina }: { f: Filtros; orden: string; pagina: number }) {
  const { company } = await ctx();
  let r, t;
  try { [r, t] = await Promise.all([buscar(f, { orden, pagina }), contar(f).catch(() => null)]); }
  catch (e) { return <Empty title="No pudimos consultar el SECOP" action={<Link className="btn pri" href={`/buscar?${paramsDeFiltros(f)}`}>Intentar de nuevo</Link>}>{(e as Error).message}</Empty>; }
  const mios = new Map((await q<{ id: string; process_id: string }>("select id,process_id from bids where company_id=$1 and process_id=any($2::text[])", [company.id, r.procesos.map((p) => p.id)])).map((b) => [b.process_id, b.id]));
  const ir = (p: number) => { const x = paramsDeFiltros(f); if (!f.q) x.set("q", ""); x.set("orden", orden); x.set("pagina", String(p)); return `/buscar?${x}`; };
  if (!r.procesos.length) return <Empty title="Ningún proceso coincide" action={<a className="btn" href="#filtros">Cambiar filtros</a>}>Prueba con menos filtros, palabras más cortas o incluye los procesos cerrados.</Empty>;
  const pags = t ? Math.ceil(t.total / 20) : null;
  return <section className="stack-s" aria-label="Resultados">
    <a className="btn solo-movil" href="#filtros">Ver filtros</a>
    <div className="between"><p>{t ? <><b className="num">{num(t.total)}</b> {t.total === 1 ? "proceso" : "procesos"} por {moneyShort(t.valor)}</> : "Resultados"}</p>
      <form action="/buscar" className="row">{[...paramsDeFiltros(f)].map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}{!f.q && <input type="hidden" name="q" value="" />}<AutoSelect name="orden" defaultValue={orden} className="in" aria-label="Ordenar" style={{ width: "auto" }}>{Object.entries(ORDENES).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</AutoSelect></form></div>
    <div className="fichas">{r.procesos.map((p) => <Ficha key={p.id} p={p} c={company} extra={mios.has(p.id) ? <Link className="btn sm" href={`/postulaciones/${mios.get(p.id)}`}>Ver postulación</Link> : p.abierto ? <Postular id={p.id} sm /> : null} />)}</div>
    <nav className="between" aria-label="Páginas">{pagina > 1 ? <Link className="btn" href={ir(pagina - 1)}>Anterior</Link> : <span />}<span className="mute num">Página {num(pagina)}{pags ? ` de ${num(pags)}` : ""}</span>{(pags ? pagina < pags : r.leidos === 20) ? <Link className="btn" href={ir(pagina + 1)}>Siguiente</Link> : <span />}</nav>
  </section>;
}
