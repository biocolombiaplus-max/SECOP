import { randomBytes } from "node:crypto";
import { decrypt, hashPassword, newToken, safeEqual, sha256 } from "./crypto";
import { getSetting, one, q } from "./db";
import { date, daysUntil, money, today } from "./format";
import { appUrl, layout, sendMail } from "./mail";
import { PLANES, planDe, type Ventas } from "./planes";

export type Estado = "abierto" | "pendiente" | "reportado" | "rechazado" | "aprobado";
export interface Pago {
  id: string; code: string; lead_id: string | null; company_id: string | null; plan: string; amount: number; name: string; company: string; email: string; phone: string;
  method: string; state: Estado; ref: string | null; payer: string; note: string; pending_user: string | null; until: string | null; created_at: Date; paid_at: Date | null;
}
interface Guardado { custId: string; pkey: string; pub: string; priv: string; test: boolean }

const APIFY = () => process.env.EPAYCO_APIFY || "https://apify.epayco.co";
const FLOW = () => process.env.EPAYCO_FLOW || "https://apiflow.epayco.co/payment/api/v1/transactions/";
const SECURE = () => process.env.EPAYCO_SECURE || "https://secure.epayco.co/validation/v1/reference/";

export const LLAVE = { llave: "@OTO262", titular: "Juan Cáceres" };
export const datosLlave = (v?: Ventas) => ({ llave: v?.llave || LLAVE.llave, titular: v?.titular || LLAVE.titular });
export async function epayco(): Promise<Guardado | null> {
  const s = await getSetting<Guardado>("epayco");
  return s ? { ...s, pkey: decrypt(s.pkey), priv: decrypt(s.priv) } : null;
}

// ---------- Crear ----------
// Sin letras ni números que se confundan al dictarlos.
const codigo = () => `ADJ-${[...randomBytes(6)].map((b) => "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[b % 31]).join("")}`;
type Quien = Pick<Pago, "name" | "company" | "email" | "phone"> & { lead?: string; companyId?: string };
export async function crearPago(plan: string, w: Quien): Promise<string> {
  const p = PLANES.find((x) => x.key === plan)!;
  return (await one<{ id: string }>("insert into payments(code,lead_id,company_id,plan,amount,name,company,email,phone) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id",
    [codigo(), w.lead ?? null, w.companyId ?? null, p.key, p.precio, w.name, w.company, w.email, w.phone]))!.id;
}
/** Renovación: reutiliza el cobro que ya esté abierto para no llenar la lista de duplicados. */
export async function pagoRenovacion(companyId: string, plan: string, w: Quien): Promise<string> {
  const p = PLANES.find((x) => x.key === plan)!;
  const ya = await one<{ id: string }>("select id from payments where company_id=$1 and plan=$2 and amount=$3 and state in ('abierto','rechazado','pendiente','reportado') order by created_at desc limit 1", [companyId, plan, p.precio]);
  return ya?.id ?? crearPago(plan, { ...w, companyId });
}
export const pago = (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? one<Pago>("select * from payments where id=$1", [id]) : Promise.resolve(undefined));

// ---------- Avisos ----------
async function ventasA() {
  const v = await getSetting<Ventas>("ventas");
  return v?.email ? [v.email] : (await q<{ email: string }>("select email from users where active and role='admin'")).map((u) => u.email);
}
/** Un correo que no sale nunca debe tumbar un pago ya recibido. */
export async function avisar(para: "ventas" | string, asunto: string, titulo: string, texto: string, cta?: { href: string; label: string }) {
  try { await sendMail(para === "ventas" ? await ventasA() : [para], asunto, layout(titulo, texto, "", cta)); return true; }
  catch (e) { console.error("[pagos] correo", e instanceof Error ? e.message : e); return false; }
}

