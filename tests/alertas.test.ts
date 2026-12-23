import { afterAll, beforeAll, expect, it } from "vitest";
import { fila, iso, smtpMock, sodaMock } from "./mock";

let soda: Awaited<ReturnType<typeof sodaMock>>, smtp: Awaited<ReturnType<typeof smtpMock>>;
let filas = [fila(1), fila(2, { precio_base: "0" })];
let db: typeof import("@/lib/db"), al: typeof import("@/lib/alerts"), cid: string;
const F = { q: "laboratorio", excluir: "", entidad: "", modalidades: [], departamentos: [], unspsc: [], min: null, max: null, abiertas: true, ofertables: true, publicadoDias: null };

beforeAll(async () => {
  soda = await sodaMock({ "p6dx-8zbt": () => filas }); smtp = await smtpMock();
  Object.assign(process.env, { DATA_DIR: "memory://", SODA_BASE: soda.url, SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), SMTP_FROM: "a@b.co" });
  delete process.env.DATABASE_URL;
  db = await import("@/lib/db"); al = await import("@/lib/alerts");
  await db.q("insert into users(name,email,password_hash,role) values('Ana','ana@b.co','x','admin')");
  cid = (await db.one<{ id: string }>("insert into companies(name,keywords) values('Mi IPS',array['laboratorio']) returning id"))!.id;
  await db.q("insert into searches(company_id,name,filters) values($1,'Lab',$2::jsonb)", [cid, JSON.stringify(F)]);
});
afterAll(() => { soda.cerrar(); smtp.cerrar(); });

it("guarda lo nuevo, envía un correo y no repite", async () => {
  const r = await al.correrTodo();
  expect(r).toMatchObject({ busquedas: 1, nuevas: 2, correos: 1, errores: [] });
  expect(smtp.correos[0]).toContain("ana@b.co");
  expect(await al.correrTodo()).toMatchObject({ nuevas: 0, correos: 0 });
  filas.push(fila(3));
  expect(await al.correrTodo()).toMatchObject({ nuevas: 1, correos: 1 });
});
it("avisa cambios de fecha y cierres próximos una sola vez", async () => {
  const p = (await db.one<{ data: any }>("select data from hits where process_id='CO1.REQ.1'"))!.data;
  await db.q("insert into bids(company_id,process_id,data,deadline) values($1,'CO1.REQ.1',$2::jsonb,$3)", [cid, JSON.stringify(p), p.cierre]);
  await al.correrTodo();
  filas[0] = fila(1, { fecha_de_recepcion_de: iso(2) });
  const n = smtp.correos.length, r = await al.correrTodo();
  expect(r).toMatchObject({ cambios: 1, recordatorios: 1, correos: 1 }); expect(smtp.correos.length).toBe(n + 1);
  expect(await al.correrTodo()).toMatchObject({ cambios: 0, recordatorios: 0, correos: 0 });
  expect((await db.q("select text from bid_events")).length).toBe(1);
});
it("avisa documentos por vencer", async () => {
  const f = await db.one<{ id: string }>("insert into files(company_id,name,mime,size,complete) values($1,'a.pdf','application/pdf',1,true) returning id", [cid]);
  await db.q("insert into documents(company_id,file_id,name,expires_at) values($1,$2,'Cámara',$3)", [cid, f!.id, new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)]);
  expect(await al.correrTodo()).toMatchObject({ recordatorios: 1 }); expect(await al.correrTodo()).toMatchObject({ recordatorios: 0 });
});
it("si el SECOP falla, registra el error y se recupera", async () => {
  soda.estado.falla = true;
  expect((await al.correrTodo()).errores.length).toBeGreaterThan(0);
  expect((await db.one<{ last_error: string }>("select last_error from searches"))!.last_error).toContain("no respondió");
  soda.estado.falla = false;
  expect((await al.correrTodo()).errores).toEqual([]);
});
it("si el correo falla, lo reintenta en la próxima revisión", async () => {
  filas.push(fila(4)); const port = process.env.SMTP_PORT; process.env.SMTP_PORT = "1";
  expect((await al.correrTodo()).errores.length).toBe(1);
  process.env.SMTP_PORT = port;
  expect(await al.correrTodo()).toMatchObject({ nuevas: 0, correos: 1, errores: [] });
});
