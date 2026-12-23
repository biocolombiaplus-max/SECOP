import { afterAll, beforeAll, expect, it } from "vitest";
import { fila, iso, sodaMock } from "./mock";

let soda: Awaited<ReturnType<typeof sodaMock>>, db: typeof import("@/lib/db"), fu: typeof import("@/lib/fuentes"), al: typeof import("@/lib/alerts"), de: typeof import("@/lib/demo"), F: import("@/lib/secop").Filtros, cid: string;
const s1 = { uid: "26-13-1", nombre_entidad: "ALCALDÍA DE PRUEBA", departamento_entidad: "Nariño", modalidad_de_contratacion: "Contratación Mínima Cuantía", estado_del_proceso: "Convocado", detalle_del_objeto_a_contratar: "PRESTACIoN DE SERVICIOS DE LABORATORIO; TOMA", cuantia_proceso: "5000000", fecha_de_cargue_en_el_secop: iso(-2), ruta_proceso_en_secop_i: { url: "https://www.contratos.gov.co/x" } };
const plan = (id: string, x = {}) => ({ id, nombre_entidad: "ESE UNO", descripcion: "12_3 REACTIVOS DE LABORATORIO", valor_total_esperado: "9000000", modalidad: "MINIMA CUANTIA", correo_del_contacto: "compras@ese.gov.co", ...x });
const aviso = (n: string, x = {}) => ({ ref: `INV-${n}`, objeto: `Suministro de laboratorio ${n}`, url: `https://e.co/${n}`, estado: "", modalidad: "", depto: "", precio: null, publicado: null, cierre: null, ...x });
beforeAll(async () => {
  soda = await sodaMock({ "p6dx-8zbt": () => Array.from({ length: 24 }, (_, i) => fila(i, { fecha_de_recepcion_de: iso(3 + i) })), "f789-7hwg": () => [s1],
    "9sue-ezhx": (p) => (p.get("$where")!.includes("'Enero'") ? [plan("a"), plan("b"), plan("c", { descripcion: "PRESTAR SERVICIOS PROFESIONALES EN LABORATORIO" })] : []) });
  Object.assign(process.env, { DATA_DIR: "memory://", SODA_BASE: soda.url }); delete process.env.DATABASE_URL; delete process.env.SMTP_HOST;
  db = await import("@/lib/db"); fu = await import("@/lib/fuentes"); al = await import("@/lib/alerts"); de = await import("@/lib/demo"); F = { ...(await import("@/lib/secop")).FILTROS_VACIOS, q: "laboratorio" };
  await db.q("insert into users(name,email,password_hash,role) values('Ana','ana@b.co','x','admin')");
  // Sin lecturas a sitios reales durante las pruebas.
  await db.setSetting("fuentes", 1);
  cid = (await db.one<{ id: string }>("insert into companies(name,keywords) values('Mi IPS',array['laboratorio']) returning id"))!.id;
});
afterAll(() => soda.cerrar());

