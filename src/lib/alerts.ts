import { one, q } from "./db";
import { countdown, date, daysUntil, moneyShort } from "./format";
import { limpiarDemos, procesosDemo } from "./demo";
import { recordarPagos } from "./pagos";
import { firmados } from "./competencia";
import { tieneMercado, vencido } from "./planes";
import { afinidad, type Criterios } from "./match";
import { appUrl, esc, layout, sendMail } from "./mail";
import { leerFuentes, otras, traer } from "./fuentes";
import { buscar, type Filtros, type Proceso } from "./secop";

type Company = Criterios & { plan?: string | null; paid_until?: string | null; id: string; name: string; data: Record<string, string> };
type Search = { id: string; company_id: string; name: string; filters: Filtros; frequency: string; recipients: string[]; last_mail_at: Date | null };

export interface Resumen { busquedas: number; nuevas: number; correos: number; cambios: number; recordatorios: number; errores: string[] }

async function destinatarios(c: Company) {
  const propios = (c.data.correos_alertas || "").split(/[,;\s]+/).filter((x) => x.includes("@"));
  if (propios.length) return propios;
  // Los avisos de un cliente llegan a su equipo, no a los administradores de la plataforma.
  const equipo = await q<{ email: string }>("select u.email from users u join company_members m on m.user_id=u.id where u.active and m.company_id=$1", [c.id]);
  if (equipo.length) return equipo.map((u) => u.email);
  return (await q<{ email: string }>("select email from users where active and role='admin'")).map((u) => u.email);
}

/** Ejecuta una alerta: guarda lo nuevo sin repetir procesos ya vistos por la empresa. */
export async function correrBusqueda(s: Search, c: Company) {
  let nuevas = 0;
  const vistos: Proceso[] = [];
  for (let pagina = 1; pagina <= 5; pagina++) {
    const r = await buscar({ ...s.filters, abiertas: true, publicadoDias: null }, { limite: 200, pagina, fresh: true });
    vistos.push(...r.procesos);
    if (r.leidos < 200) break;
  }
  vistos.push(...await otras(s.filters));
  for (const p of vistos) {
    const ins = await q(
      `insert into hits(company_id,search_id,process_id,data,score) values($1,$2,$3,$4::jsonb,$5) on conflict(company_id,process_id) do nothing returning id`,
      [c.id, s.id, p.id, JSON.stringify(p), afinidad(p, c).score],
    );
    nuevas += ins.length;
  }
  await q("update searches set last_run_at=now(), last_error=null where id=$1", [s.id]);
  return nuevas;
}

const tarjeta = (p: Proceso, score: number | null) => `
<table role="presentation" width="100%" style="border:1px solid #e1e5f0;border-radius:11px;margin:0 0 12px" cellpadding="0" cellspacing="0"><tr><td style="padding:16px 18px">
<div style="font-size:12px;color:#6b7290">${esc([p.entidad, p.depto, p.fuente && (p.fuente === "SECOP I" ? p.fuente : "Página oficial")].filter(Boolean).join(" · "))}</div>
<a href="${esc(`${appUrl()}/proceso/${encodeURIComponent(p.id)}`)}" style="display:block;margin:5px 0 8px;color:#11162b;font-weight:600;font-size:15px;line-height:1.4;text-decoration:none">${esc((p.descripcion || p.nombre).slice(0, 220))}</a>
<div style="font-size:13px;color:#2b324b"><b>${esc(moneyShort(p.precio))}</b> · ${esc(p.modalidad)} · <b style="color:#c2362b">${esc(countdown(p.cierre))}</b>${score != null ? ` · Afinidad ${score} %` : ""}</div>
</td></tr></table>`;