// ---------- Activar ----------
export function sumarMes(f: string) {
  const [y, m, d] = f.split("-").map(Number), ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, ultimo))).toISOString().slice(0, 10);
}
/** Un mes desde hoy o desde el vencimiento. Al cambiar de plan, los días que quedaban se convierten según el precio. */
export function nuevoVencimiento(c: { plan?: string | null; paid_until?: string | null }, plan: string, hoy = today()) {
  const quedan = c.paid_until && c.paid_until > hoy ? Math.round((Date.parse(c.paid_until) - Date.parse(hoy)) / 864e5) : 0;
  if (!quedan) return sumarMes(hoy);
  const viejo = planDe(c)?.precio, nuevo = PLANES.find((p) => p.key === plan)!.precio;
  const dias = viejo && c.plan !== plan ? Math.floor((quedan * viejo) / nuevo) : quedan;
  return sumarMes(new Date(Date.parse(hoy) + dias * 864e5).toISOString().slice(0, 10));
}
async function renovar(companyId: string, plan: string) {
  const c = (await one<{ plan: string | null; paid_until: string | null }>("select plan,paid_until from companies where id=$1", [companyId]))!, hasta = nuevoVencimiento(c, plan);
  await q("update companies set plan=$2,paid_until=$3 where id=$1", [companyId, plan, hasta]);
  // Un solo pago del plan Agencia cubre todas las empresas de esa cuenta.
  if (plan === "agencia") await q(`update companies set paid_until=$2 where plan='agencia' and id in (select m.company_id from company_members m join company_members y on y.user_id=m.user_id join users u on u.id=m.user_id where y.company_id=$1 and u.role<>'admin')`, [companyId, hasta]);
  return hasta;
}
/** Devuelve la fecha de vencimiento, o null si una persona debe activarlo a mano. */
async function activar(p: Pago): Promise<string | null> {
  if (p.company_id) return renovar(p.company_id, p.plan);
  const u = await one<{ id: string; role: string }>("select id,role from users where email=$1", [p.email]);
  if (u?.role === "admin") return null;
  let uid = u?.id;
  if (uid) {
    const cs = await q<{ id: string; plan: string | null }>("select c.id,c.plan from companies c join company_members m on m.company_id=c.id where m.user_id=$1", [uid]);
    if (cs.some((c) => !c.plan)) return null;
    if (cs.length === 1 || (cs.length > 1 && p.plan === "agencia" && cs.every((c) => c.plan === "agencia"))) { await q("update payments set company_id=$2 where id=$1", [p.id, cs[0].id]); return renovar(cs[0].id, p.plan); }
    if (cs.length) return null;
  } else {
    // Clave al azar que nadie conoce: la persona crea la suya desde la página del pago.
    uid = (await one<{ id: string }>("insert into users(name,email,password_hash,role) values($1,$2,$3,'miembro') returning id", [p.name, p.email, await hashPassword(newToken())]))!.id;
    await q("update payments set pending_user=$2 where id=$1", [p.id, uid]);
  }
  const hasta = sumarMes(today());
  const c = (await one<{ id: string }>("insert into companies(name,data,plan,paid_until) values($1,$2::jsonb,$3,$4) returning id", [p.company, JSON.stringify({ rep_cargo: "Representante legal", correos_alertas: p.email }), p.plan, hasta]))!;
  await q("insert into company_members(company_id,user_id) values($1,$2)", [c.id, uid]);
  await q("update payments set company_id=$2 where id=$1", [p.id, c.id]);
  return hasta;
}
/** Aprueba una sola vez aunque lleguen varios avisos a la vez. */
export async function aprobar(id: string, metodo: string, ref: string | null): Promise<boolean> {
  const antes = await pago(id);
  const p = await one<Pago>("update payments set state='aprobado',method=$2,ref=coalesce($3,ref),paid_at=now() where id=$1 and state<>'aprobado' returning *", [id, metodo, ref]);
  if (!p) return false;
  let hasta: string | null;
  try { hasta = await activar(p); }
  catch (e) { await q("update payments set state=$2 where id=$1", [id, antes!.state]); throw e; }
  await q("update payments set until=$2 where id=$1", [id, hasta]);
  if (p.lead_id) await q("update leads set state='atendido' where id=$1", [p.lead_id]);
  const f = (await pago(id))!, plan = PLANES.find((x) => x.key === p.plan)!.nombre;
  await Promise.all([
    hasta && avisar(p.email, f.pending_user ? "Tu cuenta de BIOadjudica está lista" : "Recibimos tu pago de BIOadjudica", f.pending_user ? "Crea tu contraseña y entra" : "Tu plan está al día",
      `Recibimos ${money(p.amount)} por el plan ${plan}, referencia ${p.code}. Está activo hasta el ${date(hasta)}.`, f.pending_user ? { href: `${appUrl()}/pagar/${id}`, label: "Crear mi contraseña" } : { href: `${appUrl()}/ingresar`, label: "Entrar a BIOadjudica" }),
    avisar("ventas", `Pago recibido: ${p.company}, ${money(p.amount)}`, hasta ? "Pago recibido y plan activo" : "Pago recibido: falta activar el plan",
      `${p.company} (${p.email}) pagó el plan ${plan} por ${metodo === "epayco" ? "ePayco" : "llave"}. Referencia ${p.code}.${hasta ? ` Activo hasta el ${date(hasta)}.` : " Ese correo ya tiene una cuenta especial: actívalo a mano en Clientes."}`, { href: `${appUrl()}/clientes`, label: "Ver clientes" }),
  ]);
  return true;
}

