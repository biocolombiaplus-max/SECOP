import { EyeOff, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Confirm, Form } from "@/components/client";
import { NavMercado, SinMercado } from "@/components/mercado";
import { Empty, Top } from "@/components/ui";
import { dejarCompetidor, seguirCompetidor } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { firmados, proveedores, resumen, type Proveedor } from "@/lib/competencia";
import { q } from "@/lib/db";
import { date, money, moneyShort, num, today } from "@/lib/format";
import { limite, tieneMercado } from "@/lib/planes";
export const metadata = { title: "Competidores" };
export const maxDuration = 60;
type Rival = { id: string; nit: string; name: string };
const contratos = (n: number) => `${num(n)} ${n === 1 ? "contrato" : "contratos"}`;
export default async function P({ searchParams }: { searchParams: Promise<{ b?: string }> }) {
  const { company } = await ctx(), sp = await searchParams, b = typeof sp.b === "string" ? sp.b.trim().slice(0, 100) : "";
  if (!tieneMercado(company)) return <SinMercado />;
  const rs = await q<Rival>("select id,nit,name from rivals where company_id=$1 order by name", [company.id]), max = company.demo ? 10 : limite(company, "competidores"), vende = company.keywords[0] ?? "";
  return <><Top title="Mercado">Elige a quién vigilar y te escribimos cuando firme un contrato nuevo con el Estado.</Top><NavMercado en="/mercado/competidores" /><div className="stack">
    <section className="panel"><h2>Agregar competidor</h2><p>Busca por nombre o NIT.</p><form className="row filtro" key={b}><input className="in" name="b" defaultValue={b} required minLength={3} aria-label="Nombre o NIT" placeholder="Nombre de la empresa o NIT" style={{ flex: "1 1 260px", width: "auto" }} /><button className="btn pri"><Search size={17} aria-hidden />Buscar</button></form>
      {(b || vende) && <Suspense key={b || vende} fallback={<div className="load" role="status" aria-label="Buscando" style={{ marginTop: 16 }}><i style={{ height: 90 }} /></div>}><Hallados b={b} vende={vende} ya={rs.map((r) => r.nit)} propio={company.nit.replace(/-\d$/, "").replace(/\D/g, "")} /></Suspense>}</section>
    {rs.length ? <Suspense key={rs.map((r) => r.nit).join()} fallback={<div className="load"><i /><i /></div>}><Vigilados rs={rs} max={max} /></Suspense> : <Empty title="Aún no vigilas a nadie">Agrega a quienes suelen ganarte. Verás a quién le venden, por cuánto, y qué firman desde hoy.</Empty>}</div></>;
}
async function Hallados({ b, vende, ya, propio }: { b: string; vende: string; ya: string[]; propio: string }) {
  let ps: Proveedor[]; try { ps = (await proveedores(b ? { nombre: b } : { vende })).filter((p) => p.nit !== propio); } catch (e) { return <p className="msg err" style={{ marginTop: 14 }}>{(e as Error).message}</p>; }
  if (!b) ps = ps.filter((p) => !ya.includes(p.nit)).slice(0, 5);
  if (!ps.length) return b ? <p className="mute" style={{ marginTop: 14 }}>No encontramos contratos de esa empresa en el SECOP II en el último año. Prueba con el NIT o con una parte del nombre.</p> : null;
  return <div style={{ marginTop: 18 }}><p className="lab">{b ? "Resultados" : `Los que más venden «${vende}» en el último año`}</p>{ps.map((p) => <div className="between riv" key={p.nit}><div><p className="strong">{p.nombre}</p><p className="small mute num">NIT {p.nit} · {contratos(p.contratos)} por {moneyShort(p.valor)}</p></div>{ya.includes(p.nit) ? <span className="tag calm">Ya lo vigilas</span> : <Form action={seguirCompetidor} submit="Vigilar" btn="btn sm"><input type="hidden" name="nit" value={p.nit} /><input type="hidden" name="name" value={p.nombre} /></Form>}</div>)}</div>;
}
async function Vigilados({ rs, max }: { rs: Rival[]; max: number }) {
  const nits = rs.map((r) => r.nit), desde = today(new Date(Date.now() - 120 * 864e5));
  const [m, cs] = await Promise.all([resumen(nits), firmados(nits, desde)]).catch(() => [null, null] as const);
  return <><section className="panel flush"><div className="between"><h2>Vigilas a</h2><span className="mute small num">{rs.length}{max === Infinity ? "" : ` de ${max}`}</span></div>
    <div className="list">{rs.map((r) => { const p = m?.get(r.nit); return <div className="between" key={r.id} style={{ flexWrap: "nowrap" }}><div><Link className="strong" href={`/mercado?proveedor=${encodeURIComponent(r.name)}`}>{r.name}</Link><p className="small mute num">{!m ? `NIT ${r.nit}` : p ? `${contratos(p.contratos)} por ${moneyShort(p.valor)} en el último año` : "Sin contratos en el último año"}</p></div><Confirm action={dejarCompetidor} id={r.id} ask={`¿Dejar de vigilar a ${r.name}?`} label={`Dejar de vigilar a ${r.name}`}><EyeOff size={16} /></Confirm></div>; })}</div></section>
    <section className="panel flush"><div className="between"><div><h2>Lo último que firmaron</h2><p className="mute small">Contratos del SECOP II en los últimos cuatro meses.</p></div></div>
      {!cs ? <div className="list"><p className="mute">El portal del SECOP no respondió. Recarga en unos minutos.</p></div> : cs.length ? <div className="tw"><table className="t mov" style={{ minWidth: 780 }}><thead><tr><th>Contrato</th><th>Competidor</th><th>Firma</th><th className="r">Valor</th></tr></thead><tbody>{cs.map((c) => <tr key={c.id}><td style={{ maxWidth: 420 }}>{c.url ? <a className="clip" href={c.url} target="_blank" rel="noreferrer">{c.objeto || "Ver contrato"}</a> : <span className="clip">{c.objeto}</span>}<span className="small mute">{c.entidad}</span></td><td data-l="Competidor"><span>{c.proveedor}</span></td><td data-l="Firma" style={{ whiteSpace: "nowrap" }}>{date(c.firma)}</td><td data-l="Valor" className="r num strong">{money(c.valor)}</td></tr>)}</tbody></table></div> : <div className="list"><p className="mute">No han firmado contratos en este tiempo.</p></div>}</section></>;
}