export async function correoAlerta(s: Search) {
  if (s.frequency === "diaria" && s.last_mail_at && Date.now() - +new Date(s.last_mail_at) < 20 * 36e5) return 0;
  const hits = await q<{ id: string; data: Proceso; score: number | null }>(
    "select id,data,score from hits where search_id=$1 and emailed_at is null and state<>'descartada' order by score desc nulls last, found_at desc", [s.id]);
  const vivos = hits.filter((h) => countdown(h.data.cierre) !== "Cerrado");
  if (vivos.length) {
    const n = vivos.length, top = vivos.slice(0, 15);
    await sendMail(s.recipients, `${n === 1 ? "1 oportunidad nueva" : `${n} oportunidades nuevas`}: ${s.name}`,
      layout(n === 1 ? "Encontramos 1 oportunidad nueva" : `Encontramos ${n} oportunidades nuevas`,
        `Coinciden con tu alerta «${s.name}».${n > top.length ? ` Aquí van las ${top.length} más afines.` : ""}`,
        top.map((h) => tarjeta(h.data, h.score)).join(""), { href: `${appUrl()}/oportunidades`, label: "Ver todas las oportunidades" }));
    await q("update searches set last_mail_at=now() where id=$1", [s.id]);
  }
  if (hits.length) await q("update hits set emailed_at=now() where id = any($1::uuid[])", [hits.map((h) => h.id)]);
  return vivos.length ? 1 : 0;
}

/** Compara lo que cambió en un proceso que la empresa ya sigue. */
export function cambios(a: Proceso, b: Proceso): string[] {
  const out: string[] = [];
  if (a.cierre !== b.cierre) out.push(`Fecha de cierre: ${date(a.cierre, true)} → ${date(b.cierre, true)}`);
  if (a.precio !== b.precio) out.push(`Presupuesto: ${moneyShort(a.precio)} → ${moneyShort(b.precio)}`);
  if (a.estado !== b.estado) out.push(`Estado: ${a.estado || "sin definir"} → ${b.estado || "sin definir"}`);
  if (a.fase !== b.fase) out.push(`Fase: ${a.fase || "sin definir"} → ${b.fase || "sin definir"}`);
  if (!a.adjudicado && b.adjudicado) out.push(`Adjudicado a ${b.proveedor || "un proveedor sin nombre publicado"}${b.valorAdjudicado ? ` por ${moneyShort(b.valorAdjudicado)}` : ""}`);
  return out;
}

const ACTIVAS = "('analisis','preparando','presentada','evaluacion')";

async function seguimiento(r: Resumen, porEmpresa: Map<string, string[]>) {
  const bids = await q<{ id: string; company_id: string; process_id: string; data: Proceso }>(`select b.id,b.company_id,b.process_id,b.data from bids b join companies c on c.id=b.company_id where not c.demo and b.stage in ${ACTIVAS}`);
  if (!bids.length) return;
  const nuevos = new Map((await traer([...new Set(bids.map((b) => b.process_id))], true)).map((p) => [p.id, p]));
  for (const b of bids) {
    const p = nuevos.get(b.process_id);
    if (!p) continue;
    const c = cambios(b.data, p);
    if (!c.length) continue;
    r.cambios++;
    await q("update bids set data=$2::jsonb, deadline=$3, updated_at=now() where id=$1", [b.id, JSON.stringify(p), p.cierre]);
    for (const t of c) await q("insert into bid_events(bid_id,author,text) values($1,'SECOP',$2)", [b.id, t]);
    const l = porEmpresa.get(b.company_id) ?? [];
    l.push(fila(`Cambió: ${p.entidad}`, c.join(". "), `/postulaciones/${b.id}`));
    porEmpresa.set(b.company_id, l);
  }
}
const fila = (t: string, d: string, href: string) =>
  `<div style="border-left:3px solid #2f45f5;padding:4px 0 4px 14px;margin:0 0 16px"><a href="${esc(appUrl() + href)}" style="color:#11162b;font-weight:600;text-decoration:none">${esc(t)}</a><div style="font-size:14px;color:#545b75;line-height:1.5;margin-top:3px">${esc(d)}</div></div>`;

const nuevoAviso = async (key: string) => (await q("insert into sent_reminders(key) values($1) on conflict do nothing returning key", [key])).length > 0;