// ---------- ePayco ----------
async function json(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(15000) });
  return { ok: r.ok, status: r.status, body: (await r.json().catch(() => null)) as any };
}
export async function tokenEpayco(pub: string, priv: string): Promise<string> {
  const r = await json(`${APIFY()}/login`, { method: "POST", headers: { "content-type": "application/json", authorization: `Basic ${Buffer.from(`${pub}:${priv}`).toString("base64")}` } });
  if (!r.body?.token) throw new Error(r.status >= 500 ? "ePayco no está respondiendo." : "ePayco no aceptó la PUBLIC_KEY o la PRIVATE_KEY.");
  return r.body.token;
}
export async function sesionEpayco(p: Pago) {
  const c = await epayco();
  if (!c) throw new Error("ePayco no está configurado.");
  const token = await tokenEpayco(c.pub, c.priv), plan = PLANES.find((x) => x.key === p.plan)!.nombre;
  const r = await json(`${APIFY()}/payment/session/create`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({
    checkout_version: "2", name: "BIOadjudica", description: `Plan ${plan}, un mes`, invoice: p.code, currency: "COP", amount: p.amount, country: "CO", lang: "ES", method: "GET", test: c.test,
    response: `${appUrl()}/api/pagos/retorno/${p.id}`, confirmation: `${appUrl()}/api/pagos/epayco`, uniqueTransactionPerBill: false,
    billing: { email: p.email, name: p.name, callingCode: "+57", mobilePhone: p.phone.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "") }, extras: { extra1: p.id },
  }) });
  if (!r.body?.success || !r.body?.data?.sessionId) throw new Error(`ePayco no creó la sesión: ${r.body?.textResponse ?? r.status}`);
  return { sessionId: r.body.data.sessionId as string, test: c.test };
}
export type Aviso = Record<string, string>;
export const firma = (c: Pick<Guardado, "custId" | "pkey">, a: Aviso) => sha256([c.custId, c.pkey, a.x_ref_payco, a.x_transaction_id, a.x_amount, a.x_currency_code].join("^"));
/**
 * La firma de ePayco cubre referencia, monto y moneda, pero no el estado ni la factura. Por eso, además de validarla,
 * el estado y la factura se consultan a ePayco con nuestras llaves: lo que diga el aviso no basta para activar un plan.
 */
