import { afterAll, beforeAll, expect, it } from "vitest";
import { iso, smtpMock, sodaMock } from "./mock";

let soda: Awaited<ReturnType<typeof sodaMock>>, smtp: Awaited<ReturnType<typeof smtpMock>>, db: typeof import("@/lib/db"), k: typeof import("@/lib/competencia"), al: typeof import("@/lib/alerts");
let filas: any[] = [], ids: string[] = [];
const c = (i: number, x = {}) => ({ id_contrato: `CO1.PCCNTR.${i}`, nombre_entidad: "HOSPITAL X*", documento_proveedor: "900111222", proveedor_adjudicado: "RIVAL SAS", objeto_del_contrato: "SUMINISTRO DE REACTIVOS; INSUMOS", valor_del_contrato: "85000000", fecha_de_firma: iso(0), fecha_de_fin_del_contrato: iso(20), el_contrato_puede_ser_prorrogado: "Si", ...x });
beforeAll(async () => {
  smtp = await smtpMock(); soda = await sodaMock({ "jbjy-vk9h": (p) => (p.get("$select")!.startsWith("count") ? [{ c: "1", v: "85000000" }] : filas) });
  Object.assign(process.env, { DATA_DIR: "memory://", SODA_BASE: soda.url, SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), SMTP_FROM: "a@b.co", APP_URL: "https://x.co" }); delete process.env.DATABASE_URL;
  db = await import("@/lib/db"); k = await import("@/lib/competencia"); al = await import("@/lib/alerts");
  await db.q("insert into sources(name,url,active) values('x','https://x.co',false)");
  ids = (await db.q<{ id: string }>("insert into companies(name,plan,paid_until,data) values('Pro','profesional','2099-01-01','{\"correos_alertas\":\"pro@x.co\"}'),('Base','esencial','2099-01-01','{\"correos_alertas\":\"base@x.co\"}'),('Vieja','agencia','2020-01-01','{\"correos_alertas\":\"vieja@x.co\"}') returning id")).map((x) => x.id);
  for (const id of ids) await db.q("insert into rivals(company_id,nit,name) values($1,'900111222','RIVAL SAS')", [id]);
});
afterAll(() => { soda.cerrar(); smtp.cerrar(); });

it("arma la consulta de contratos por vencer y limpia las filas", async () => {
  filas = [c(1)];
  const r = await k.porVencer({ q: "reactivos, o'brien", depto: "Antioquia", meses: 3, min: 5 }, 2, new Date("2026-12-24T15:00:00Z"));
  expect(r).toMatchObject({ total: 1, valor: 85e6, contratos: [{ entidad: "HOSPITAL X", objeto: "SUMINISTRO DE REACTIVOS, INSUMOS", prorrogable: true, nit: "900111222" }] });
  const w = soda.pedidos.at(-1)!;
  expect(w).toContain("between '2026-12-24T00:00:00' and '2027-03-24T00:00:00'"); expect(w).toContain("%REACTIVOS%"); expect(w).toContain("O''BRIEN"); expect(w).toContain("departamento='Antioquia'"); expect(w).toContain("valor_del_contrato > 5");
});
it("busca por NIT aunque traiga puntos y dígito de verificación", async () => {
  filas = []; await k.proveedores({ nombre: "900.111.222-3" }); expect(soda.pedidos.at(-1)).toContain("documento_proveedor='900111222'");
  await k.proveedores({ nombre: "Rival" }); expect(soda.pedidos.at(-1)).toContain("%RIVAL%");
  await k.firmados(["900111222", "1') or 1=1 --"], "2026-12-01"); expect(soda.pedidos.at(-1)).toContain("in ('900111222')");
});
it("avisa una sola vez, solo a los planes que lo incluyen y no de contratos anteriores", async () => {
  filas = [c(10), c(11), c(12, { fecha_de_firma: iso(-9) }), c(13, { documento_proveedor: "1" })];
  expect((await al.correrTodo()).errores).toEqual([]);
  expect(smtp.correos.filter((m) => /pro@x\.co/.test(m)).length).toBe(1); expect(smtp.correos.some((m) => /base@x\.co|vieja@x\.co/.test(m))).toBe(false);
  expect((await db.q("select key from sent_reminders where key like 'rival:%'")).length).toBe(2);
  await al.correrTodo(); expect(smtp.correos.length).toBe(1);
});
it("los planes dan lo que prometen", async () => {
  const p = await import("@/lib/planes");
  expect(p.PLANES.map((x) => x.precio)).toEqual([85000, 130000, 180000]); expect(p.PLANES.map((x) => p.tieneFirma({ plan: x.key }))).toEqual([false, true, true]);
  expect(p.tieneFirma({ plan: null })).toBe(true); expect(p.incluye(p.PLANES[0]).filter((x) => !x.ok).map((x) => x.t)).toContain("Firma con el dedo");
});
