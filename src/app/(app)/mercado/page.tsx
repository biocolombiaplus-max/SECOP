import Link from "next/link";
import { Suspense } from "react";
import { Empty, Rank, Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { date, money, moneyShort, num, today } from "@/lib/format";
import { tieneMercado } from "@/lib/planes";
import { DEPARTAMENTOS, mercado } from "@/lib/secop";
export const metadata = { title: "Mercado" };
export default async function P({ searchParams }: { searchParams: Promise<{ q?: string; depto?: string; proveedor?: string; anio?: string }> }) {
  const { company } = await ctx(), sp = await searchParams, hoy = Number(today().slice(0, 4));
  const f = { q: sp.q ?? (sp.proveedor ? "" : company.keywords[0] ?? ""), depto: DEPARTAMENTOS.includes(sp.depto ?? "") ? sp.depto! : "", proveedor: sp.proveedor ?? "", anio: Math.min(hoy, Math.max(2016, Number(sp.anio) || hoy)) };
  if (!tieneMercado(company)) return <><Top title="Mercado" /><Empty title="Mercado está en el plan Profesional">Verás quién compra lo que vendes, quién lo vende hoy y por cuánto. Escríbenos para cambiar de plan.</Empty></>;
  return <><Top title="Mercado">Quién compra lo que vendes, quién lo vende hoy y por cuánto.</Top><div className="stack">
    <form className="panel grid-f" key={JSON.stringify(f)}><label className="field"><span>Producto o servicio</span><input name="q" defaultValue={f.q} placeholder="auditoría médica" /><small>Una sola frase por consulta.</small></label><label className="field"><span>Competidor</span><input name="proveedor" defaultValue={f.proveedor} placeholder="Nombre del proveedor" /></label><label className="field"><span>Departamento</span><select name="depto" defaultValue={f.depto}><option value="">Todo el país</option>{DEPARTAMENTOS.map((d) => <option key={d}>{d}</option>)}</select></label><label className="field"><span>Año</span><select name="anio" defaultValue={f.anio}>{Array.from({ length: 8 }, (_, i) => hoy - i).map((a) => <option key={a}>{a}</option>)}</select></label><div className="full"><button className="btn pri">Analizar mercado</button></div></form>
    {f.q || f.proveedor ? <Suspense key={JSON.stringify(f)} fallback={<div className="load"><i /><i /></div>}><Datos f={f} /></Suspense> : <Empty title="¿Qué vendes?">Escribe un producto, un servicio o el nombre de un competidor para ver los contratos firmados.</Empty>}</div></>;
}
async function Datos({ f }: { f: { q: string; depto: string; proveedor: string; anio: number } }) {
  let m; try { m = await mercado(f); } catch (e) { return <Empty title="No pudimos consultar los contratos">{(e as Error).message}</Empty>; }
  if (!m.total) return <Empty title={`Sin contratos en ${f.anio}`}>Prueba con otra palabra, otro año o todo el país.</Empty>;
  const c = (n: number) => `${num(n)} ${n === 1 ? "contrato" : "contratos"}`;
  return <><div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}>{[[num(m.total), `Contratos firmados en ${f.anio}`], [moneyShort(m.valor), "Valor total contratado"], [moneyShort(m.promedio), "Valor promedio por contrato"]].map(([v, l]) => <div key={l} style={{ padding: "18px 22px" }}><b className="num">{v}</b><span>{l}</span></div>)}</div>
    <div className="two"><section className="panel"><h2>Entidades que más compran</h2><Rank rows={m.entidades.map((e) => ({ nombre: e.nombre, valor: e.valor, nota: c(e.contratos) }))} /></section><section className="panel"><h2>Proveedores que más venden</h2><Rank rows={m.proveedores.map((e) => ({ nombre: e.nombre, valor: e.valor, nota: c(e.contratos) }))} /></section></div>
    <section className="panel flush"><div className="between"><h2>Contratos más recientes</h2></div><div className="tw"><table className="t mov" style={{ minWidth: 780 }}><thead><tr><th>Objeto</th><th>Proveedor</th><th>Firma</th><th className="r">Valor</th></tr></thead><tbody>{m.recientes.map((r, i) => <tr key={i}><td style={{ maxWidth: 420 }}>{r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="clip">{r.objeto || "Ver contrato"}</a> : <span className="clip">{r.objeto}</span>}<span className="small mute">{r.entidad}</span></td><td data-l="Proveedor"><Link href={`/mercado?proveedor=${encodeURIComponent(r.proveedor)}&anio=${f.anio}`}>{r.proveedor}</Link></td><td data-l="Firma" style={{ whiteSpace: "nowrap" }}>{date(r.fecha)}</td><td data-l="Valor" className="r num strong">{money(r.valor)}</td></tr>)}</tbody></table></div></section></>;
}