async function recordatorios(r: Resumen, porEmpresa: Map<string, string[]>, claves: Map<string, string[]>) {
  const poner = async (cid: string, key: string, html: string) => {
    if (!(await nuevoAviso(key))) return;
    r.recordatorios++;
    porEmpresa.set(cid, [...(porEmpresa.get(cid) ?? []), html]);
    claves.set(cid, [...(claves.get(cid) ?? []), key]);
  };
  const bids = await q<{ id: string; company_id: string; deadline: Date; data: Proceso; faltan: number }>(
    `select b.id,b.company_id,b.deadline,b.data,(select count(*)::int from bid_items i where i.bid_id=b.id and not i.done) faltan
     from bids b join companies c on c.id=b.company_id where not c.demo and b.stage in ('analisis','preparando') and b.deadline > now() and b.deadline < now()+interval '8 days'`);
  for (const b of bids) {
    const d = daysUntil(b.deadline)!, hito = [1, 3, 7].find((x) => d <= x);
    if (hito) await poner(b.company_id, `cierre:${b.id}:${+new Date(b.deadline)}:${hito}`,
      fila(`${countdown(b.deadline)}: ${b.data.entidad}`, `${date(b.deadline, true)}. ${b.faltan ? `Faltan ${b.faltan} requisitos por completar.` : "Todos los requisitos están listos: no olvides presentar la oferta en SECOP II."}`, `/postulaciones/${b.id}`));
  }
  const docs = await q<{ id: string; company_id: string; name: string; expires_at: string }>("select d.id,d.company_id,d.name,d.expires_at from documents d join companies c on c.id=d.company_id where not c.demo and not archived and expires_at <> '' and expires_at is not null");
  for (const x of docs) {
    const d = daysUntil(x.expires_at)!, hito = d < 0 ? -1 : [0, 7, 30].find((h) => d <= h);
    if (d < -30 || hito === undefined) continue;
    await poner(x.company_id, `doc:${x.id}:${x.expires_at}:${hito}`,
      fila(`${d < 0 ? "Venció" : d === 0 ? "Vence hoy" : `Vence en ${d} días`}: ${x.name}`, `Fecha de vencimiento: ${date(x.expires_at)}. Sube la versión actualizada.`, "/documentos"));
  }
}

/** Avisa los contratos que firmó cada competidor desde que la empresa empezó a vigilarlo. */
async function competencia(r: Resumen, companies: Map<string, Company>, porEmpresa: Map<string, string[]>, claves: Map<string, string[]>) {
  const rs = (await q<{ company_id: string; nit: string; name: string; desde: string }>("select v.company_id,v.nit,v.name,to_char(greatest(v.created_at,now()-interval '30 days') at time zone 'America/Bogota','YYYY-MM-DD') desde from rivals v join companies c on c.id=v.company_id where not c.demo"))
    .filter((v) => { const c = companies.get(v.company_id); return c && tieneMercado(c) && !vencido(c); });
  const nits = [...new Set(rs.map((v) => v.nit))], cs: Awaited<ReturnType<typeof firmados>> = [];
  // De a 40 empresas por consulta, para que ninguna deje por fuera a las demás.
  for (let i = 0; i < nits.length; i += 40) { const g = nits.slice(i, i + 40); cs.push(...await firmados(g, rs.filter((v) => g.includes(v.nit)).map((v) => v.desde).sort()[0], 1000, true)); }
  for (const v of rs) {
    const nuevos = [];
    for (const x of cs) if (x.nit === v.nit && x.id && x.firma && x.firma.slice(0, 10) >= v.desde) {
      const key = `rival:${v.company_id}:${x.id}`;
      if (await nuevoAviso(key)) { nuevos.push(x); claves.set(v.company_id, [...(claves.get(v.company_id) ?? []), key]); }
    }
    if (!nuevos.length) continue;
    r.recordatorios++;
    const d = nuevos.slice(0, 4).map((x) => `${x.entidad}, ${moneyShort(x.valor)}: ${x.objeto.slice(0, 110)}${x.objeto.length > 110 ? "…" : ""}`).join(" · ") + (nuevos.length > 4 ? ` · y ${nuevos.length - 4} más` : "");
    porEmpresa.set(v.company_id, [...(porEmpresa.get(v.company_id) ?? []), fila(`${v.name} firmó ${nuevos.length === 1 ? "un contrato nuevo" : `${nuevos.length} contratos nuevos`}`, d, "/mercado/competidores")]);
  }
}

