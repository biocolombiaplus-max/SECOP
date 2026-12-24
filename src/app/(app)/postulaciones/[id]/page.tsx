import { BrainCircuit, ArrowLeft, Check, ExternalLink, FileText, FolderDown, Paperclip, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Confirm, Dialog, Form, Submit, Subir } from "@/components/client";
import { Cotizador } from "@/components/cotizador";
import { Etapa } from "@/components/tablero";
import { Hoja } from "@/components/ui";
import { agregarItem, borrarBid, enlazarDoc, generar, guardarBid, guardarReqs, marcarItem, quitarItem } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { getSetting, one, q } from "@/lib/db";
import { estadoFirma } from "@/lib/docs/markup";
import { CATEGORIAS, PLANTILLAS } from "@/lib/docs/templates";
import { date, daysUntil, money, num } from "@/lib/format";
import { INDICADORES, verificar, type Estado } from "@/lib/match";

export const metadata = { title: "Postulación" };
const EST: Record<Estado, [string, string]> = { cumple: ["calm", "Cumple"], no: ["hot", "No cumple"], falta: ["warm", "Falta tu dato"], sin: ["", "Sin exigencia"] };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const { company } = await ctx(), { id } = await params;
  const b = /^[0-9a-f-]{36}$/i.test(id) ? await one<any>("select * from bids where id=$1 and company_id=$2", [id, company.id]) : null;
  if (!b) notFound();
  const [items, docs, evs, users, exp, smmlv] = await Promise.all([
    q<any>(`select i.*,(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'expires_at',d.expires_at,'file_id',d.file_id) order by d.id is distinct from i.document_id, array_position(i.extra,d.id)),'[]') from documents d where d.id=i.document_id or d.id=any(i.extra)) docs,g.title gtitle,g.body gbody,(select count(*)::int from jsonb_object_keys(g.signatures)) nf from bid_items i left join generated g on g.id=i.generated_id where i.bid_id=$1 order by i.position`, [id]),
    q<any>("select id,name,category,expires_at from documents where company_id=$1 and not archived and (bid_id is null or bid_id=$2) order by created_at desc", [company.id, id]),
    q<any>("select * from bid_events where bid_id=$1 order by at desc limit 30", [id]),
    q<any>("select id,name from users u where active and (role='admin' or exists(select 1 from company_members m where m.user_id=u.id and m.company_id=$1)) order by name", [company.id]),
    one<{ v: number }>("select coalesce(sum(value),0) v from experiences where company_id=$1", [company.id]), getSetting<number>("smmlv").then((v) => v ?? (company.demo ? 1750905 : undefined)),
  ]);
  const p = b.data, listos = items.filter((i) => i.done).length, cierre = b.deadline && new Date(b.deadline).toISOString();
  const expSm = smmlv ? exp!.v / smmlv : null, expE = smmlv ? verificar("min", b.reqs.experiencia, expSm || null) : "sin";
  const fmt = (v: number | null | undefined, s?: string) => (v == null ? "Sin dato" : s === "$" ? money(v) : num(v) + (s === "%" ? " %" : ""));
  return <>
    <Link className="back" href="/postulaciones"><ArrowLeft size={16} />Postulaciones</Link>
    <header className="top"><div style={{ maxWidth: "74ch" }}><p className="small" style={{ margin: "0 0 6px" }}>{p.entidad} · {p.ref}</p><h1 style={{ fontSize: "clamp(20px,2.2vw,26px)", textWrap: "pretty" }}>{p.descripcion || p.nombre}</h1></div><div className="row"><Etapa id={id} stage={b.stage} /><Link className="btn ia-b" href={`/ia/nuevo?p=${encodeURIComponent(b.process_id)}`}><BrainCircuit size={17} aria-hidden />Analizar con IA</Link><a className="btn pri" href={`/api/expediente/${id}`}><FolderDown size={17} />Descargar expediente</a></div></header>
    <div className="split proc"><div className="stack">
      <section className="panel flush"><div className="between"><div><h2>Requisitos</h2><p className="mute small">Lista base según la modalidad. Compárala con el pliego y agrega lo que falte.</p></div><span className="strong num">{listos} de {items.length} listos</span></div>
        <div className={`bar ${listos === items.length ? "done" : ""}`} style={{ borderRadius: 0, height: 4 }}><i style={{ width: `${items.length ? (100 * listos) / items.length : 0}%` }} /></div>
        <div className="list">{items.map((i) => {
          const suyos = i.docs as { id: string; name: string; expires_at: string | null; file_id: string }[], antes = !!cierre && suyos.some((d) => d.expires_at && d.expires_at < cierre.slice(0, 10)), plant = PLANTILLAS.find((x) => x.key === i.template_key);
          const cands = [...suyos, ...docs.filter((d) => (!i.category || d.category === i.category) && !suyos.some((x) => x.id === d.id))];
          return <div className={`item ${i.done ? "ok" : ""}`} key={i.id}>
            <form action={marcarItem}><input type="hidden" name="id" value={i.id} /><button className={`box ${i.done ? "on" : ""}`} aria-label={i.done ? `Reabrir ${i.title}` : `Marcar listo ${i.title}`}><Check size={16} strokeWidth={3} /></button></form>
            <div><p className="strong">{i.title}</p>{i.hint && <p className="small mute">{i.hint}</p>}{i.due && <p className="small mute">Para el {date(i.due)}</p>}
              <div className="row small" style={{ gap: "4px 14px", marginTop: suyos.length || i.gtitle ? 6 : 0 }}>{suyos.map((d) => <a className="row adj" key={d.id} href={`/api/files/${d.file_id}`} target="_blank"><Paperclip size={14} />{d.name}</a>)}{i.gtitle && <Link className="row" style={{ gap: 5 }} href={`/generador/${i.generated_id}`}><FileText size={14} />{i.gtitle}</Link>}{i.gtitle && estadoFirma(i.gbody, i.nf ?? 0) === "firmado" && <span className="tag calm">Firmado</span>}{antes && <span className="tag hot">Vence antes del cierre</span>}</div></div>
            <div className="row" style={{ gap: 4 }}>{plant && !i.generated_id && <Form action={generar} submit="Generar" btn="btn sm"><input type="hidden" name="template" value={plant.key} /><input type="hidden" name="bid_id" value={id} /><input type="hidden" name="item_id" value={i.id} /></Form>}
              <Dialog label={!suyos.length ? "Adjuntar" : suyos.length > 1 ? `Documentos (${suyos.length})` : "Agregar o cambiar"} title={i.title} className="btn sm quiet"><div className="stack">{cands.length > 0 && <form action={enlazarDoc} className="stack-s"><input type="hidden" name="id" value={i.id} /><fieldset className="ia-op doc-op"><legend>Elige uno o varios de tu archivo</legend>{cands.map((d) => <label key={d.id}><input type="checkbox" name="document_id" value={d.id} defaultChecked={suyos.some((x) => x.id === d.id)} /><span>{d.name}{d.expires_at && <small className="mute"> vence {date(d.expires_at)}</small>}</span></label>)}</fieldset><div><Submit className="btn">Guardar selección</Submit></div></form>}<div className="stack-s"><h3>Subir nuevos</h3><Subir categorias={CATEGORIAS} category={i.category ?? "otros"} itemId={i.id} bidId={["pliegos", "polizas"].includes(i.category) || !i.category ? id : undefined} /></div></div></Dialog>
              <Confirm action={quitarItem} id={i.id} ask={`¿Quitar «${i.title}» de la lista?`} label={`Quitar ${i.title}`}><Trash2 size={15} /></Confirm></div></div>; })}
          <div><Dialog label={<><Plus size={16} />Agregar requisito</>} title="Agregar requisito" className="btn sm"><Form action={agregarItem} submit="Agregar" reset><input type="hidden" name="bid_id" value={id} /><label className="field"><span>Requisito</span><input name="title" required placeholder="Visita técnica obligatoria" /></label><label className="field"><span>Fecha límite (opcional)</span><input name="due" type="date" /></label></Form></Dialog></div></div></section>
      <Cotizador id={id} lines={b.lines} presupuesto={p.precio} />
      <section className="panel"><h2>¿Cumples lo que exige el pliego?</h2><p>Escribe los mínimos del pliego y los comparamos con tus indicadores y tu experiencia.</p>
        <Form action={guardarReqs} submit="Comparar"><input type="hidden" name="id" value={id} /><div className="tw"><table className="t mov cmp" style={{ minWidth: 520 }}><thead><tr><th style={{ paddingLeft: 0 }}>Indicador</th><th>Exigido</th><th>Tuyo</th><th style={{ paddingRight: 0 }}>Resultado</th></tr></thead><tbody>
          {INDICADORES.map((x) => { const mio = company.data[`ind_${x.key}`] ? Number(company.data[`ind_${x.key}`]) : null, e = verificar(x.sentido, b.reqs[x.key], mio); return <tr key={x.key}><td style={{ paddingLeft: 0 }}>{x.label}<br /><span className="small mute">{x.sentido === "min" ? "Mínimo" : "Máximo"}</span></td><td data-l="Exigido"><input className="in" style={{ maxWidth: 150 }} name={x.key} aria-label={`${x.label} exigido`} inputMode="decimal" defaultValue={b.reqs[x.key]?.toLocaleString("es-CO") ?? ""} /></td><td className="num" data-l="Tuyo">{fmt(mio, x.sufijo)}</td><td style={{ paddingRight: 0 }}><span className={`tag ${EST[e][0]}`}>{EST[e][1]}</span></td></tr>; })}
          <tr><td style={{ paddingLeft: 0 }}>Experiencia (SMMLV)<br /><span className="small mute">Suma de tus contratos</span></td><td data-l="Exigido"><input className="in" style={{ maxWidth: 150 }} name="experiencia" aria-label="Experiencia exigida" inputMode="decimal" defaultValue={b.reqs.experiencia?.toLocaleString("es-CO") ?? ""} /></td><td className="num" data-l="Tuyo">{expSm == null ? "Falta el SMMLV en Ajustes" : fmt(Math.round(expSm))}</td><td style={{ paddingRight: 0 }}><span className={`tag ${EST[expE][0]}`}>{EST[expE][1]}</span></td></tr></tbody></table></div>
          <p className="help">La suma incluye todos tus contratos. Verifica en el pliego cuántos aceptan y qué objeto o códigos deben tener. <Link href="/empresa#indicadores">Actualizar mis indicadores</Link></p></Form></section>
    </div>
    <aside className="stack">
      <section className="panel stack-s clave"><div className="row" style={{ flexWrap: "nowrap", gap: 16 }}><div style={{ width: 84, flex: "none" }}><Hoja cierre={cierre} /></div><div><p className="mute small">Presupuesto oficial</p><p className="num" style={{ font: "660 20px/1.2 var(--display)" }}>{money(p.precio)}</p><p className="small mute" style={{ marginTop: 5 }}>{date(cierre, true)}</p></div></div>{p.url && <a className="btn" href={p.url} target="_blank" rel="noreferrer">{p.fuente ? (p.fuente === "SECOP I" ? "Ver en SECOP I" : "Ver en la página oficial") : "Presentar en SECOP II"}<ExternalLink size={15} /></a>}<Link className="small" href={`/proceso/${encodeURIComponent(p.id)}`}>Ver datos, precios y documentos del proceso</Link>
        {cierre && daysUntil(cierre)! >= 0 && daysUntil(cierre)! <= 1 && listos < items.length && <p className="msg warn">Quedan {items.length - listos} requisitos y el cierre está muy cerca.</p>}</section>
      <section className="panel"><h2>Gestión</h2><Form action={guardarBid} submit="Guardar"><input type="hidden" name="id" value={id} /><label className="field"><span>Responsable</span><select name="responsible" defaultValue={b.responsible ?? ""}><option value="">Sin asignar</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>{!b.lines.length && <label className="field"><span>Valor de la oferta</span><input name="offer_value" inputMode="numeric" defaultValue={b.offer_value?.toLocaleString("es-CO") ?? ""} /><small>Si usas el cotizador, se calcula solo.</small></label>}<label className="field"><span>Notas</span><textarea name="notes" defaultValue={b.notes} /></label></Form></section>
      <section className="panel"><h2>Historial</h2><div className="time">{evs.map((e) => <div key={e.id} className={e.author === "SECOP" ? "secop" : ""}><p>{e.text}</p><p className="small mute">{e.author} · {date(e.at, true)}</p></div>)}</div></section>
      <Confirm action={borrarBid} id={id} ask="¿Borrar esta postulación con su lista de requisitos y su cotización? Tus documentos se conservan.">Borrar postulación</Confirm>
    </aside></div></>;
}
