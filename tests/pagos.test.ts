import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { smtpMock } from "./mock";

let smtp: Awaited<ReturnType<typeof smtpMock>>, db: typeof import("@/lib/db"), pg: typeof import("@/lib/pagos");
const tx: Record<string, any> = {}, C = { custId: "77", pkey: "pk" };
let sesion: any, caido = false;
const srv = createServer(async (q, r) => {
  let b = ""; for await (const x of q) b += x;
  const j = (o: unknown, s = 200) => { r.writeHead(s, { "content-type": "application/json" }); r.end(JSON.stringify(o)); };
  if (caido) return j({}, 500);
  if (q.url === "/login") return j(q.headers.authorization === `Basic ${Buffer.from("pub:priv").toString("base64")}` ? { token: "T" } : { error: "no" }, 200);
  if (q.headers.authorization !== "Bearer T") return j({}, 401);
  if (q.url === "/payment/session/create") { sesion = JSON.parse(b); return j({ success: true, data: { sessionId: "S1" } }); }
  const d = tx[q.url!.split("/").pop()!]; return j(d ? { success: true, data: d } : { success: false });
});
const nuevo = async (email: string, plan = "esencial") => (await pg.pago(await pg.crearPago(plan, { name: "Ana", company: "Aseo", email, phone: "3005551212" })))!;
const aviso = (ref: string, monto: number, estado = "Aceptada") => { const a: Record<string, string> = { x_ref_payco: ref, x_transaction_id: "t" + ref, x_amount: String(monto), x_currency_code: "COP", x_response: estado }; a.x_signature = pg.firma(C, a); return a; };
const poner = (ref: string, code: string, amount: number, status: string, x = {}) => { tx[ref] = { refPayco: Number(ref), invoice: code, amount, currency: "COP", status, testMode: false, ...x }; };

beforeAll(async () => {
  smtp = await smtpMock(); await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  const u = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  Object.assign(process.env, { DATA_DIR: "memory://", EPAYCO_APIFY: u, EPAYCO_FLOW: `${u}/tx/`, SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), SMTP_FROM: "a@b.co", APP_URL: "https://x.co" });
  delete process.env.DATABASE_URL;
  db = await import("@/lib/db"); pg = await import("@/lib/pagos");
  const { encrypt } = await import("@/lib/crypto");
  await db.q("insert into users(name,email,password_hash,role) values('Jefe','jefe@b.co','x','admin')");
  await db.setSetting("epayco", { custId: "77", pub: "pub", pkey: encrypt("pk"), priv: encrypt("priv"), test: false });
});
afterAll(() => { srv.close(); smtp.cerrar(); });

it("calcula el vencimiento", () => {
  expect(pg.sumarMes("2027-01-31")).toBe("2027-02-28"); expect(pg.sumarMes("2026-12-23")).toBe("2027-01-23");
  expect(pg.nuevoVencimiento({ plan: "esencial", paid_until: "2026-12-28" }, "esencial", "2026-12-23")).toBe("2027-01-28");
  expect(pg.nuevoVencimiento({ plan: "esencial", paid_until: "2026-12-01" }, "esencial", "2026-12-23")).toBe("2027-01-23");
  // 100 días de Esencial equivalen a 28 de Agencia: adelantar pagos baratos no regala un plan caro.
  expect(pg.nuevoVencimiento({ plan: "esencial", paid_until: "2027-04-02" }, "agencia", "2026-12-23")).toBe("2027-02-20");
});
it("abre la sesión con el monto y la referencia del pago", async () => {
  const p = await nuevo("s@x.co");
  expect(await pg.sesionEpayco(p)).toEqual({ sessionId: "S1", test: false });
  expect(sesion).toMatchObject({ amount: 39900, invoice: p.code, currency: "COP", confirmation: "https://x.co/api/pagos/epayco" });
});
it("un pago aceptado activa la cuenta una sola vez", async () => {
  const p = await nuevo("ana@x.co"); poner("1001", p.code, 39900, "Aceptada");
  await Promise.all([pg.procesarAviso(aviso("1001", 39900)), pg.procesarAviso(aviso("1001", 39900))]);
  await pg.procesarAviso(aviso("1001", 39900));
  const f = (await pg.pago(p.id))!; expect(f).toMatchObject({ state: "aprobado", ref: "1001", until: pg.sumarMes(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format()) });
  expect(f.pending_user).toBeTruthy(); expect(await db.q("select 1 from companies where name='Aseo'")).toHaveLength(1);
  expect(smtp.correos.filter((c) => c.includes("ana@x.co") && c.includes("/pagar/")).length).toBeGreaterThan(0);
});
it("no se deja engañar", async () => {
  const p = await nuevo("malo@x.co"), est = async () => (await pg.pago(p.id))!.state;
  poner("2001", p.code, 39900, "Rechazada");
  expect((await pg.procesarAviso({ ...aviso("2001", 39900), x_signature: "0".repeat(64) })).status).toBe(400); expect(await est()).toBe("abierto");
  // Firma válida de un pago rechazado, reenviada diciendo "Aceptada".
  await pg.procesarAviso(aviso("2001", 39900, "Aceptada")); expect(await est()).toBe("rechazado");
  poner("2002", p.code, 1000, "Aceptada"); expect((await pg.procesarAviso(aviso("2002", 1000))).status).toBe(400);
  poner("2003", p.code, 39900, "Aceptada", { testMode: true }); expect((await pg.procesarAviso(aviso("2003", 39900))).status).toBe(400);
  // Referencia real de otro cliente con la factura cambiada en el aviso: manda lo que dice ePayco.
  await pg.procesarAviso({ ...aviso("1001", 39900), x_id_invoice: p.code }); expect(await est()).toBe("rechazado");
});
it("si ePayco no responde, el aviso falla para que lo reenvíe", async () => {
  const p = await nuevo("r@x.co"); poner("3001", p.code, 39900, "Aceptada"); caido = true;
  await expect(pg.procesarAviso(aviso("3001", 39900))).rejects.toThrow(); caido = false;
  expect((await pg.procesarAviso(aviso("3001", 39900))).status).toBe(200); expect((await pg.pago(p.id))!.state).toBe("aprobado");
});
it("quien ya es cliente renueva, y un administrador no se toca", async () => {
  const p = await nuevo("ana@x.co", "profesional"); await pg.aprobar(p.id, "llave", null);
  const c = await db.q<any>("select plan from companies c join company_members m on m.company_id=c.id join users u on u.id=m.user_id where u.email='ana@x.co'");
  expect(c).toEqual([{ plan: "profesional" }]); expect((await pg.pago(p.id))!.pending_user).toBeNull();
  const a = await nuevo("jefe@b.co"); await pg.aprobar(a.id, "llave", null); expect((await pg.pago(a.id))!.until).toBeNull();
});
it("recuerda la renovación una vez y con el mismo cobro", async () => {
  await db.q("update companies set paid_until=$1 where name='Aseo' and plan='profesional'", [new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10)]);
  expect(await pg.recordarPagos()).toBe(1); expect(await pg.recordarPagos()).toBe(0);
});
