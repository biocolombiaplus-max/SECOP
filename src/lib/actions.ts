"use server";
import { refresh, revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PDFDocument } from "pdf-lib";
import { after } from "next/server";
import { adminCtx, ctx as ctxDemo, endDemo, endSession, maybeCtx, session, startDemo, startSession, type Ctx } from "./auth";
import { correrBusqueda, correoAlerta, correrTodo } from "./alerts";
import { checkPassword, decrypt, encrypt, hashPassword, newToken, safeEqual, sha256 } from "./crypto";
import { getSetting, one, q, setSetting } from "./db";
import { espacios, pendientes, plain, type FirmaDoc } from "./docs/markup";
import { imageSize } from "./docs/image";
import { PLANTILLAS, requisitos } from "./docs/templates";
import { CAMPOS, rellenar, totales, valores, type BidRow, type Exp, type Linea } from "./docs/vars";
import { parseDecimal, parseMoney, splitList, today } from "./format";
import { INDICADORES } from "./match";
import { appUrl, layout, sendMail, smtp, type Smtp } from "./mail";
import { crearDemo } from "./demo";
import { direccion, leerFuente, traer, type Fuente } from "./fuentes";
import { urlSegura } from "./lector";
import { DEPARTAMENTOS, codigoUnspsc, filtrosDeParams, type Proceso } from "./secop";
import { ETAPAS } from "./etapas";
import { aprobar, avisar, crearPago, datosLlave, pago, pagoRenovacion, sesionEpayco, tokenEpayco } from "./pagos";
import { nitValido } from "./competencia";
import { IAError, modelos } from "./gemini";
import { LEGIBLE, MIAS, cartaObservaciones, nuevos, preguntar, procesar, type Analisis, type FuenteIA } from "./ia";
import { PLANES, limite, planDe, tieneFirma, tieneIA, type Ventas } from "./planes";

