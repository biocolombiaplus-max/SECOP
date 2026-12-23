import { BellPlus, ExternalLink, Mail, Phone, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { AutoSelect, Confirm, Dialog, Form } from "@/components/client";
import { CamposFiltro } from "@/components/filtros";
import { Postular } from "@/components/postular";
import { Empty, Ficha, Top } from "@/components/ui";
import { agregarFuente, quitarFuente, releerFuente } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { date, moneyShort, num } from "@/lib/format";
import { DIRECTOS, FUENTES, direccion, fuentes, leerFuentes, paginaDe, proximas, type Compra, type Pagina } from "@/lib/fuentes";
import { DEPARTAMENTOS, ORDENES, filtrosDeParams, paramsDeFiltros, type Filtros } from "@/lib/secop";

export const metadata = { title: "Buscar procesos" };
export const maxDuration = 60;
type SP = Record<string, string | string[] | undefined>;
export default async function P({ searchParams }: { searchParams: Promise<SP> }) {
  const { fuente: fq, ...sp } = await searchParams, { company } = await ctx();
  const fu = FUENTES.find((x) => x.key === fq) ?? FUENTES[0], nuevo = !Object.keys(sp).length;
  // La primera visita ya muestra lo que encaja con la empresa.
  const f = nuevo ? { ...filtrosDeParams({}), q: company.keywords.join(", "), unspsc: company.unspsc } : filtrosDeParams(sp);
  const orden = String(sp.orden ?? "recientes"), pagina = Math.max(1, Number(sp.pagina) || 1), qs = paramsDeFiltros(f);
  const ir = (k: string, pag = 1) => { const x = paramsDeFiltros(f); if (!f.q) x.set("q", ""); if (k) x.set("fuente", k); else x.set("orden", orden); if (pag > 1) x.set("pagina", String(pag)); return `/buscar?${x}`; };
  return <>
    <Top title="Buscar procesos" actions={fu.key !== "plan" && <Link className="btn" href={`/alertas/editar?${qs}`}><BellPlus size={17} />Crear alerta con esta búsqueda</Link>}>{fu.texto}</Top>
    <nav className="fuentes" aria-label="Dónde buscar">{FUENTES.map((x) => <Link key={x.key} href={ir(x.key)} aria-current={x.key === fu.key ? "page" : undefined}>{x.label}</Link>)}</nav>
    <div className="split buscar">
      <div className="stack"><Suspense key={`${fu.key}${qs}${orden}${pagina}`} fallback={<div className="load" role="status" aria-label="Buscando"><i /><i /><i /></div>}><Resultados f={f} fu={fu.key} orden={orden} pagina={pagina} ir={ir} /></Suspense>
        {fu.key === "web" && <Vigiladas />}</div>
      <aside className="panel" id="filtros"><form action="/buscar" className="stack-s" key={fu.key + qs.toString()}>
        <CamposFiltro f={f} fuente={fu.key} />
        {!fu.key && <><label className="tick"><input type="checkbox" name="cerradas" value="1" defaultChecked={!f.abiertas} />Incluir procesos cerrados y adjudicados</label><input type="hidden" name="orden" value={orden} /></>}
        {fu.key && <input type="hidden" name="fuente" value={fu.key} />}
        <div className="row"><button className="btn pri"><Search size={17} />Buscar</button><Link className="btn quiet" href={`/buscar?q=${fu.key && `&fuente=${fu.key}`}`}>Limpiar</Link></div></form></aside>
    </div></>;
}
async function Resultados({ f, fu, orden, pagina, ir }: { f: Filtros; fu: string; orden: string; pagina: number; ir: (k: string, p?: number) => string }) {
  const { company } = await ctx();
  let r: Pagina | null = null, plan: Awaited<ReturnType<typeof proximas>> = { compras: [], faltan: [] };
  // Mantiene al día las páginas oficiales; cada una se lee máximo una vez cada cuatro horas.
  if (fu === "web") after(() => leerFuentes().then((e) => e.forEach((x) => console.error("[fuentes]", x))).catch((e) => console.error("[fuentes]", e)));
  try { if (fu === "plan") plan = await proximas(f); else r = await paginaDe(fu, f, orden, pagina); }
  catch (e) { return <Empty title="No pudimos consultar el portal" action={<Link className="btn pri" href={ir(fu)}>Intentar de nuevo</Link>}>{(e as Error).message}</Empty>; }
  if (!r) return <Compras cs={plan.compras} faltan={plan.faltan} pagina={pagina} ir={ir} />;
  const mios = new Map((await q<{ id: string; process_id: string }>("select id,process_id from bids where company_id=$1 and process_id=any($2::text[])", [company.id, r.procesos.map((p) => p.id)])).map((b) => [b.process_id, b.id]));
  if (!r.procesos.length) return <Empty title={fu === "web" ? "Ningún aviso abierto coincide hoy" : "Ningún proceso coincide"} action={fu === "web" ? <Link className="btn" href="/buscar?q=&fuente=web">Ver todos los avisos</Link> : <a className="btn" href="#filtros">Cambiar filtros</a>}>{fu === "web" ? "Crea una alerta con esta búsqueda y te avisamos cuando una entidad publique algo así en su página." : fu ? "Prueba con palabras más cortas o menos filtros." : "Prueba con menos filtros, palabras más cortas o incluye los procesos cerrados."}</Empty>;
  const pags = r.total != null ? Math.ceil(r.total / 20) : null, cosa = fu === "web" ? ["aviso", "avisos"] : ["proceso", "procesos"];
  return <section className="stack-s" aria-label="Resultados">
    <a className="btn solo-movil" href="#filtros">Ver filtros</a>
    <div className="between"><p>{r.total != null ? <><b className="num">{num(r.total)}</b> {r.total === 1 ? cosa[0] : cosa[1]}{r.valor > 0 && ` por ${moneyShort(r.valor)}`}</> : "Resultados"}</p>
      {!fu && <form action="/buscar" className="row">{[...paramsDeFiltros(f)].map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}{!f.q && <input type="hidden" name="q" value="" />}<AutoSelect name="orden" defaultValue={orden} className="in" aria-label="Ordenar" style={{ width: "auto" }}>{Object.entries(ORDENES).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</AutoSelect></form>}</div>
    <div className="fichas">{r.procesos.map((p) => <Ficha key={p.id} p={p} c={company} extra={mios.has(p.id) ? <Link className="btn sm" href={`/postulaciones/${mios.get(p.id)}`}>Ver postulación</Link> : p.abierto ? <Postular id={p.id} sm /> : null} />)}</div>
    <Paginas pagina={pagina} pags={pags} mas={r.mas} ir={(p) => ir(fu, p)} />
  </section>;
}
const Paginas = ({ pagina, pags, mas, ir }: { pagina: number; pags: number | null; mas: boolean; ir: (p: number) => string }) => <nav className="between" aria-label="Páginas">{pagina > 1 ? <Link className="btn" href={ir(pagina - 1)}>Anterior</Link> : <span />}<span className="mute num">Página {num(pagina)}{pags ? ` de ${num(pags)}` : ""}</span>{mas ? <Link className="btn" href={ir(pagina + 1)}>Siguiente</Link> : <span />}</nav>;

function Compras({ cs, faltan, pagina, ir }: { cs: Compra[]; faltan: string[]; pagina: number; ir: (k: string, p?: number) => string }) {
  const aviso = faltan.length > 0 && <p className="msg warn">El portal no respondió para {faltan.join(", ")}. <Link href={ir("plan", pagina)}>Recarga</Link> en un momento para completar la lista.</p>;
  if (!cs.length && aviso) return aviso;
  if (!cs.length) return <Empty title="Ninguna compra planeada coincide" action={<a className="btn" href="#filtros">Cambiar filtros</a>}>Prueba con palabras más cortas. Muchas entidades publican su plan del año entre diciembre y enero.</Empty>;
  const pag = cs.slice((pagina - 1) * 20, pagina * 20);
  const carta = (c: Compra) => `mailto:${c.correo}?${new URLSearchParams({ subject: `Interés en participar: ${c.objeto.slice(0, 90)}`, body: `Buen día.\n\nVimos en su plan anual de adquisiciones la compra «${c.objeto.slice(0, 400)}», prevista para ${c.cuando.toLowerCase()}.\n\nNuestra empresa presta este servicio y nos gustaría recibir la invitación o la solicitud de cotización cuando la abran.\n\nQuedamos atentos.` }).toString().replace(/\+/g, "%20")}`;
  return <section className="stack-s" aria-label="Próximas compras"><a className="btn solo-movil" href="#filtros">Ver filtros</a>
    <p><b className="num">{num(cs.length)}</b> {cs.length === 1 ? "compra planeada" : "compras planeadas"} en los próximos meses. Las fechas y los valores son estimados por cada entidad.</p>{aviso}
    <div className="fichas">{pag.map((c) => <article className="ficha" key={c.id}><div className="hoja calm"><i>{c.cuando.split(" ")[0]}</i><b className="num" style={{ fontSize: 19 }}>{c.anio}</b></div><div><p className="ent">{c.entidad}</p><h3>{c.objeto}</h3><div className="meta">{c.modalidad && <span className="tag">{c.modalidad[0] + c.modalidad.slice(1).toLowerCase()}</span>}</div>
      <p className="small row" style={{ gap: "4px 16px", marginTop: 8 }}>{/@/.test(c.correo) && <a className="row" style={{ gap: 6, overflowWrap: "anywhere" }} href={carta(c)}><Mail size={15} aria-hidden />{c.correo.toLowerCase()}</a>}{/\d{6}/.test(c.telefono) && <span className="row mute" style={{ gap: 6 }}><Phone size={15} aria-hidden />{c.telefono}</span>}</p></div><div className="val"><b className="num">{moneyShort(c.valor)}</b></div></article>)}</div>
    <Paginas pagina={pagina} pags={Math.ceil(cs.length / 20)} mas={cs.length > pagina * 20} ir={(p) => ir("plan", p)} /></section>;
}
async function Vigiladas() {
  const { user } = await ctx(), xs = await fuentes(), admin = user.role === "admin";
  return <section className="panel flush"><div className="between"><div><h2>Páginas que revisamos por ti</h2><p className="mute small">Leemos solo el título, el estado y el enlace. El aviso completo siempre está en la página de la entidad.</p></div>
      {admin && <Dialog label={<><Plus size={16} />Agregar página</>} title="Agregar página oficial" className="btn sm"><Form action={agregarFuente} submit="Probar y agregar" reset><label className="field"><span>Entidad</span><input name="name" required placeholder="E.S.E. Hospital de…" /></label><label className="field"><span>Dirección de la página</span><input name="url" type="text" inputMode="url" required placeholder="https://…/contratacion" /><small>La página donde publican invitaciones o convocatorias. Si la dirección lleva el año, escribe {"{año}"} en su lugar.</small></label><label className="field"><span>Departamento</span><select name="depto"><option value="">Todo el país</option>{DEPARTAMENTOS.map((d) => <option key={d}>{d}</option>)}</select></label></Form></Dialog>}</div>
    <div className="list">{xs.map((x) => <div className="between" key={x.id}><div style={{ flex: "1 1 260px" }}><a className="strong" href={direccion(x.url)} target="_blank" rel="noreferrer">{x.name}</a><p className="small mute">{x.last_ok ? `Revisada el ${date(x.last_ok, true)}` : "Pendiente de la primera revisión"}</p>{admin && x.last_error && <p className="small" style={{ color: "var(--hot)" }}>{x.last_error}</p>}</div><div className="row"><span className="tag">{x.abiertos} {x.abiertos === 1 ? "abierto" : "abiertos"}</span>{admin && <><Form action={releerFuente} submit="Revisar" btn="btn sm quiet"><input type="hidden" name="id" value={x.id} /></Form><Confirm action={quitarFuente} id={x.id} ask={`¿Dejar de revisar la página de ${x.name}?`} label={`Quitar ${x.name}`}><Trash2 size={15} /></Confirm></>}</div></div>)}
      {!xs.length && <p className="mute">La lista se prepara con la primera revisión. Recarga en un momento.</p>}</div>
    <div className="between" style={{ borderTop: "1px solid var(--line)" }}><div><h2>Portales con registro propio</h2><p className="mute small">Estas empresas invitan desde su sistema y no dejan leer la lista desde afuera. Inscríbete como proveedor. Sus compras planeadas suelen estar en <Link href="/buscar?q=&fuente=plan">Próximas compras</Link>.</p></div></div>
    <div className="list">{DIRECTOS.map((x) => <a className="li" key={x.url} href={x.url} target="_blank" rel="noreferrer"><div><p className="strong">{x.name}</p><p className="small mute">{x.texto}</p></div><ExternalLink size={17} aria-hidden /></a>)}</div></section>;
}