export async function procesarAviso(a: Aviso): Promise<{ status: number; id?: string }> {
  const c = await epayco();
  if (!c) return { status: 503 };
  if (!a.x_ref_payco || !a.x_signature || !safeEqual(firma(c, a), a.x_signature)) return { status: 400 };
  const token = await tokenEpayco(c.pub, c.priv);
  const r = await json(FLOW() + encodeURIComponent(a.x_ref_payco), { headers: { authorization: `Bearer ${token}`, accept: "application/json" } });
  const d = r.body?.success ? r.body.data : null;
  if (!d || String(d.refPayco) !== a.x_ref_payco) throw new Error(`ePayco no devolvió la transacción ${a.x_ref_payco}`);
  const p = await one<Pago>("select * from payments where code=$1", [String(d.invoice ?? "")]);
  if (!p) return { status: 200 }; // Otra venta de la misma cuenta de ePayco.
  const prueba = /^(1|true|yes)$/i.test(String(d.testMode ?? a.x_test_request ?? ""));
  if (Number(d.amount) !== p.amount || Number(a.x_amount) !== p.amount || String(d.currency).toUpperCase() !== "COP" || (prueba && !c.test)) {
    console.error("[pagos] aviso que no coincide", p.code, a.x_ref_payco);
    return { status: 400 };
  }
  if (d.status === "Aceptada") {
    if (!(await aprobar(p.id, "epayco", a.x_ref_payco))) {
      const x = await pago(p.id);
      if (x!.ref !== a.x_ref_payco && (await q("insert into sent_reminders(key) values($1) on conflict do nothing returning key", [`doble:${a.x_ref_payco}`])).length)
        await avisar("ventas", `Pago repetido: ${p.company}`, "Este cliente pagó dos veces", `${p.company} hizo otro pago de ${money(p.amount)} con la referencia ${p.code} (ePayco ${a.x_ref_payco}). Revisa si debes devolverlo.`);
    }
  } else if (d.status === "Pendiente") await q("update payments set state='pendiente',method='epayco',ref=$2 where id=$1 and state in ('abierto','rechazado')", [p.id, a.x_ref_payco]);
  // Un rechazo viejo no debe tapar otro intento que sigue en curso.
  else if (["Rechazada", "Fallida"].includes(d.status)) await q("update payments set state='rechazado',method='epayco',ref=$2 where id=$1 and (state='abierto' or (state='pendiente' and ref=$2))", [p.id, a.x_ref_payco]);
  return { status: 200, id: p.id };
}
/** Al volver del pago, ePayco solo da un identificador: con él se obtienen los datos firmados. */
export async function procesarRetorno(ref: string) {
  const r = await json(SECURE() + encodeURIComponent(ref)), d = r.body?.data;
  if (d?.x_ref_payco) await procesarAviso(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v ?? "")])));
}

// ---------- Recordatorio mensual ----------
export async function recordarPagos(): Promise<number> {
  let n = 0;
  const cs = await q<{ id: string; name: string; plan: string; paid_until: string; uid: string; uname: string; email: string }>(
    `select distinct on (u.id,c.plan,c.paid_until) c.id,c.name,c.plan,c.paid_until,u.id uid,u.name uname,u.email from companies c join company_members m on m.company_id=c.id join users u on u.id=m.user_id
     where c.plan is not null and not c.demo and c.paid_until is not null and u.active and u.role<>'admin' order by u.id,c.plan,c.paid_until,c.created_at`);
  for (const c of cs) {
    const d = daysUntil(c.paid_until)!, p = planDe(c);
    if (!p || d > 5 || d < -5) continue;
    const key = `plan:${c.uid}:${c.paid_until}:${d > 1 ? 5 : d >= 0 ? 1 : -1}`;
    if (!(await q("insert into sent_reminders(key) values($1) on conflict do nothing returning key", [key])).length) continue;
    const id = await pagoRenovacion(c.id, p.key, { name: c.uname, company: c.name, email: c.email, phone: "" });
    const ok = await avisar(c.email, d < 0 ? "Tu plan de BIOadjudica venció" : `Tu plan de BIOadjudica vence el ${date(c.paid_until)}`, d < 0 ? "Renueva para no perder el acceso" : "Es momento de renovar",
      `El plan ${p.nombre} de ${c.name} ${d < 0 ? "estuvo" : "está"} pago hasta el ${date(c.paid_until)}. Renovarlo cuesta ${money(p.precio)} por un mes más.`, { href: `${appUrl()}/pagar/${id}`, label: `Pagar ${money(p.precio)}` });
    if (ok) n++; else await q("delete from sent_reminders where key=$1", [key]);
  }
  return n;
}