export interface Res { ok?: string; error?: string }
type F = FormData;
const t = (f: F, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const fallo = (e: unknown): Res => ({ error: e instanceof Error ? e.message : "Algo falló. Intenta de nuevo." });

/** Por defecto ninguna acción funciona en el demo. Las que sí, llaman a ctxDemo a propósito. */
async function ctx() {
  const c = await ctxDemo();
  if (c.company.demo) redirect("/activar");
  return c;
}

// ---------- Acceso ----------
export async function configurar(_: Res, f: F): Promise<Res> {
  if (await one("select 1 from users where not demo limit 1")) return { error: "La plataforma ya está configurada. Ingresa con tu cuenta." };
  const clave = process.env.SETUP_KEY;
  if (clave && !safeEqual(clave, t(f, "clave"))) return { error: "La clave de instalación no coincide." };
  const email = t(f, "email").toLowerCase(), pass = String(f.get("password") ?? "");
  if (!t(f, "nombre") || !t(f, "empresa")) return { error: "Escribe tu nombre y el de la empresa." };
  if (!EMAIL.test(email)) return { error: "Revisa el correo: no parece válido." };
  if (pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  // Una sola sentencia: si dos personas llegan a la vez, solo una crea la cuenta inicial.
  const u = await one<{ id: string }>("insert into users(name,email,password_hash,role) select $1,$2,$3,'admin' where not exists(select 1 from users where not demo) returning id", [t(f, "nombre"), email, await hashPassword(pass)]);
  if (!u) return { error: "La plataforma ya está configurada." };
  await q("insert into companies(name,nit,data) values($1,$2,$3::jsonb)", [t(f, "empresa"), t(f, "nit", 30), JSON.stringify({ rep_cargo: "Representante legal" })]);
  await startSession(u.id);
  redirect("/inicio");
}
export async function ingresar(_: Res, f: F): Promise<Res> {
  const email = t(f, "email").toLowerCase();
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim(), key = `${email}|${ip}`;
  const n = await one<{ c: number }>("select count(*)::int c from login_attempts where key=$1 and at>now()-interval '15 minutes'", [key]);
  if ((n?.c ?? 0) >= 8) return { error: "Demasiados intentos. Espera 15 minutos." };
  const u = await one<{ id: string; password_hash: string; active: boolean; role: string }>("select id,password_hash,active,role from users where email=$1", [email]);
  const ok = await checkPassword(String(f.get("password") ?? ""), u?.password_hash ?? `${"0".repeat(32)}:${"0".repeat(128)}`);
  if (!u || !ok || !u.active) {
    await q("insert into login_attempts(key) values($1)", [key]);
    return { error: "El correo o la contraseña no coinciden." };
  }
  await q("delete from login_attempts where key=$1", [key]);
  await startSession(u.id);
  redirect(f.get("panel") && u.role === "admin" ? "/clientes" : "/inicio");
}
/** Anota un intento y dice si ya pasó el límite de 15 minutos. */
async function excede(key: string, max: number) {
  await q("insert into login_attempts(key) values($1)", [key]);
  return (await one<{ c: number }>("select count(*)::int c from login_attempts where key=$1 and at>now()-interval '15 minutes'", [key]))!.c > max;
}
const ipDe = async () => ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim();
async function ponerClave(id: string, pass: string) {
  await q("update users set password_hash=$2 where id=$1", [id, await hashPassword(pass)]);
  // Quien tuviera una sesión abierta o un enlace viejo queda por fuera.
  await q("delete from sessions where user_id=$1", [id]);
  await q("delete from password_resets where user_id=$1", [id]);
}
export async function pedirRecuperacion(_: Res, f: F): Promise<Res> {
  const email = t(f, "email").toLowerCase();
  if (!EMAIL.test(email)) return { error: "Revisa el correo: no parece válido." };
  if (await excede(`rec-ip|${await ipDe()}`, 10) || await excede(`rec|${email}`, 3)) return { error: "Demasiados intentos. Espera 15 minutos." };
  if (!(await smtp())) return { error: "El sistema aún no puede enviar correos. Escríbele a quien te dio el acceso." };
  // Se envía después de responder: ni el texto ni la demora revelan si la cuenta existe.
  after(async () => {
    const u = await one<{ id: string }>("select id from users where email=$1 and active", [email]);
    if (!u) return;
    const token = newToken();
    await q("delete from password_resets where expires_at<now()");
    await q("insert into password_resets(token_hash,user_id,expires_at) values($1,$2,now()+interval '30 minutes')", [sha256(token), u.id]);
    try { await sendMail([email], "Crea tu contraseña nueva", layout("Crea tu contraseña nueva", "Pediste recuperar tu acceso. El enlace sirve una sola vez, durante 30 minutos. Si no fuiste tú, ignora este correo.", "", { href: `${appUrl()}/recuperar/${token}`, label: "Crear contraseña" })); }
    catch (e) { console.error("[recuperar]", e instanceof Error ? e.message : e); }
  });
  return { ok: "Si ese correo tiene cuenta, el enlace llega en unos minutos. Revisa también Spam." };
}
export async function nuevaClave(_: Res, f: F): Promise<Res> {
  const pass = String(f.get("password") ?? "");
  if (pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  const r = await one<{ user_id: string }>("delete from password_resets r using users u where r.token_hash=$1 and r.expires_at>now() and u.id=r.user_id and u.active returning r.user_id", [sha256(t(f, "token"))]);
  if (!r) return { error: "Este enlace ya no sirve. Pide otro." };
  await ponerClave(r.user_id, pass);
  await startSession(r.user_id);
  redirect("/inicio");
}
/** Recuperación del dueño: prueba que controla el servidor con SETUP_KEY. */
export async function recuperarAdmin(_: Res, f: F): Promise<Res> {
  const clave = process.env.SETUP_KEY ?? "", pass = String(f.get("password") ?? "");
  if (clave.length < 20) return { error: "Falta la variable SETUP_KEY en el servidor." };
  if (await excede(`rec-adm|${await ipDe()}`, 5)) return { error: "Demasiados intentos. Espera 15 minutos." };
  if (!safeEqual(clave, t(f, "clave"))) return { error: "La clave de instalación no coincide." };
  if (pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  const u = await one<{ id: string; email: string }>("select id,email from users where role='admin' and active order by created_at limit 1");
  if (!u) return { error: "No hay una cuenta de administrador activa." };
  await ponerClave(u.id, pass);
  await q("delete from login_attempts where key like $1", [`${u.email}|%`]);
  return { ok: `Listo. Entra al panel con el correo ${u.email} y tu contraseña nueva.` };
}
export async function salir() {
  if ((await maybeCtx())?.company.demo) { await endDemo(); redirect("/"); }
  await endSession(); redirect("/ingresar");
}
/** Abre una empresa de ejemplo solo para este visitante. */
export async function entrarDemo(_: Res): Promise<Res> {
  if (!(await maybeCtx())?.company.demo) {
    if (await excede(`demo|${await ipDe()}`, 8)) return { error: "Ya abriste varios demos. Espera 15 minutos." };
    try { const d = await crearDemo(); await startDemo(d.user, d.company); }
    catch (e) { const m = e instanceof Error ? e.message : String(e); console.error("[demo]", m); return { error: m.startsWith("Hay muchas personas") ? m : "El portal del SECOP está lento en este momento. Intenta de nuevo en un minuto." }; }
  }
  redirect("/inicio");
}
export async function cambiarEmpresa(f: F) {
  const c = await ctx(), id = t(f, "id");
  if (c.companies.some((x) => x.id === id)) await q("update sessions set company_id=$1 where token_hash=$2", [id, (await session())!.token_hash]);
  revalidatePath("/", "layout");
  redirect("/inicio");
}

// ---------- Empresa ----------
export async function crearEmpresa(_: Res, f: F): Promise<Res> {
  await adminCtx();
  if (!t(f, "nombre")) return { error: "Escribe la razón social." };
  const r = await one<{ id: string }>("insert into companies(name,nit,data) values($1,$2,$3::jsonb) returning id", [t(f, "nombre"), t(f, "nit", 30), JSON.stringify({ rep_cargo: "Representante legal" })]);
  await q("update sessions set company_id=$1 where token_hash=$2", [r!.id, (await session())!.token_hash]);
  revalidatePath("/", "layout");
  redirect("/empresa");
}
export async function guardarEmpresa(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo();
  const data = { ...c.company.data };
  for (const x of CAMPOS) if (f.has(x.key)) data[x.key] = t(f, x.key, 1500);
  const malos = splitList(data.correos_alertas).filter((e) => !EMAIL.test(e));
  if (malos.length) return { error: `Revisa estos correos: ${malos.join(", ")}` };
  const name = f.has("name") ? t(f, "name") : c.company.name;
  if (!name) return { error: "La razón social no puede quedar vacía." };
  await q("update companies set name=$2,nit=$3,data=$4::jsonb where id=$1", [c.company.id, name, f.has("nit") ? t(f, "nit", 30) : c.company.nit, JSON.stringify(data)]);
  revalidatePath("/", "layout");
  return { ok: "Datos guardados" };
}
export async function guardarPerfil(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo();
  const min = parseMoney(f.get("min")), max = parseMoney(f.get("max"));
  if (min != null && max != null && min > max) return { error: "El valor mínimo es mayor que el máximo." };
  await q("update companies set keywords=$2::text[],unspsc=$3::text[],departments=$4::text[],min_value=$5,max_value=$6 where id=$1", [
    c.company.id, splitList(t(f, "keywords", 2000)), splitList(t(f, "unspsc", 2000)).map(codigoUnspsc).filter((x) => x.length >= 2),
    f.getAll("depto").map(String).filter((d) => DEPARTAMENTOS.includes(d)), min, max]);
  revalidatePath("/", "layout");
  return { ok: "Perfil de búsqueda guardado" };
}
export async function guardarIndicadores(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), data: Record<string, string> = { ...c.company.data };
  for (const i of INDICADORES) {
    const v = i.key === "capital" ? parseMoney(f.get(i.key)) : parseDecimal(f.get(i.key));
    if (v == null) delete data[`ind_${i.key}`]; else data[`ind_${i.key}`] = String(v);
  }
  await q("update companies set data=$2::jsonb where id=$1", [c.company.id, JSON.stringify(data)]);
  revalidatePath("/empresa");
  return { ok: "Indicadores guardados" };
}
export async function guardarExperiencia(_: Res, f: F): Promise<Res> {
  const c = await ctx(), value = parseMoney(f.get("value"));
  if (!t(f, "client") || !t(f, "object") || !value) return { error: "Completa contratante, objeto y valor." };
  await q("insert into experiences(company_id,client,contract_no,object,value,start_date,end_date,unspsc) values($1,$2,$3,$4,$5,$6,$7,$8::text[])", [
    c.company.id, t(f, "client"), t(f, "contract_no", 80), t(f, "object", 1500), value, t(f, "start_date", 10) || null, t(f, "end_date", 10) || null,
    splitList(t(f, "unspsc")).map(codigoUnspsc).filter(Boolean)]);
  revalidatePath("/empresa");
  return { ok: "Contrato agregado" };
}
export async function borrarExperiencia(f: F) {
  const c = await ctx();
  await q("delete from experiences where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  revalidatePath("/empresa");
}
export async function ponerLogo(fileId: string): Promise<Res> {
  const c = await ctx();
  const r = await one("update companies set logo_file=$2 where id=$1 and exists(select 1 from files where id=$2 and company_id=$1 and complete and mime in ('image/png','image/jpeg')) returning id", [c.company.id, fileId]);
  revalidatePath("/", "layout");
  return r ? { ok: "Logo actualizado" } : { error: "El logo debe ser PNG o JPG." };
}

// ---------- Alertas ----------
function datosAlerta(f: F) {
  const p: Record<string, string | string[]> = {};
  for (const k of new Set(f.keys())) p[k] = f.getAll(k).map(String);
  return { filters: filtrosDeParams(p), recipients: splitList(t(f, "recipients", 1000)) };
}
export async function guardarAlerta(_: Res, f: F): Promise<Res> {
  const c = await ctx(), name = t(f, "name", 120), id = t(f, "id"), { filters, recipients } = datosAlerta(f);
  if (!name) return { error: "Ponle un nombre a la alerta." };
  if (!filters.q && !filters.unspsc.length && !filters.entidad) return { error: "Escribe palabras clave, códigos UNSPSC o una entidad. Sin eso recibirías miles de procesos." };
  const malos = recipients.filter((e) => !EMAIL.test(e));
  if (malos.length) return { error: `Revisa estos correos: ${malos.join(", ")}` };
  const freq = ["siempre", "diaria", "pausada"].includes(t(f, "frequency")) ? t(f, "frequency") : "siempre";
  if (id) await q("update searches set name=$3,filters=$4::jsonb,frequency=$5,recipients=$6::text[] where id=$1 and company_id=$2", [id, c.company.id, name, JSON.stringify(filters), freq, recipients]);
  else {
    const max = limite(c.company, "alertas"), hay = (await one<{ c: number }>("select count(*)::int c from searches where company_id=$1", [c.company.id]))!.c;
    if (hay >= max) return { error: `Tu plan ${planDe(c.company)!.nombre} incluye ${max} alertas. Borra una o cambia de plan para crear más.` };
    await q("insert into searches(company_id,name,filters,frequency,recipients) values($1,$2,$3::jsonb,$4,$5::text[])", [c.company.id, name, JSON.stringify(filters), freq, recipients]);
  }
  redirect("/alertas");
}
export async function borrarAlerta(f: F) {
  const c = await ctx();
  await q("delete from searches where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  revalidatePath("/alertas");
}
export async function pausarAlerta(f: F) {
  const c = await ctxDemo();
  await q("update searches set frequency=case when frequency='pausada' then 'siempre' else 'pausada' end where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  revalidatePath("/alertas");
}
export async function correrAlerta(_: Res, f: F): Promise<Res> {
  const c = await ctx();
  const s = await one<any>("select * from searches where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  if (!s) return { error: "Esta alerta ya no existe." };
  try {
    const n = await correrBusqueda(s, c.company as any);
    revalidatePath("/", "layout");
    if (!n) return { ok: "Revisado: no hay procesos nuevos" };
    if (!(await smtp())) return { ok: `${n} oportunidades nuevas. Configura el correo en Ajustes para recibirlas por email.` };
    if (!s.recipients.length) s.recipients = [c.user.email];
    await correoAlerta({ ...s, last_mail_at: null });
    return { ok: `${n} oportunidades nuevas, enviadas por correo` };
  } catch (e) { return fallo(e); }
}
export async function correrTodas(): Promise<Res> {
  await adminCtx();
  try {
    const r = await correrTodo();
    revalidatePath("/", "layout");
    return r.errores.length ? { error: r.errores.join(" ") } : { ok: `Revisión completa: ${r.nuevas} oportunidades nuevas y ${r.cambios} cambios` };
  } catch (e) { return fallo(e); }
}
export async function descartarHit(f: F) {
  const c = await ctxDemo();
  await q("update hits set state=case when state='descartada' then 'vista' else 'descartada' end where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  revalidatePath("/oportunidades");
}

const LLENO = "Ya usaste todo el espacio del demo. En tu cuenta no tienes este límite.";
const llenoDemo = async (tabla: "bids" | "generated", c: Ctx) => (await one<{ n: number }>(`select count(*)::int n from ${tabla} where company_id=$1`, [c.company.id]))!.n >= 20;

// ---------- Postulaciones ----------
async function bidDe(c: Ctx, id: string) {
  const b = uuid(id) ? await one<BidRow & { id: string; stage: string }>("select * from bids where id=$1 and company_id=$2", [id, c.company.id]) : undefined;
  if (!b) throw new Error("Esta postulación ya no existe.");
  return b;
}
const evento = (bid: string, c: Ctx, text: string) => q("insert into bid_events(bid_id,author,text) values($1,$2,$3)", [bid, c.user.name, text]);

export async function postular(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), pid = t(f, "process_id", 80);
  let id: string;
  try {
    const ya = await one<{ id: string }>("select id from bids where company_id=$1 and process_id=$2", [c.company.id, pid]);
    if (ya) id = ya.id;
    else {
      const p = (await traer([pid]))[0] ?? (await one<{ data: Proceso }>("select data from hits where company_id=$1 and process_id=$2", [c.company.id, pid]))?.data;
      if (!p) return { error: "No encontramos este proceso en su portal." };
      if (c.company.demo && await llenoDemo("bids", c)) return { error: LLENO };
      const max = limite(c.company, "postulaciones"), hay = (await one<{ c: number }>("select count(*)::int c from bids where company_id=$1 and stage in ('analisis','preparando','presentada','evaluacion')", [c.company.id]))!.c;
      if (hay >= max) return { error: `Tu plan ${planDe(c.company)!.nombre} incluye ${max} postulaciones activas a la vez. Cierra una o cambia de plan.` };
      id = (await one<{ id: string }>(`insert into bids(company_id,process_id,data,deadline,responsible) values($1,$2,$3::jsonb,$4,$5)
        on conflict(company_id,process_id) do update set updated_at=now() returning id`, [c.company.id, pid, JSON.stringify(p), p.cierre, c.user.id]))!.id;
      let i = 0;
      for (const r of requisitos(p.modalidad)) {
        // Si ya hay un documento vigente de esa categoría, queda enlazado y listo. De experiencia van todos los certificados, y queda por marcar porque falta la relación de contratos.
        const ds = r.category && r.category !== "pliegos" ? await q<{ id: string }>(
          "select id from documents where company_id=$1 and category=$2 and not archived and bid_id is null and (coalesce(expires_at,'')='' or expires_at>=$3) order by created_at desc limit $4", [c.company.id, r.category, today(), r.category === "experiencia" ? 40 : 1]) : [];
        await q("insert into bid_items(bid_id,title,hint,category,template_key,position,document_id,done,extra) values($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid[])", [id, r.title, r.hint, r.category ?? null, r.template ?? null, i++, ds[0]?.id ?? null, ds.length > 0 && !r.template, ds.slice(1).map((x) => x.id)]);
      }
      await evento(id, c, "Creó la postulación");
      await q("update hits set state='vista' where company_id=$1 and process_id=$2", [c.company.id, pid]);
    }
  } catch (e) { return fallo(e); }
  redirect(`/postulaciones/${id}`);
}
export async function moverEtapa(id: string, stage: string): Promise<Res> {
  const c = await ctxDemo(), e = ETAPAS.find((x) => x.key === stage);
  if (!e) return { error: "Etapa desconocida." };
  try {
    const b = await bidDe(c, id);
    if (b.stage !== stage) {
      await q("update bids set stage=$2,updated_at=now() where id=$1", [id, stage]);
      await evento(id, c, `Movió la postulación a «${e.label}»`);
    }
    revalidatePath("/postulaciones", "layout");
    return { ok: `Ahora está en «${e.label}»` };
  } catch (x) { return fallo(x); }
}
export async function guardarBid(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), id = t(f, "id");
  try {
    await bidDe(c, id);
    const r = t(f, "responsible"), ok = uuid(r) && (await one("select 1 from users where id=$1", [r]));
    await q("update bids set notes=$2,offer_value=case when $5::boolean then $3::float8 else offer_value end,responsible=$4,updated_at=now() where id=$1", [id, t(f, "notes", 8000), parseMoney(f.get("offer_value")), ok ? r : null, f.has("offer_value")]);
    revalidatePath(`/postulaciones/${id}`);
    return { ok: "Guardado" };
  } catch (e) { return fallo(e); }
}
export async function borrarBid(f: F) {
  const c = await ctxDemo();
  await q("delete from bids where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  redirect("/postulaciones");
}
export async function guardarLineas(id: string, lines: Linea[]): Promise<Res> {
  const c = await ctxDemo();
  try {
    await bidDe(c, id);
    const nn = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0);
    const l = lines.slice(0, 500).map((x) => ({ descripcion: String(x.descripcion).trim().slice(0, 600), unidad: String(x.unidad).trim().slice(0, 30), cantidad: nn(x.cantidad), precio: nn(x.precio), iva: Math.min(100, nn(x.iva)) })).filter((x) => x.descripcion);
    await q("update bids set lines=$2::jsonb,offer_value=$3,updated_at=now() where id=$1", [id, JSON.stringify(l), l.length ? totales(l).total : null]);
    revalidatePath(`/postulaciones/${id}`);
    return { ok: "Cotización guardada" };
  } catch (e) { return fallo(e); }
}
export async function guardarReqs(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), id = t(f, "id");
  try {
    await bidDe(c, id);
    const r: Record<string, number> = {};
    for (const i of INDICADORES) { const v = i.key === "capital" ? parseMoney(f.get(i.key)) : parseDecimal(f.get(i.key)); if (v != null) r[i.key] = v; }
    const e = parseDecimal(f.get("experiencia")); if (e != null) r.experiencia = e;
    await q("update bids set reqs=$2::jsonb where id=$1", [id, JSON.stringify(r)]);
    revalidatePath(`/postulaciones/${id}`);
    return { ok: "Requisitos comparados" };
  } catch (e) { return fallo(e); }
}
const itemDe = (c: Ctx, id: string) =>
  one<{ id: string; bid_id: string; title: string; done: boolean }>("select i.* from bid_items i join bids b on b.id=i.bid_id where i.id=$1 and b.company_id=$2", [id, c.company.id]);
export async function marcarItem(f: F) {
  const c = await ctxDemo(), i = await itemDe(c, t(f, "id"));
  if (!i) return;
  await q("update bid_items set done=not done where id=$1", [i.id]);
  await evento(i.bid_id, c, `${i.done ? "Reabrió" : "Completó"}: ${i.title}`);
  revalidatePath(`/postulaciones/${i.bid_id}`);
}
export async function agregarItem(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), id = t(f, "bid_id");
  if (!t(f, "title")) return { error: "Escribe el requisito." };
  try {
    await bidDe(c, id);
    if (c.company.demo && (await one<{ n: number }>("select count(*)::int n from bid_items where bid_id=$1", [id]))!.n >= 40) return { error: LLENO };
    await q("insert into bid_items(bid_id,title,due,position) values($1,$2,$3,(select coalesce(max(position),0)+1 from bid_items where bid_id=$1))", [id, t(f, "title", 200), t(f, "due", 10) || null]);
    revalidatePath(`/postulaciones/${id}`);
    return { ok: "Requisito agregado" };
  } catch (e) { return fallo(e); }
}
export async function quitarItem(f: F) {
  const c = await ctxDemo(), i = await itemDe(c, t(f, "id"));
  if (!i) return;
  await q("delete from bid_items where id=$1", [i.id]);
  revalidatePath(`/postulaciones/${i.bid_id}`);
}
/** Un requisito puede llevar varios documentos: el primero y los adicionales. */
const fijarDocs = (item: string, ids: string[]) => q("update bid_items set document_id=$2,extra=$3::uuid[],done=$4 where id=$1", [item, ids[0] ?? null, ids.slice(1), ids.length > 0]);
export async function enlazarDoc(f: F) {
  const c = await ctxDemo(), i = await itemDe(c, t(f, "id")), ds = f.getAll("document_id").map(String).filter(uuid).slice(0, 60);
  if (!i) return;
  const ok = ds.length ? (await q<{ id: string }>("select id from documents where id=any($1::uuid[]) and company_id=$2", [ds, c.company.id])).map((x) => x.id) : [];
  await fijarDocs(i.id, ds.filter((x) => ok.includes(x)));
  revalidatePath(`/postulaciones/${i.bid_id}`);
}

// ---------- Documentos ----------
export interface NuevoDoc { fileId: string; name: string; category: string; issued?: string; expires?: string; bidId?: string; itemId?: string; suma?: boolean }
/** De estos solo sirve el más reciente: subir uno nuevo reemplaza al anterior. */
const UNICOS = ["camara", "rut", "rup"];
export async function registrarDoc(d: NuevoDoc): Promise<Res> {
  const c = await ctx();
  try {
    if (!(await one("select 1 from files where id=$1 and company_id=$2 and complete", [d.fileId, c.company.id]))) return { error: "El archivo no terminó de subir. Intenta de nuevo." };
    const item = d.itemId ? await itemDe(c, d.itemId) : undefined;
    const bid = d.bidId ? (await bidDe(c, d.bidId)).id : null;
    const r = (await one<{ id: string }>("insert into documents(company_id,bid_id,file_id,name,category,issued_at,expires_at) values($1,$2,$3,$4,$5,$6,$7) returning id", [
      c.company.id, bid, d.fileId, d.name.trim().slice(0, 200) || "Documento", d.category || "otros", d.issued || null, d.expires || null]))!;
    if (item) {
      // Se conservan los que ya estaban, menos los vencidos.
      const antes = UNICOS.includes(d.category) && !d.suma ? [] : (await q<{ id: string }>(`select d.id from bid_items i join documents d on d.id=i.document_id or d.id=any(i.extra)
        where i.id=$1 and (coalesce(d.expires_at,'')='' or d.expires_at>=$2) order by d.id<>i.document_id, array_position(i.extra,d.id)`, [item.id, today()])).map((x) => x.id);
      await fijarDocs(item.id, [...antes, r.id]);
      await evento(item.bid_id, c, `Adjuntó «${d.name}» en ${item.title}`);
    }
    revalidatePath("/", "layout");
    return { ok: "Documento guardado" };
  } catch (e) { return fallo(e); }
}
export async function editarDoc(_: Res, f: F): Promise<Res> {
  const c = await ctx();
  if (!t(f, "name")) return { error: "Escribe un nombre." };
  await q("update documents set name=$3,category=$4,issued_at=$5,expires_at=$6 where id=$1 and company_id=$2", [t(f, "id"), c.company.id, t(f, "name", 200), t(f, "category", 40), t(f, "issued", 10) || null, t(f, "expires", 10) || null]);
  revalidatePath("/documentos");
  return { ok: "Documento actualizado" };
}
export async function archivarDoc(f: F) {
  const c = await ctxDemo();
  await q("update documents set archived=not archived where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  revalidatePath("/documentos");
}
export async function borrarDoc(f: F) {
  const c = await ctx();
  await q("delete from files where company_id=$2 and id=(select file_id from documents where id=$1 and company_id=$2)", [t(f, "id"), c.company.id]);
  revalidatePath("/documentos");
}

// ---------- Generador ----------
export async function generar(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), key = t(f, "template"), bidId = t(f, "bid_id"), itemId = t(f, "item_id");
  let id: string;
  if (c.company.demo && await llenoDemo("generated", c)) return { error: LLENO };
  try {
    const propia = uuid(key) ? await one<{ name: string; body: string }>("select name,body from templates where id=$1 and company_id=$2", [key, c.company.id]) : undefined;
    const p = propia ?? PLANTILLAS.find((x) => x.key === key);
    if (!p) return { error: "Elige una plantilla." };
    const bid = bidId ? await bidDe(c, bidId) : null;
    const exps = await q<Exp>("select * from experiences where company_id=$1 order by end_date desc nulls first", [c.company.id]);
    const body = rellenar(p.body, valores(c.company, exps, bid, (await getSetting<number>("smmlv")) ?? undefined));
    id = (await one<{ id: string }>("insert into generated(company_id,bid_id,template_key,title,body) values($1,$2,$3,$4,$5) returning id", [c.company.id, bid?.id ?? null, key, p.name, body]))!.id;
    const item = itemId ? await itemDe(c, itemId) : undefined;
    if (item) await q("update bid_items set generated_id=$2 where id=$1", [item.id, id]);
    if (bid) await evento(bid.id, c, `Generó «${p.name}»`);
  } catch (e) { return fallo(e); }
  redirect(`/generador/${id}`);
}
export async function guardarGenerado(id: string, title: string, body: string): Promise<Res> {
  const c = await ctxDemo();
  if (c.company.demo && body.length > 40000) return { error: "En el demo los documentos tienen un tamaño máximo." };
  const r = await one("update generated set title=$3,body=$4,updated_at=now(),signatures=case when body=$4 then signatures else '{}'::jsonb end where id=$1 and company_id=$2 returning id", [id, c.company.id, title.trim().slice(0, 200) || "Documento", body.slice(0, 200000)]);
  if (!r) return { error: "Este documento ya no existe." };
  revalidatePath("/generador", "layout");
  return { ok: "Guardado" };
}
/** La firma queda ligada al texto que la persona vio: si el documento cambió, no se firma. */
export async function firmarGenerado(id: string, espacio: number, body: string, png: string): Promise<Res & { firma?: FirmaDoc }> {
  const c = await ctxDemo(), img = /^data:image\/png;base64,([A-Za-z0-9+/]+=*)$/.exec(png)?.[1];
  if (!tieneFirma(c.company)) return { error: "La firma con el dedo está en los planes Profesional y Agencia. Puedes cambiar de plan en Ajustes." };
  if (!uuid(id) || !img || img.length > 400_000) return { error: "No pudimos leer la firma. Bórrala y hazla de nuevo." };
  const quien = espacios(body)[espacio];
  if (!quien) return { error: "Este documento no tiene ese espacio de firma." };
  if (pendientes(body)) return { error: "Completa los datos en amarillo antes de firmar." };
  try {
    const d = imageSize(Buffer.from(img, "base64"));
    if (d?.type !== "png" || d.w > 1600 || d.h > 1600) throw new Error();
    await (await PDFDocument.create()).embedPng(img);
  } catch { return { error: "No pudimos leer la firma. Bórrala y hazla de nuevo." }; }
  const firma: FirmaDoc = { img, by: c.user.name, at: new Date().toISOString() };
  const r = await one<{ title: string; bid_id: string | null }>("update generated set signatures=signatures||jsonb_build_object($4::text,$5::jsonb),updated_at=now() where id=$1 and company_id=$2 and body=$3 returning title,bid_id", [id, c.company.id, body, String(espacio), JSON.stringify(firma)]);
  if (!r) return { error: "El documento cambió en otra ventana. Recarga la página y fírmalo de nuevo." };
  if (r.bid_id) await evento(r.bid_id, c, `Firmó «${r.title}» en el espacio de ${plain(quien[0] ?? []) || "firma"}`);
  revalidatePath("/", "layout");
  return { ok: "Firma guardada", firma };
}
export async function quitarFirma(id: string, espacio: number): Promise<Res> {
  const c = await ctxDemo();
  const r = uuid(id) ? await one<{ title: string; bid_id: string | null }>("update generated set signatures=signatures-$3::text,updated_at=now() where id=$1 and company_id=$2 returning title,bid_id", [id, c.company.id, String(espacio)]) : undefined;
  if (!r) return { error: "Este documento ya no existe." };
  if (r.bid_id) await evento(r.bid_id, c, `Quitó una firma de «${r.title}»`);
  revalidatePath("/", "layout");
  return { ok: "Firma quitada" };
}
// ---------- Pliegos con IA ----------
const SIN_IA = "La lectura de pliegos con IA está en los planes Profesional y Agencia.";
const analisisDe = (c: Ctx, id: string) => (uuid(id) ? one<Analisis>("select * from analyses where id=$1 and company_id=$2", [id, c.company.id]) : undefined);
export async function conectarIA(_: Res, f: F): Promise<Res> {
  const c = await ctx(), k = t(f, "llave", 300).replace(/\s+/g, "");
  if (!tieneIA(c.company)) return { error: SIN_IA };
  if (!/^[\w.-]{20,}$/.test(k)) return { error: "Esa no parece una llave completa. Usa el botón de copiar de AI Studio y pégala aquí." };
  try {
    await modelos(k);
    await q("update companies set ai_key=$2,ai_tail=$3 where id=$1", [c.company.id, encrypt(k), k.slice(-4)]);
    revalidatePath("/ia", "layout");
    return { ok: "Listo. Gemini quedó conectado." };
  } catch (e) { return fallo(e); }
}
export async function quitarIA(_: F) {
  const c = await ctx();
  await q("update companies set ai_key=null,ai_tail=null where id=$1", [c.company.id]);
  revalidatePath("/ia", "layout");
}
/** Recibe los archivos ya subidos, deja el análisis en marcha y sigue trabajando aunque la persona cierre la página. */
export async function analizarPliego(pid: string, pliegos: string[], mias: string[]): Promise<Res> {
  const c = await ctx();
  let id: string;
  try {
    if (!tieneIA(c.company)) return { error: SIN_IA };
    if (!(c.company as unknown as { ai_key: string | null }).ai_key) return { error: "Primero conecta tu llave de Gemini." };
    pid = String(pid).slice(0, 80);
    const p = (await one<{ data: Proceso }>("select data from bids where company_id=$1 and process_id=$2", [c.company.id, pid]))?.data ?? (await traer([pid]))[0] ?? (await one<{ data: Proceso }>("select data from hits where company_id=$1 and process_id=$2", [c.company.id, pid]))?.data;
    if (!p) return { error: "No encontramos este proceso en su portal." };
    const ids = [...pliegos, ...mias].filter((x) => typeof x === "string" && uuid(x));
    const fs = ids.length ? await q<{ file: string; name: string; category: string }>("select f.id file,f.name,d.category from documents d join files f on f.id=d.file_id where d.company_id=$1 and f.complete and f.id=any($2::uuid[])", [c.company.id, ids]) : [];
    const src = fs.filter((x) => LEGIBLE.test(x.name)).map((x): FuenteIA => ({ file: x.file, name: x.name, mio: mias.includes(x.file) })).filter((x) => !x.mio || MIAS.includes(fs.find((y) => y.file === x.file)!.category));
    const del = src.filter((x) => !x.mio);
    if (!del.length) return { error: "Sube el pliego en PDF o Word. Si viene en ZIP, descomprímelo primero." };
    if (del.length > 5 || src.length > 9) return { error: "Elige máximo 5 archivos del proceso y 4 de tu empresa." };
    const r = await one<{ id: string }>(`insert into analyses(company_id,process_id,process,sources,step) values($1,$2,$3::jsonb,$4::jsonb,'Enviando el pliego a Gemini')
      on conflict(company_id,process_id) do update set process=excluded.process,sources=excluded.sources,step=excluded.step,state='leyendo',error='',created_at=now(),updated_at=now()
      where analyses.state<>'leyendo' or analyses.updated_at<now()-interval '6 minutes' returning id`, [c.company.id, pid, JSON.stringify(p), JSON.stringify(src)]);
    if (!r) return { error: "Este pliego ya se está leyendo. Espera a que termine." };
    id = r.id;
    after(() => procesar(id));
  } catch (e) { return fallo(e); }
  redirect(`/ia/${id}`);
}
export async function preguntarIA(_: Res, f: F): Promise<Res> {
  const c = await ctx(), a = await analisisDe(c, t(f, "id")), x = t(f, "pregunta", 500);
  if (!tieneIA(c.company)) return { error: SIN_IA };
  if (!a || a.state !== "listo") return { error: "Este análisis todavía no está listo." };
  if (x.length < 4) return { error: "Escribe tu pregunta." };
  try {
    const r = await preguntar(a, x);
    await q("update analyses set chat=chat||$2::jsonb where id=$1", [a.id, JSON.stringify([{ q: x, a: r }])]);
    refresh();
    return {};
  } catch (e) { if (!(e instanceof IAError)) console.error("Pregunta", e); return e instanceof IAError ? fallo(e) : { error: "No pudimos responder. Intenta de nuevo." }; }
}
/** Lleva a la postulación lo que pide el pliego y todavía no estaba en su lista. */
export async function pasarRequisitos(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), a = await analisisDe(c, t(f, "id"));
  if (!a?.result) return { error: "Este análisis todavía no está listo." };
  const b = await one<{ id: string; reqs: Record<string, number> }>("select id,reqs from bids where company_id=$1 and process_id=$2", [c.company.id, a.process_id]);
  if (!b) return { error: "Primero crea la postulación con el botón «Postularme»." };
  try {
    const hay = await q<{ title: string; category: string | null; position: number }>("select title,category,position from bid_items where bid_id=$1", [b.id]), xs = nuevos(a.result.l, hay);
    let n = Math.max(0, ...hay.map((x) => x.position)) + 1;
    for (const r of xs) await q("insert into bid_items(bid_id,title,hint,category,position) values($1,$2,$3,$4,$5)", [b.id, r.titulo, `${r.detalle}${r.pagina ? ` Página ${r.pagina}.` : ""}`.slice(0, 600), r.categoria, n++]);
    const ind = Object.fromEntries(Object.entries(a.result.l.indicadores).filter(([, v]) => v != null));
    await q("update bids set reqs=reqs||$2::jsonb where id=$1", [b.id, JSON.stringify(ind)]);
    await evento(b.id, c, `Pasó ${xs.length} requisitos del pliego leído con IA`);
  } catch (e) { return fallo(e); }
  redirect(`/postulaciones/${b.id}`);
}
export async function observacionesIA(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), a = await analisisDe(c, t(f, "id"));
  if (!a?.result?.l.observaciones.length) return { error: "Este análisis no tiene observaciones para enviar." };
  if (c.company.demo && await llenoDemo("generated", c)) return { error: LLENO };
  let id: string;
  try {
    const b = await one<BidRow & { id: string }>("select * from bids where company_id=$1 and process_id=$2", [c.company.id, a.process_id]);
    const v = valores(c.company, [], b ?? { data: a.process, offer_value: null, lines: [] }), p = PLANTILLAS.find((x) => x.key === "observaciones")!;
    id = (await one<{ id: string }>("insert into generated(company_id,bid_id,template_key,title,body) values($1,$2,$3,$4,$5) returning id", [c.company.id, b?.id ?? null, p.key, p.name, rellenar(cartaObservaciones(a.result.l, p.body), v)]))!.id;
  } catch (e) { return fallo(e); }
  redirect(`/generador/${id}`);
}
export async function borrarAnalisis(f: F) {
  const c = await ctx();
  if (uuid(t(f, "id"))) await q("delete from analyses where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  redirect("/ia");
}
// ---------- Competidores ----------
export async function seguirCompetidor(_: Res, f: F): Promise<Res> {
  const c = await ctxDemo(), nit = t(f, "nit", 20), name = t(f, "name", 160), max = c.company.demo ? 10 : limite(c.company, "competidores");
  if (!max) return { error: "Vigilar competidores está en los planes Profesional y Agencia." };
  if (!nitValido(nit) || !name) return { error: "No pudimos identificar a esa empresa. Búscala de nuevo." };
  const hay = (await one<{ c: number }>("select count(*)::int c from rivals where company_id=$1 and nit<>$2", [c.company.id, nit]))!.c;
  if (hay >= max) return { error: `Ya vigilas ${max} competidores. Deja de vigilar uno${c.company.demo ? "" : " o cambia de plan"} para agregar otro.` };
  await q("insert into rivals(company_id,nit,name) values($1,$2,$3) on conflict(company_id,nit) do nothing", [c.company.id, nit, name]);
  refresh();
  return { ok: "Agregado" };
}
export async function dejarCompetidor(f: F) {
  const c = await ctxDemo();
  if (uuid(t(f, "id"))) await q("delete from rivals where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  refresh();
}
export async function borrarGenerado(f: F) {
  const c = await ctxDemo();
  await q("delete from generated where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  redirect("/generador");
}
export async function guardarPlantilla(_: Res, f: F): Promise<Res> {
  const c = await ctx(), id = t(f, "id"), name = t(f, "name", 150), body = t(f, "body", 100000);
  if (!name || !body) return { error: "La plantilla necesita nombre y contenido." };
  if (id) await q("update templates set name=$3,description=$4,body=$5 where id=$1 and company_id=$2", [id, c.company.id, name, t(f, "description"), body]);
  else await q("insert into templates(company_id,name,description,body) values($1,$2,$3,$4)", [c.company.id, name, t(f, "description"), body]);
  redirect("/generador");
}
export async function borrarPlantilla(f: F) {
  const c = await ctx();
  await q("delete from templates where id=$1 and company_id=$2", [t(f, "id"), c.company.id]);
  redirect("/generador");
}

// ---------- Ajustes ----------
export async function guardarSmtp(_: Res, f: F): Promise<Res> {
  const c = await adminCtx();
  let guardado = false;
  try {
    const prev = await getSetting<Smtp>("smtp");
    const host = t(f, "host"), port = Number(t(f, "port")) || 465, user = t(f, "user"), pass = String(f.get("pass") ?? "");
    if (!host) return { error: "Escribe el servidor de correo." };
    if (!pass && prev && prev.host !== host) return { error: "Cambiaste el servidor: escribe de nuevo la contraseña." };
    // Google muestra la clave de aplicación con espacios, pero no los acepta.
    const limpia = host.includes("gmail") ? pass.replace(/\s/g, "") : pass;
    await setSetting("smtp", { host, port, user, from: t(f, "from") || user, pass: limpia ? encrypt(limpia) : (prev?.pass ?? "") });
    guardado = true;
    await sendMail([c.user.email], "Tu correo de alertas funciona", layout("Tu correo de alertas funciona", "Desde ahora recibirás aquí las oportunidades nuevas, los cierres próximos y los documentos por vencer.", ""));
    revalidatePath("/ajustes");
    return { ok: `Guardado. Enviamos un correo de prueba a ${c.user.email}` };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (!guardado) return fallo(e);
    return { error: /auth|535|credential/i.test(m) ? "El servidor rechazó el usuario o la contraseña. En Gmail debes usar una contraseña de aplicación." : `Guardado, pero el correo de prueba no salió: ${m}` };
  }
}
export async function guardarSmmlv(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const v = parseMoney(f.get("smmlv"));
  if (!v) return { error: "Escribe el valor del salario mínimo." };
  await setSetting("smmlv", v);
  return { ok: "Salario mínimo actualizado" };
}
export async function crearUsuario(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const email = t(f, "email").toLowerCase(), pass = String(f.get("password") ?? "");
  if (!t(f, "name") || !EMAIL.test(email)) return { error: "Escribe el nombre y un correo válido." };
  if (pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  const role = t(f, "role") === "admin" ? "admin" : "miembro", emp = f.getAll("company").map(String).filter(uuid);
  if (role === "miembro" && !emp.length) return { error: "Elige al menos una empresa para esta persona." };
  const u = await one<{ id: string }>("insert into users(name,email,password_hash,role) values($1,$2,$3,$4) on conflict(email) do nothing returning id", [t(f, "name"), email, await hashPassword(pass), role]);
  if (!u) return { error: "Ya existe una cuenta con ese correo." };
  for (const e of emp) await q("insert into company_members(company_id,user_id) values($1,$2) on conflict do nothing", [e, u.id]);
  revalidatePath("/ajustes");
  return { ok: "Usuario creado" };
}
export async function activarUsuario(f: F) {
  const c = await adminCtx(), id = t(f, "id");
  if (id === c.user.id) return;
  await q("update users set active=not active where id=$1", [id]);
  await q("delete from sessions where user_id=$1", [id]);
  revalidatePath("/ajustes");
}
export async function cambiarClave(_: Res, f: F): Promise<Res> {
  const c = await ctx(), id = t(f, "id") || c.user.id, nueva = String(f.get("password") ?? "");
  if (nueva.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  if (id !== c.user.id) { if (c.user.role !== "admin") return { error: "Solo un administrador puede hacer esto." }; }
  else {
    const u = await one<{ password_hash: string }>("select password_hash from users where id=$1", [id]);
    if (!(await checkPassword(String(f.get("actual") ?? ""), u!.password_hash))) return { error: "La contraseña actual no coincide." };
  }
  await q("update users set password_hash=$2 where id=$1", [id, await hashPassword(nueva)]);
  await q("delete from sessions where user_id=$1 and token_hash<>$2", [id, (await session())!.token_hash]);
  return { ok: "Contraseña cambiada" };
}

// ---------- Ventas ----------
export async function solicitarPlan(_: Res, f: F): Promise<Res> {
  if (t(f, "sitio")) return { ok: "Recibido" }; // campo trampa para robots
  const name = t(f, "name", 120), company = t(f, "company", 160), email = t(f, "email", 160).toLowerCase(), phone = t(f, "phone", 40);
  const plan = PLANES.find((p) => p.key === t(f, "plan"));
  if (!plan) return { error: "Elige un plan." };
  if (!name || !company) return { error: "Escribe tu nombre y el de tu empresa." };
  if (!EMAIL.test(email)) return { error: "Revisa el correo: no parece válido." };
  if (phone.replace(/\D/g, "").length < 7) return { error: "Revisa el celular: le faltan números." };
  if (!f.get("datos")) return { error: "Necesitamos tu autorización para usar estos datos y contactarte." };
  let id: string;
  try {
    const key = `lead|${((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim()}`;
    if ((await one<{ c: number }>("select count(*)::int c from login_attempts where key=$1 and at>now()-interval '1 hour'", [key]))!.c >= 5) return { error: "Ya recibimos varias solicitudes desde tu conexión. Intenta más tarde." };
    await q("insert into login_attempts(key) values($1)", [key]);
    const l = await one<{ id: string }>("insert into leads(name,company,email,phone,plan,message) values($1,$2,$3,$4,$5,$6) returning id", [name, company, email, phone, plan.key, t(f, "message", 1500)]);
    id = await crearPago(plan.key, { name, company, email, phone, lead: l!.id });
  } catch (e) {
    console.error("[ventas]", e);
    return { error: "No pudimos guardar tu solicitud. Intenta de nuevo en unos minutos." };
  }
  await avisar("ventas", `Nuevo interesado: ${company}`, "Alguien quiere contratar BIOadjudica", `${name}, de ${company}. Plan: ${plan.nombre}. Correo: ${email}. Celular: ${phone}. ${t(f, "message", 1500)}`, { href: `${appUrl()}/clientes`, label: "Ver interesados" });
  redirect(`/pagar/${id}`);
}
// ---------- Pagos ----------
export async function iniciarEpayco(id: string): Promise<{ sessionId?: string; test?: boolean; error?: string }> {
  try {
    const p = await pago(String(id));
    if (!p || p.state === "aprobado") return { error: "Este pago ya no está disponible. Actualiza la página." };
    const key = `epayco|${p.id}`;
    if ((await one<{ c: number }>("select count(*)::int c from login_attempts where key=$1 and at>now()-interval '1 hour'", [key]))!.c >= 20) return { error: "Demasiados intentos. Espera una hora o paga con llave." };
    await q("insert into login_attempts(key) values($1)", [key]);
    return await sesionEpayco(p);
  } catch (e) {
    console.error("[pagos] sesión", e instanceof Error ? e.message : e);
    return { error: "ePayco no respondió. Intenta de nuevo en un momento o paga con llave." };
  }
}
export async function reportarLlave(_: Res, f: F): Promise<Res> {
  const payer = t(f, "payer", 120), note = t(f, "note", 80), p0 = await pago(t(f, "id"));
  if (!p0) return { error: "No encontramos este pago." };
  if (!payer || !note) return { error: "Escribe quién hizo el pago y el número del comprobante." };
  const p = await one("update payments set state='reportado',method='llave',payer=$2,note=$3 where id=$1 and state in ('abierto','rechazado','pendiente') returning id", [p0.id, payer, note]);
  revalidatePath(`/pagar/${p0.id}`);
  if (p) await avisar("ventas", `Verifica un pago por llave: ${p0.company}`, "Un cliente reportó un pago por llave", `${p0.company} dice que envió $ ${p0.amount.toLocaleString("es-CO")} a ${datosLlave(await getSetting<Ventas>("ventas")).llave}. Salió a nombre de ${payer}, comprobante ${note}, referencia ${p0.code}. Confírmalo solo cuando veas el dinero en tu cuenta.`, { href: `${appUrl()}/clientes`, label: "Revisar el pago" });
  return { ok: "Pago reportado" };
}
export async function crearClave(_: Res, f: F): Promise<Res> {
  const pass = String(f.get("password") ?? ""), p = await pago(t(f, "id"));
  if (pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  // El enlace sirve una sola vez: al usarlo se borra el usuario pendiente.
  const u = p && p.state === "aprobado" ? await one<{ uid: string }>("with x as (select id,pending_user from payments where id=$1 and pending_user is not null for update) update payments p set pending_user=null from x where p.id=x.id returning x.pending_user uid", [p.id]) : undefined;
  if (!u) return { error: "Este enlace ya se usó. Ingresa con tu correo y tu contraseña." };
  await q("update users set password_hash=$2 where id=$1", [u.uid, await hashPassword(pass)]);
  await startSession(u.uid);
  redirect("/empresa");
}
export async function renovarPlan(f: F) {
  const c = await maybeCtx();
  if (!c) redirect("/ingresar");
  if (c.company.demo) redirect("/activar");
  const plan = PLANES.find((p) => p.key === t(f, "plan"));
  if (!plan || !planDe(c.company)) redirect("/inicio");
  redirect(`/pagar/${await pagoRenovacion(c.company.id, plan.key, { name: c.user.name, company: c.company.name, email: c.user.email, phone: "" })}`);
}
export async function confirmarLlave(f: F) {
  await adminCtx();
  if (uuid(t(f, "id"))) await aprobar(t(f, "id"), "llave", null);
  revalidatePath("/clientes");
}
export async function rechazarLlave(f: F) {
  await adminCtx();
  const p = await one<{ id: string; email: string; code: string }>("update payments set state='rechazado' where id=$1 and state='reportado' returning id,email,code", [t(f, "id")]);
  if (p) await avisar(p.email, "No encontramos tu pago de BIOadjudica", "Revisa los datos de tu pago", `No vemos el dinero del pago ${p.code}. Revisa en tu app que haya salido y repórtalo de nuevo, o usa otra forma de pago.`, { href: `${appUrl()}/pagar/${p.id}`, label: "Volver al pago" });
  revalidatePath("/clientes");
}
export async function guardarEpayco(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const antes = await getSetting<any>("epayco"), custId = t(f, "custId", 40), pub = t(f, "pub", 200), pkey = t(f, "pkey", 200), priv = t(f, "priv", 200), test = f.get("test") === "on";
  if (!custId || !pub || (!antes && (!pkey || !priv))) return { error: "Completa los cuatro datos de ePayco." };
  try {
    await tokenEpayco(pub, priv || decrypt(antes.priv));
    await setSetting("epayco", { custId, pub, pkey: pkey ? encrypt(pkey) : antes.pkey, priv: priv ? encrypt(priv) : antes.priv, test });
  } catch (e) { return fallo(e); }
  revalidatePath("/", "layout");
  return { ok: test ? "Llaves aceptadas. Estás en modo de pruebas: apágalo antes de cobrar." : "Llaves aceptadas. Ya puedes recibir pagos por ePayco." };
}
export async function guardarVentas(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const v: Ventas = { empresa: t(f, "empresa"), nit: t(f, "nit", 40), email: t(f, "email"), whatsapp: t(f, "whatsapp", 30).replace(/\D/g, ""), llave: t(f, "llave", 90), titular: t(f, "titular", 120) };
  if (v.email && !EMAIL.test(v.email)) return { error: "Revisa el correo de ventas." };
  if (!v.llave || !v.titular) return { error: "Escribe la llave y el nombre del titular." };
  if (v.whatsapp && v.whatsapp.length === 10) v.whatsapp = `57${v.whatsapp}`;
  await setSetting("ventas", v);
  revalidatePath("/", "layout");
  return { ok: "Datos de venta guardados" };
}
export async function atenderLead(f: F) {
  await adminCtx();
  await q("update leads set state=case when state='nuevo' then 'atendido' else 'nuevo' end where id=$1", [t(f, "id")]);
  revalidatePath("/clientes");
}
export async function eliminarLead(f: F) {
  await adminCtx();
  if (uuid(t(f, "id"))) await q("delete from leads where id=$1", [t(f, "id")]);
  revalidatePath("/clientes");
}
export async function enviarManual(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const email = t(f, "email", 200).toLowerCase();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) return { error: "Escribe un correo válido." };
  try {
    await sendMail([email], "Manual de usuario de BIOadjudica", layout("Aprende a usar BIOadjudica paso a paso", "El manual explica con pantallas cada parte de la plataforma: buscar procesos, crear alertas, generar documentos y preparar la oferta.",
      `<p style="margin:0 0 20px;color:#545b75;line-height:1.5">También puedes practicar en el <a href="${appUrl()}/demo" style="color:#2436d1">demo gratis</a>, sin registrarte.</p>`, { href: `${appUrl()}/manual`, label: "Abrir el manual" }));
  } catch (e) { console.error("[manual]", e); return { error: "No pudimos enviar el correo. Revisa el correo de alertas en Ajustes o envíalo por WhatsApp." }; }
  return { ok: `Manual enviado a ${email}` };
}
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export async function crearCliente(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const company = t(f, "company"), name = t(f, "name"), email = t(f, "email").toLowerCase(), pass = String(f.get("password") ?? ""), plan = PLANES.find((p) => p.key === t(f, "plan")), hasta = t(f, "paid_until", 10);
  if (!company || !name || !EMAIL.test(email)) return { error: "Completa empresa, nombre y un correo válido." };
  if (!plan || !FECHA.test(hasta)) return { error: "Elige el plan y hasta cuándo está pago." };
  // Un cliente con plan Agencia ya tiene cuenta: solo se le agrega la empresa.
  const ya = await one<{ id: string; role: string; n: number }>("select u.id,u.role,(select count(*)::int from company_members m where m.user_id=u.id) n from users u where email=$1", [email]);
  if (ya?.role === "admin") return { error: "Ese correo es de un administrador de la plataforma." };
  if (ya && ya.n >= plan.empresas) return { error: `Esa cuenta ya tiene ${ya.n} ${ya.n === 1 ? "empresa" : "empresas"}, el máximo del plan ${plan.nombre}.` };
  if (!ya && pass.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  const u = ya ?? (await one<{ id: string }>("insert into users(name,email,password_hash,role) values($1,$2,$3,'miembro') returning id", [name, email, await hashPassword(pass)]))!;
  const e = (await one<{ id: string }>("insert into companies(name,nit,data,plan,paid_until) values($1,$2,$3::jsonb,$4,$5) returning id", [company, t(f, "nit", 30), JSON.stringify({ rep_cargo: "Representante legal", correos_alertas: email }), plan.key, hasta]))!;
  await q("insert into company_members(company_id,user_id) values($1,$2)", [e.id, u.id]);
  if (uuid(t(f, "lead"))) await q("update leads set state='atendido' where id=$1", [t(f, "lead")]);
  revalidatePath("/clientes");
  if (ya) return { ok: `Empresa agregada a la cuenta de ${email}.` };
  return { ok: `Cliente activo. Envíale a ${email} la dirección del sitio y su contraseña temporal.` };
}
export async function cambiarPlan(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const plan = PLANES.find((p) => p.key === t(f, "plan"))?.key ?? null, hasta = t(f, "paid_until", 10);
  if (plan && !FECHA.test(hasta)) return { error: "Elige hasta cuándo está pago." };
  await q("update companies set plan=$2,paid_until=$3 where id=$1", [t(f, "id"), plan, plan ? hasta : null]);
  revalidatePath("/clientes");
  return { ok: "Plan actualizado" };
}

// ---------- Páginas oficiales ----------
export async function agregarFuente(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const name = t(f, "name", 120), url = t(f, "url", 600), depto = t(f, "depto", 60);
  if (!name) return { error: "Escribe el nombre de la entidad." };
  try {
    const u = await urlSegura(direccion(url));
    if (u.pathname === "/" && !u.search) return { error: "Pega la dirección de la página donde publican sus invitaciones o convocatorias, no la página principal." };
    if (await one("select 1 from sources where url=$1", [url])) return { error: "Esa página ya está en la lista." };
    const x = (await one<Fuente>("insert into sources(name,url,depto) values($1,$2,$3) returning *", [name, url, DEPARTAMENTOS.includes(depto) ? depto : ""]))!;
    try {
      const r = await leerFuente(x);
      revalidatePath("/buscar");
      return { ok: `Listo: reconocimos ${r.leidos} avisos, ${r.abiertos} abiertos. Desde ahora la revisamos por ti.` };
    } catch (e) {
      await q("delete from sources where id=$1", [x.id]);
      return { error: `${e instanceof Error ? e.message : "No se pudo leer."} No la agregamos.` };
    }
  } catch (e) { return fallo(e); }
}
export async function releerFuente(_: Res, f: F): Promise<Res> {
  await adminCtx();
  const x = uuid(t(f, "id")) ? await one<Fuente>("select * from sources where id=$1", [t(f, "id")]) : undefined;
  if (!x) return { error: "Esta página ya no está en la lista." };
  try { const r = await leerFuente(x); revalidatePath("/buscar"); return { ok: `${r.leidos} avisos leídos, ${r.abiertos} abiertos` }; } catch (e) { revalidatePath("/buscar"); return fallo(e); }
}
export async function quitarFuente(f: F) {
  await adminCtx();
  if (uuid(t(f, "id"))) await q("delete from sources where id=$1", [t(f, "id")]);
  revalidatePath("/buscar");
}
