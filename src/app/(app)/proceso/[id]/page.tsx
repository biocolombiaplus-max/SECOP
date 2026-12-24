import { ArrowLeft, BrainCircuit, Check, ExternalLink, FileDown, Share2, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Postular } from "@/components/postular";
import { Empty, Hoja } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { date, money, num, pct } from "@/lib/format";
import { afinidad, nivel } from "@/lib/match";
import { traer } from "@/lib/fuentes";
import { archivos, esOfertable, historialPrecios, type Proceso } from "@/lib/secop";

export const metadata = { title: "Proceso" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id), { company } = await ctx();
  let p: Proceso | undefined, error = "";
  try { p = (await traer([id]))[0]; } catch (e) { error = (e as Error).message; }
  p ??= (await one<{ data: Proceso }>("select data from hits where company_id=$1 and process_id=$2", [company.id, id]))?.data;
  if (!p) return <Empty title="No encontramos este proceso" action={<Link className="btn" href="/buscar">Volver a buscar</Link>}>{error || "Puede que la entidad lo haya retirado de su portal."}</Empty>;
  await q("update hits set state='vista' where company_id=$1 and process_id=$2 and state='nueva'", [company.id, id]);
  const mio = await one<{ id: string }>("select id from bids where company_id=$1 and process_id=$2", [company.id, id]), a = afinidad(p, company), of = !!p.fuente || esOfertable(p.modalidad);
  const compartir = [`*${p.entidad}*`, (p.descripcion || p.nombre).slice(0, 300), "", `Número: ${p.ref}`, p.precio && `Presupuesto: ${money(p.precio)}`, p.cierre && `Cierre: ${date(p.cierre, true)}`, p.url && `\n${p.url}`].filter((x) => typeof x === "string").join("\n");
  const datos: [string, React.ReactNode][] = [["Número", p.ref], ["Modalidad", p.modalidad], ["Tipo de contrato", p.tipo], ["Duración", p.duracion], ["Estado", [p.estado, p.fase].filter(Boolean).join(" · ")], ["Lugar", [p.ciudad, p.depto].filter(Boolean).join(", ")], ["NIT de la entidad", p.nit], ["Código UNSPSC", p.unspsc], ["Publicado", p.publicado && date(p.publicado)], ["Última actualización", p.actualizado && date(p.actualizado)], ["Ofertas recibidas", p.respuestas ? num(p.respuestas) : ""]];
  return <>
    <Link className="back" href="/buscar"><ArrowLeft size={16} />Buscar procesos</Link>
    <header style={{ marginBottom: 26 }}><p className="mute" style={{ marginBottom: 6 }}>{p.entidad}</p><h1 style={{ fontSize: "clamp(19px,2.4vw,28px)", maxWidth: "46ch", textWrap: "pretty" }}>{p.descripcion || p.nombre}</h1></header>
    <div className="split proc">
      <div className="stack">
        {p.fuente && <p className="msg info">{p.fuente === "SECOP I" ? "Este proceso está en el SECOP I. Los documentos y la forma de presentar la oferta están en el portal oficial." : `Lo encontramos en la página oficial de ${p.fuente}. Los documentos, la fecha de cierre y la forma de presentarse están en su aviso.`}</p>}
        {!of && <p className="msg warn">Esta modalidad no recibe ofertas por SECOP II: normalmente la entidad ya tiene definido el proveedor. Úsala para conocer precios y competidores.</p>}
        {p.adjudicado && <p className="msg info">Adjudicado{p.proveedor && ` a ${p.proveedor}`}{p.valorAdjudicado ? ` por ${money(p.valorAdjudicado)}` : ""}.</p>}
        <section className="panel"><h2>Datos del proceso</h2><dl className="dl">{datos.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
        {!p.fuente && <><Suspense fallback={<div className="load"><i /></div>}><Precios p={p} /></Suspense>
        <Suspense fallback={<div className="load"><i /></div>}><Docs p={p} /></Suspense></>}
      </div>
      <aside className="stack">
        <section className="panel stack-s clave"><div className="row" style={{ flexWrap: "nowrap", gap: 16 }}><div style={{ width: 84, flex: "none" }}><Hoja cierre={p.cierre} /></div><div><p className="mute small">Presupuesto oficial</p><p style={{ font: "660 22px/1.2 var(--display)" }} className="num">{money(p.precio)}</p><p className="small mute" style={{ marginTop: 6 }}>{p.cierre ? `Cierra el ${date(p.cierre, true)}` : p.fuente ? "Este portal no entrega la fecha de cierre. Confírmala en el aviso oficial." : "La entidad no publicó la hora de cierre"}</p></div></div>
          {(mio || p.abierto) && <div className="fija">{mio ? <Link className="btn pri wide" href={`/postulaciones/${mio.id}`}>Ver mi postulación</Link> : <Postular id={p.id} />}</div>}
          {p.url && <a className="btn" href={p.url} target="_blank" rel="noreferrer">{p.fuente && p.fuente !== "SECOP I" ? "Abrir en la página oficial" : `Abrir en ${p.fuente ?? "SECOP II"}`}<ExternalLink size={15} /></a>}
          <Link className="btn ia-b" href={`/ia/nuevo?p=${encodeURIComponent(p.id)}`}><BrainCircuit size={17} aria-hidden />Analizar el pliego con IA</Link>
          <a className="btn quiet" href={`https://wa.me/?text=${encodeURIComponent(compartir)}`} target="_blank" rel="noreferrer"><Share2 size={16} aria-hidden />Compartir por WhatsApp</a></section>
        <section className="panel"><div className="between" style={{ marginBottom: 12 }}><h2>Afinidad</h2>{a.score != null && <span className={`tag ${nivel(a.score)}`}>{a.score} %</span>}</div>
          {a.score == null ? <p className="mute">Agrega palabras clave y códigos en <Link href="/empresa#perfil">Mi empresa</Link> para saber qué tanto encaja cada proceso.</p> : <div className="stack-s">{a.razones.map((r) => <p key={r.texto} className="row small" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>{r.ok ? <Check size={17} color="var(--calm)" /> : <X size={17} color="var(--mute)" />}{r.texto}</p>)}</div>}</section>
      </aside>
    </div></>;
}
async function Precios({ p }: { p: Proceso }) {
  let h; try { h = await historialPrecios(p); } catch { return <section className="panel"><h2>A qué precio se gana</h2><p>El historial no respondió. Recarga la página para intentarlo de nuevo.</p></section>; }
  if (!h || h.casos < 3) return <section className="panel"><h2>A qué precio se gana</h2><p>No hay suficientes procesos parecidos adjudicados para calcular una referencia confiable.</p></section>;
  return <section className="panel"><h2>A qué precio se gana</h2><p>Según {num(h.casos)} procesos parecidos ya adjudicados en {h.ambito}.</p>
    <div className="two"><div><p style={{ font: "660 32px/1.1 var(--display)" }} className="num">{pct(h.mediana!)}</p><p className="mute small">del presupuesto es el valor típico adjudicado{p.precio ? `, unos ${money(Math.round((p.precio * h.mediana!) / 100))} en este proceso` : ""}</p>{h.ofertas && <p style={{ marginTop: 12 }}><b className="num">{num(Math.round(h.ofertas))}</b> <span className="mute small">ofertas por proceso, normalmente</span></p>}</div>
      <div><p className="lab" style={{ marginBottom: 6 }}>Quiénes ganan más</p>{h.proveedores.map((x) => <p key={x.nombre} className="small between" style={{ flexWrap: "nowrap", padding: "4px 0" }}><Link href={`/mercado?proveedor=${encodeURIComponent(x.nombre)}`}>{x.nombre}</Link><span className="num mute">{x.veces}</span></p>)}</div></div></section>;
}
async function Docs({ p }: { p: Proceso }) {
  let d; try { d = await archivos(p); } catch { d = null; }
  return <section className="panel flush"><div className="between"><h2>Documentos publicados</h2>{d && d.length > 0 && <span className="mute small">{d.length}</span>}</div><div className="list">{d?.length ? d.map((x, i) => x.url ? <a className="li" key={i} href={x.url} target="_blank" rel="noreferrer"><div><p className="strong" style={{ overflowWrap: "anywhere" }}>{x.nombre}</p><p className="small mute">{date(x.fecha)}</p></div><FileDown size={18} /></a> : <p key={i}>{x.nombre}</p>) : <p className="mute">{d ? "Los datos abiertos aún no incluyen los documentos de este proceso." : "La lista de documentos no respondió."} Consúltalos en SECOP II.</p>}</div></section>;
}