export async function correrTodo(): Promise<Resumen> {
  const r: Resumen = { busquedas: 0, nuevas: 0, correos: 0, cambios: 0, recordatorios: 0, errores: [] };
  const libre = await one("insert into locks(name,at) values('alertas',now()) on conflict(name) do update set at=now() where locks.at < now()-interval '10 minutes' returning name");
  if (!libre) return { ...r, errores: ["Ya hay una revisión en curso."] };
  try {
    // Primero las páginas oficiales: lo que aparezca hoy entra en las alertas de hoy.
    try { for (const e of await leerFuentes()) console.error("[fuentes]", e); } catch (e) { r.errores.push(`Páginas oficiales: ${e instanceof Error ? e.message : e}`); }
    const companies = new Map((await q<Company>("select * from companies where not demo")).map((c) => [c.id, c]));
    for (const s of await q<Search>("select s.* from searches s join companies c on c.id=s.company_id where not c.demo and s.frequency<>'pausada' order by s.last_run_at nulls first")) {
      const c = companies.get(s.company_id)!;
      if (vencido(c)) continue;
      r.busquedas++;
      if (!s.recipients.length) s.recipients = await destinatarios(c);
      try {
        r.nuevas += await correrBusqueda(s, c);
        r.correos += await correoAlerta(s);
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        r.errores.push(`${s.name}: ${m}`);
        await q("update searches set last_error=$2 where id=$1", [s.id, m]);
      }
    }
    const porEmpresa = new Map<string, string[]>(), claves = new Map<string, string[]>();
    try { await seguimiento(r, porEmpresa); } catch (e) { r.errores.push(`Seguimiento: ${e instanceof Error ? e.message : e}`); }
    await recordatorios(r, porEmpresa, claves);
    const conProcesos = new Set(porEmpresa.keys());
    try { await competencia(r, companies, porEmpresa, claves); } catch (e) { r.errores.push(`Competidores: ${e instanceof Error ? e.message : e}`); }
    for (const [cid, partes] of porEmpresa) {
      const c = companies.get(cid)!;
      if (vencido(c)) continue;
      try {
        await sendMail(await destinatarios(c), conProcesos.has(cid) ? `${partes.length === 1 ? "1 aviso" : `${partes.length} avisos`} de tus procesos: ${c.name}` : `Tu competencia firmó contratos: ${c.name}`,
          layout(conProcesos.has(cid) ? "Tus procesos necesitan atención" : "Tu competencia se movió", `Novedades de ${c.name}.`, partes.join(""), { href: `${appUrl()}/inicio`, label: "Abrir BIOadjudica" }));
        r.correos++;
      } catch (e) {
        // Si el correo falla, el recordatorio se vuelve a intentar en la próxima revisión.
        await q("delete from sent_reminders where key = any($1::text[])", [claves.get(cid) ?? []]);
        r.errores.push(`Avisos de ${c.name}: ${e instanceof Error ? e.message : e}`);
      }
    }
    try { r.correos += await recordarPagos(); } catch (e) { r.errores.push(`Planes: ${e instanceof Error ? e.message : e}`); }
    try { await limpiarDemos(); await procesosDemo(true); } catch (e) { console.error("[demo]", e instanceof Error ? e.message : e); }
    await q("delete from sessions where expires_at < now()");
    await q("delete from cache where at < now()-interval '3 days'");
    await q("delete from login_attempts where at < now()-interval '1 day'");
    await q("delete from files where not complete and created_at < now()-interval '1 day'");
  } finally {
    await q("delete from locks where name='alertas'");
  }
  return r;
}