it("SECOP I: consulta lo convocado, repara tildes y se puede volver a traer", async () => {
  const r = await fu.buscar1({ ...F, departamentos: ["Distrito Capital de Bogotá", "Nariño"], min: 100 });
  expect(r.procesos[0]).toMatchObject({ id: "S1-26-13-1", fuente: "SECOP I", descripcion: "PRESTACIÓN DE SERVICIOS DE LABORATORIO, TOMA", precio: 5e6, cierre: null, abierto: true });
  const w = soda.pedidos.at(-1)!;
  expect(w).toContain("estado_del_proceso='Convocado'"); expect(w).toContain("('BOGOTÁ D.C.','NARIÑO')"); expect(w).toContain("not upper(modalidad_de_contratacion) like 'CONTRATACI%N DIRECTA%'"); expect(w).toContain("cuantia_proceso >= 100");
  expect((await fu.traer(["S1-26-13-1"]))[0].id).toBe("S1-26-13-1"); expect(soda.pedidos.at(-1)).toBe("uid in ('26-13-1')");
  expect(fu.whereSecop1({ ...F, q: "o'brien", modalidades: ["informacion"] })).toMatch(/O''BRIEN.*1=0/);
});
it("próximas compras: junta meses, sin repetidos ni contratos personales", async () => {
  const { compras: r, faltan } = await fu.proximas(F); expect(faltan).toEqual([]);
  const enero = fu.mesesPlan().some((m) => m.mes === 0);
  if (enero) expect(r).toEqual([expect.objectContaining({ objeto: "REACTIVOS DE LABORATORIO", valor: 9e6, correo: "compras@ese.gov.co" })]);
  // Con el portal caído sirve la copia guardada.
  soda.estado.falla = true; expect((await fu.proximas(F)).compras).toEqual(r); await expect(fu.proximas({ ...F, q: "otra cosa" })).rejects.toThrow("no respondió"); soda.estado.falla = false;
  expect(fu.mesesPlan(new Date("2026-12-23T12:00:00-05:00"))).toEqual([{ anio: 2026, mes: 11 }, { anio: 2027, mes: 0 }, { anio: 2027, mes: 1 }, { anio: 2027, mes: 2 }, { anio: 2027, mes: 3 }]);
});
it("páginas oficiales: la primera lectura no da por nuevo lo que no tiene fecha; la segunda sí avisa", async () => {
  const x = (await db.one<any>("insert into sources(name,url,depto) values('ESE Demo','https://e.co/c','Boyacá') returning *"))!, leer = async () => lista, det = async () => "Suministro de laboratorio 3 con todo el texto completo";
  let lista = [aviso("1"), aviso("2", { estado: "Abierto", cierre: iso(4).slice(0, 10) }), aviso("9", { estado: "Adjudicado" })];
  expect(await fu.leerFuente(x, leer, det)).toEqual({ leidos: 3, abiertos: 1 });
  lista = [aviso("3", { objeto: "Suministro de laboratorio 3..." }), ...lista];
  const y = (await db.one<any>("select * from sources where id=$1", [x.id]))!;
  await fu.leerFuente(y, leer, det);
  const v = await fu.avisosWeb(F);
  expect(v.map((p) => p.ref).sort()).toEqual(["INV-2", "INV-3"]);
  expect(v.find((p) => p.ref === "INV-3")).toMatchObject({ descripcion: "Suministro de laboratorio 3 con todo el texto completo", entidad: "ESE Demo", depto: "Boyacá", fuente: "ESE Demo" });
  expect(await fu.avisosWeb({ ...F, q: "vigilancia" })).toEqual([]); expect(await fu.avisosWeb({ ...F, departamentos: ["Meta"] })).toEqual([]);
  // Se adjudica: deja de ofrecerse.
  lista = [aviso("3", { objeto: "Suministro de laboratorio 3..." }), aviso("2", { estado: "Adjudicado" })]; await fu.leerFuente(y, leer, det);
  expect((await fu.avisosWeb(F)).map((p) => p.ref)).toEqual(["INV-3"]);
  await expect(fu.leerFuente(y, async () => [])).rejects.toThrow("No reconocimos"); expect((await db.one<any>("select last_error from sources"))!.last_error).toContain("No reconocimos");
});
it("una alerta reúne SECOP II, SECOP I y páginas oficiales, sin repetir", async () => {
  await db.q("update sources set last_try=now()");
  await db.q("insert into searches(company_id,name,filters) values($1,'Lab',$2::jsonb)", [cid, JSON.stringify(F)]);
  const r = await al.correrTodo(); expect(r).toMatchObject({ busquedas: 1, nuevas: 26 });
  const f = (await db.q<{ f: string | null }>("select distinct data->>'fuente' f from hits")).map((x) => x.f); expect(new Set(f)).toEqual(new Set([null, "SECOP I", "ESE Demo"]));
  expect(await al.correrTodo()).toMatchObject({ nuevas: 0 });
});
it("demo: cada visitante tiene su empresa, con procesos vigentes, y queda fuera de alertas y se borra sola", async () => {
  const a = await de.crearDemo(), b = await de.crearDemo(); expect(a.company).not.toBe(b.company);
  const n = async (t: string) => (await db.one<{ n: number }>(`select count(*)::int n from ${t} where company_id=$1`, [a.company]))!.n;
  expect(await n("bids")).toBe(5); expect(await n("hits")).toBeGreaterThan(10); expect(await n("documents")).toBe(11); expect(await n("generated")).toBe(1);
  const carta = (await db.one<{ body: string }>("select body from generated where company_id=$1", [a.company]))!.body; expect(carta).toContain("Laboratorios Andinos de Ejemplo"); expect(carta).not.toMatch(/\{\{/);
  expect((await db.q("select 1 from bids where company_id=$1 and deadline<now()", [a.company])).length).toBe(0);
  const c = await db.one<any>("select encode(c.data,'hex') h,f.size from file_chunks c join files f on f.id=c.file_id where f.company_id=$1 limit 1", [a.company]); expect(c.h.startsWith("25504446")).toBe(true); expect(c.h.length / 2).toBe(c.size);
  expect(await al.correrTodo()).toMatchObject({ busquedas: 1, nuevas: 0, cambios: 0, recordatorios: 0 });
  await db.q("update companies set created_at=now()-interval '4 hours' where demo"); await db.q("update users set created_at=now()-interval '4 hours' where demo");
  await de.limpiarDemos();
  expect((await db.q("select name from companies")).length).toBe(1); expect((await db.q("select 1 from users")).length).toBe(1); expect((await db.q("select 1 from files")).length).toBe(0); expect(await n("hits")).toBe(0);
});
it("si el SECOP falla, el demo usa los procesos guardados", async () => {
  soda.estado.falla = true; expect((await de.procesosDemo(true)).length).toBeGreaterThan(5); soda.estado.falla = false;
});
