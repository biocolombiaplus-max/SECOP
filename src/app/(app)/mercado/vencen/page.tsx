import { BellPlus, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { NavMercado, SinMercado } from "@/components/mercado";
import { Empty, Hoja, Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { MESES_VENCE, porVencer, type FiltroVence } from "@/lib/competencia";
import { date, money, moneyShort, num, parseMoney } from "@/lib/format";
import { tieneMercado } from "@/lib/planes";
import { DEPARTAMENTOS, terminos } from "@/lib/secop";
export const metadata = { title: "Contratos por vencer" };
export const maxDuration = 60;
type SP = { q?: string; depto?: string; meses?: string; min?: string; pagina?: string };
export default async function P({ searchParams }: { searchParams: Promise<SP> }) {
  const { company } = await ctx(), sp = await searchParams;
  if (!tieneMercado(company)) return <SinMercado />;
  const f: FiltroVence = { q: typeof sp.q === "string" ? sp.q : company.keywords.slice(0, 6).join(", "), depto: DEPARTAMENTOS.includes(sp.depto ?? "") ? sp.depto! : "", meses: MESES_VENCE.includes(Number(sp.meses)) ? Number(sp.meses) : 3, min: typeof sp.min === "string" ? parseMoney(sp.min) : null };
  const pagina = Math.min(500, Math.max(1, Math.floor(Number(sp.pagina)) || 1)), k = JSON.stringify(f);
  return <><Top title="Mercado">Contratos vigentes que terminan pronto. Si la entidad sigue necesitando lo mismo, tendrá que volver a comprar.</Top><NavMercado en="/mercado/vencen" /><div className="stack">
    <form className="panel grid-f" key={k}><label className="field"><span>Qué vendes</span><input name="q" defaultValue={f.q} placeholder="reactivos, laboratorio clínico" /><small>Separa con comas.</small></label><label className="field"><span>Terminan en</span><select name="meses" defaultValue={f.meses}>{MESES_VENCE.map((m) => <option key={m} value={m}>{m === 1 ? "El próximo mes" : `Los próximos ${m} meses`}</option>)}</select></label><label className="field"><span>Departamento</span><select name="depto" defaultValue={f.depto}><option value="">Todo el país</option>{DEPARTAMENTOS.map((d) => <option key={d}>{d}</option>)}</select></label><label className="field"><span>Valor mínimo</span><input name="min" inputMode="numeric" defaultValue={f.min?.toLocaleString("es-CO")} placeholder="$ 0" /></label><div className="full"><button className="btn pri">Buscar contratos</button></div></form>
    {f.q.trim() ? <Suspense key={k + pagina} fallback={<div className="load" role="status" aria-label="Buscando"><i /><i /><i /></div>}><Datos f={f} pagina={pagina} /></Suspense> : <Empty title="¿Qué vendes?">Escribe un producto o servicio para ver qué contratos parecidos están por terminar.</Empty>}</div></>;
}
async function Datos({ f, pagina }: { f: FiltroVence; pagina: number }) {
  let r; try { r = await porVencer(f, pagina); } catch (e) { return <Empty title="No pudimos consultar los contratos">{(e as Error).message}</Empty>; }
  if (!r.contratos.length) return <Empty title="Ningún contrato coincide">Prueba con palabras más cortas, más meses o todo el país.</Empty>;
  const ir = (p: number) => `/mercado/vencen?${new URLSearchParams({ q: f.q, meses: String(f.meses), depto: f.depto, min: f.min ? String(f.min) : "", pagina: String(p) })}`, pags = Math.ceil(r.total / 20);
  // La alerta va con la palabra que coincidió, para que solo avise de compras parecidas.
  const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const alerta = (entidad: string, objeto: string) => { const t = terminos(f.q).find((x) => plano(objeto).includes(plano(x))) ?? f.q; return `/alertas/editar?${new URLSearchParams({ name: `${t} en ${entidad}`.slice(0, 120), q: t, entidad })}`; };
  return <section className="stack-s" aria-label="Contratos por vencer"><p><b className="num">{num(r.total)}</b> {r.total === 1 ? "contrato termina" : "contratos terminan"} en ese plazo, por {moneyShort(r.valor)}.</p>
    <div className="fichas">{r.contratos.map((c) => <article className="ficha" key={c.id}><Hoja cierre={c.fin} /><div><p className="ent">{c.entidad}{c.depto && ` · ${c.depto}`}</p><h3>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.objeto || "Ver contrato"}</a> : c.objeto}</h3>
      <p className="small" style={{ marginTop: 8 }}><span className="mute">Lo tiene </span><Link href={`/mercado?proveedor=${encodeURIComponent(c.proveedor)}`}>{c.proveedor || "un proveedor sin nombre publicado"}</Link></p><div className="meta"><span className="tag">Termina el {date(c.fin)}</span>{c.prorrogable && <span className="tag warm">Puede prorrogarse</span>}</div></div>
      <div className="val"><b className="num">{money(c.valor)}</b><Link className="btn sm" href={alerta(c.entidad, c.objeto)}><BellPlus size={16} aria-hidden />Avisarme</Link></div></article>)}</div>
    <nav className="between" aria-label="Páginas">{pagina > 1 ? <Link className="btn" href={ir(pagina - 1)}>Anterior</Link> : <span />}<span className="mute num">Página {num(pagina)} de {num(pags)}</span>{pagina < pags ? <Link className="btn" href={ir(pagina + 1)}>Siguiente</Link> : <span />}</nav>
    <p className="help">«Avisarme» prepara una alerta para esa entidad: te escribimos cuando abra un proceso parecido. La entidad también puede prorrogar el contrato o no volver a contratar. <a href="https://www.datos.gov.co/d/jbjy-vk9h" target="_blank" rel="noreferrer">Fuente: contratos del SECOP II<ExternalLink size={13} aria-hidden style={{ marginLeft: 4 }} /></a></p></section>;
}
