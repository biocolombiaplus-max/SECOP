import { randomBytes, randomUUID } from "node:crypto";
import { getSetting, one, q, setSetting } from "./db";
import { toPdf } from "./docs/pdf";
import { PLANTILLAS, categoria, requisitos } from "./docs/templates";
import { rellenar, totales, valores, type CompanyRow, type Exp, type Linea } from "./docs/vars";
import { ejemplo } from "./ejemplo";
import { otras, paginaDe, proximas } from "./fuentes";
import { today } from "./format";
import { afinidad } from "./match";
import { FILTROS_VACIOS, buscar, type Proceso } from "./secop";

/** Cada visitante recibe su propia empresa de ejemplo con procesos reales del día. Se borra sola. */
const MAX_DEMOS = 150, HORAS = 12;
const EMPRESA = {
  name: "Laboratorios Andinos de Ejemplo S.A.S.", nit: "900.000.000-1",
  keywords: ["laboratorio clínico", "reactivos", "insumos médicos", "dispositivos médicos", "equipos biomédicos"], unspsc: ["41116000", "42000000", "85121800"],
  departments: ["Antioquia", "Cundinamarca", "Distrito Capital de Bogotá", "Santander", "Valle del Cauca"], min: 10e6, max: 2e9,
  data: { tipo_persona: "Persona jurídica", direccion: "Calle 100 # 15-20, oficina 301", ciudad: "Bogotá D.C.", telefono: "300 000 0000", email: "licitaciones@ejemplo.com", web: "www.ejemplo.com", matricula: "00000001", camara: "Bogotá", tamano: "Pequeña empresa",
    objeto_social: "Suministro de reactivos, insumos y equipos para laboratorio clínico, y prestación de servicios de apoyo diagnóstico.", rep_nombre: "Laura Gómez Ejemplo", rep_tipo_doc: "Cédula de ciudadanía", rep_doc: "10.000.000", rep_expedicion: "Bogotá D.C.", rep_cargo: "Representante legal",
    contador_nombre: "Andrés Ruiz Ejemplo", contador_tp: "00000-T", banco: "Banco de ejemplo", cuenta_tipo: "Corriente", cuenta_numero: "000-000000-00",
    ind_liquidez: "2.1", ind_endeudamiento: "48", ind_cobertura: "6.4", ind_roe: "14", ind_roa: "8", ind_capital: "640000000" } as Record<string, string>,
};
const EXP = [
  ["Hospital de Ejemplo del Norte", "CT-018-2025", "Suministro de reactivos con equipos en apoyo tecnológico", 486e6, "2025-02-01", "2025-12-15"],
  ["Red de Salud de Ejemplo", "121-2024", "Procesamiento de pruebas de laboratorio clínico de mediana complejidad", 312e6, "2024-03-11", "2024-12-20"],
  ["Clínica de Ejemplo S.A.", "PS-2024-07", "Suministro de insumos y dispositivos médicos", 158e6, "2024-01-15", "2024-10-30"],
] as const;
/** Categoría y días que le quedan de vigencia (null: no vence). */
const DOCS: [string, string, number | null][] = [
  ["camara", "Cámara de comercio", 9], ["rut", "RUT", null], ["rup", "RUP", 96], ["cedula", "Cédula representante legal", null], ["financieros", "Estados financieros 2025", null], ["fiscales", "Antecedentes fiscales", 41],
  ["disciplinarios", "Antecedentes disciplinarios", 41], ["judiciales", "Antecedentes judiciales", 3], ["bancaria", "Certificación bancaria", 58], ["experiencia", "Certificaciones de experiencia", null], ["habilitacion", "Registros INVIMA", null],
];
const vivo = (p: Proceso, dias = 0) => !!p.cierre && +new Date(p.cierre) > Date.now() + dias * 864e5;

/** Procesos reales para el demo, guardados unas horas para que abrir uno sea inmediato. */
export async function procesosDemo(renovar = false): Promise<Proceso[]> {
  const g = await getSetting<{ at: string; ps: Proceso[] }>("demo"), sirven = (g?.ps ?? []).filter((p) => vivo(p) || p.fuente);
  if (!renovar && g && Date.now() - +new Date(g.at) < HORAS * 36e5 && sirven.filter((p) => vivo(p, 1)).length >= 8) return sirven;
  try {
    const f = { ...FILTROS_VACIOS, q: EMPRESA.keywords.join(", ") };
    const [a, b] = await Promise.all([buscar(f, { limite: 60, fresh: true }).then((r) => r.procesos), otras(f)]);
    let ps = a.filter((p) => vivo(p, 1));
    if (ps.length < 16) ps = [...ps, ...(await buscar({ ...FILTROS_VACIOS, q: "hospital, medicamentos, servicios de salud, ambulancia, odontología, material médico" }, { limite: 60, fresh: true })).procesos.filter((p) => vivo(p, 2))];
    ps = [...new Map(ps.map((p) => [p.id, p])).values()].slice(0, 34);
    const web = b.filter((p) => p.fuente !== "SECOP I").slice(0, 3), uno = b.filter((p) => p.fuente === "SECOP I" && p.precio).slice(0, 2);
    const todos = [...ps, ...web, ...uno];
    if (ps.length < 5) throw new Error("Muy pocos procesos abiertos.");
    // Deja listas también las búsquedas que verá primero quien pruebe.
    const g2 = { ...f, unspsc: EMPRESA.unspsc };
    if (renovar) await Promise.allSettled([paginaDe("", g2), paginaDe("secop1", g2), proximas(g2)]);
    await setSetting("demo", { at: new Date().toISOString(), ps: todos });
    return todos;
  } catch (e) {
    if (sirven.length >= 5) return sirven;
    throw e;
  }
}
export async function limpiarDemos() {
  await q("delete from companies where demo and created_at < now()-interval '3 hours'");
  await q("delete from users where demo and created_at < now()-interval '3 hours'");
}

const g = globalThis as unknown as { __pdfs?: Promise<{ cat: string; name: string; dias: number | null; hex: string; size: number }[]> };
const pdfs = () => (g.__pdfs ??= Promise.all(DOCS.map(async ([cat, name, dias]) => {
  const b = Buffer.from(await toPdf(`# ${name}\n\nEste es un documento de ejemplo del demo de BIOadjudica.\n\nEn tu cuenta, aquí verás tu archivo de «${categoria(cat)}», con su fecha de vencimiento y enlazado a cada postulación que lo pida.`, { empresa: EMPRESA.name, nit: EMPRESA.nit, contacto: "Documento de ejemplo, sin validez" }, name));
  return { cat, name, dias, hex: b.toString("hex"), size: b.length };
})).catch((e) => { g.__pdfs = undefined; throw e; }));

const cotizar = (precio: number): Linea[] => {
  const base = (precio * 0.93) / 1.19;
  return [["Suministro según ficha técnica", "Unidad", 1200, 0.72], ["Transporte y entrega en sitio", "Viaje", 12, 0.09], ["Capacitación y soporte técnico", "Mes", 6, 0.19]].map(([d, u, c, x]) => ({ descripcion: d as string, unidad: u as string, cantidad: c as number, precio: Math.round((base * (x as number)) / (c as number)), iva: 19 }));
};

export async function crearDemo(): Promise<{ user: string; company: string }> {
  await limpiarDemos();
  if ((await one<{ c: number }>("select count(*)::int c from companies where demo"))!.c >= MAX_DEMOS) throw new Error("Hay muchas personas probando el demo en este momento. Intenta de nuevo en unos minutos.");
  const [ps, archivos] = await Promise.all([procesosDemo(), pdfs()]);
  const cid = randomUUID(), uid = randomUUID(), ahora = Date.now(), dia = (d: number) => today(new Date(ahora + d * 864e5));
  const cr: CompanyRow = { id: cid, name: EMPRESA.name, nit: EMPRESA.nit, data: EMPRESA.data, logo_file: null, keywords: EMPRESA.keywords, unspsc: EMPRESA.unspsc, departments: EMPRESA.departments, min_value: EMPRESA.min, max_value: EMPRESA.max };
  try {
    await q("insert into users(id,name,email,password_hash,role,demo) values($1,'Laura Gómez',$2,$3,'miembro',true)", [uid, `demo-${uid}@demo.invalid`, `${"0".repeat(32)}:${randomBytes(64).toString("hex")}`]);
    await q(`insert into companies(id,name,nit,data,keywords,unspsc,departments,min_value,max_value,plan,paid_until,demo) values($1,$2,$3,$4::jsonb,$5::text[],$6::text[],$7::text[],$8,$9,'profesional',$10,true)`,
      [cid, cr.name, cr.nit, JSON.stringify(cr.data), cr.keywords, cr.unspsc, cr.departments, cr.min_value, cr.max_value, dia(26)]);
    await q("insert into company_members(company_id,user_id) values($1,$2)", [cid, uid]);
    const exps: Exp[] = EXP.map(([client, contract_no, object, value, start_date, end_date]) => ({ client, contract_no, object, value, start_date, end_date, unspsc: [] }));
    const docs = archivos.map((a) => ({ id: randomUUID(), file: randomUUID(), cat: a.cat, name: a.name, size: a.size, hex: a.hex, vence: a.dias == null ? null : dia(a.dias) }));
    const sid = randomUUID(), sid2 = randomUUID();
    const orden = ps.map((p) => ({ p, s: afinidad(p, cr).score ?? 0 })).sort((a, b) => b.s - a.s);
    // Las postulaciones usan los procesos con más tiempo y valor publicado; el resto llega como oportunidad.
    const cand = orden.filter((x) => vivo(x.p, 2) && x.p.precio && !x.p.fuente), etapas = ["preparando", "analisis", "presentada", "preparando", "evaluacion"];
    const elegidos = cand.filter((_, i) => i % 2 === 0).concat(cand.filter((_, i) => i % 2 === 1)).slice(0, Math.min(etapas.length, Math.max(2, Math.floor(cand.length / 3)))).map((x) => ({ ...x.p, ciudad: x.p.ciudad || x.p.depto || "Bogotá D.C." })), ids = new Set(elegidos.map((p) => p.id));
    const bids: any[] = [], items: any[] = [], evs: any[] = [], gens: any[] = [];
    elegidos.forEach((p, k) => {
      const id = randomUUID(), stage = etapas[k], lista = stage === "presentada" || stage === "evaluacion", lines = k === 1 ? [] : cotizar(p.precio!), offer = lines.length ? totales(lines).total : null;
      bids.push({ id, pid: p.id, data: p, stage, deadline: p.cierre, offer, lines, reqs: k === 0 ? { liquidez: 1.5, endeudamiento: 65, cobertura: 3, capital: 200e6, experiencia: 250 } : {}, notes: k === 0 ? "Confirmar con el proveedor el plazo de entrega antes de firmar." : "" });
      evs.push({ bid: id, a: "Laura Gómez", t: "Creó la postulación", min: 2880 + k * 700 });
      if (stage !== "analisis") evs.push({ bid: id, a: "Laura Gómez", t: "Movió la postulación a «Preparando oferta»", min: 1500 + k * 300 });
      if (lista) evs.push({ bid: id, a: "Laura Gómez", t: stage === "presentada" ? "Movió la postulación a «Presentada»" : "Movió la postulación a «En evaluación»", min: 300 + k * 50 });
      let carta: string | null = null;
      if (k === 0) {
        const t = PLANTILLAS.find((x) => x.key === "carta_presentacion")!;
        carta = randomUUID(); gens.push({ id: carta, bid: id, key: t.key, title: t.name, body: rellenar(t.body, valores(cr, exps, { data: p, offer_value: offer, lines })) });
        evs.push({ bid: id, a: "Laura Gómez", t: `Generó «${t.name}»`, min: 90 });
      }
      requisitos(p.modalidad).forEach((r, i) => {
        const d = r.category ? docs.find((x) => x.cat === r.category && (!x.vence || x.vence >= today())) : undefined, gen = carta && r.template === "carta_presentacion" ? carta : null;
        items.push({ bid: id, title: r.title, hint: r.hint, cat: r.category ?? null, tpl: r.template ?? null, done: lista || !!d || !!gen || (k === 0 && i === 0), doc: d?.id ?? null, gen, pos: i });
      });
    });
    const ia = ejemplo(ps[0], docs.map((d) => ({ name: d.name, category: d.cat, expires_at: d.vence })), { ...Object.fromEntries(Object.entries(EMPRESA.data).filter(([k]) => k.startsWith("ind_")).map(([k, v]) => [k.slice(4), Number(v)])), experiencia: exps.reduce((a, e) => a + e.value, 0) / 1750905 });
    const hits = orden.filter((x) => !ids.has(x.p.id)).map(({ p, s }, i) => ({ pid: p.id, data: p, s, sid: /laboratorio|reactiv/i.test(`${p.nombre} ${p.descripcion}`) ? sid : sid2, st: i < 9 ? "nueva" : "vista", min: 40 + i * 47 }));
    const filtro = (k: string[]) => JSON.stringify({ ...FILTROS_VACIOS, q: k.join(", ") });
    await Promise.all([
      q("insert into experiences(company_id,client,contract_no,object,value,start_date,end_date) select $1,r->>'client',r->>'contract_no',r->>'object',(r->>'value')::float8,r->>'start_date',r->>'end_date' from jsonb_array_elements($2::jsonb) r", [cid, JSON.stringify(exps)]),
      q("insert into searches(id,company_id,name,filters,last_run_at) values($1,$3,'Laboratorio y reactivos',$4::jsonb,now()-interval '42 minutes'),($2,$3,'Insumos y equipos médicos',$5::jsonb,now()-interval '42 minutes')", [sid, sid2, cid, filtro(EMPRESA.keywords.slice(0, 2)), filtro(EMPRESA.keywords.slice(2))]),
      q("insert into files(id,company_id,name,mime,size,complete) select (r->>'file')::uuid,$1,(r->>'name')||'.pdf','application/pdf',(r->>'size')::int,true from jsonb_array_elements($2::jsonb) r", [cid, JSON.stringify(docs.map(({ hex, ...d }) => (void hex, d)))]),
    ]);
    await Promise.all([
      q("insert into file_chunks(file_id,idx,data) select (r->>'file')::uuid,0,decode(r->>'hex','hex') from jsonb_array_elements($1::jsonb) r", [JSON.stringify(docs.map((d) => ({ file: d.file, hex: d.hex })))]),
      q("insert into documents(id,company_id,file_id,name,category,expires_at) select (r->>'id')::uuid,$1,(r->>'file')::uuid,r->>'name',r->>'cat',r->>'vence' from jsonb_array_elements($2::jsonb) r", [cid, JSON.stringify(docs.map(({ hex, ...d }) => (void hex, d)))]),
      q("insert into hits(company_id,search_id,process_id,data,score,state,found_at) select $1,(r->>'sid')::uuid,r->>'pid',r->'data',(r->>'s')::int,r->>'st',now()-(r->>'min')::int*interval '1 minute' from jsonb_array_elements($2::jsonb) r on conflict do nothing", [cid, JSON.stringify(hits)]),
      q("insert into bids(id,company_id,process_id,data,stage,deadline,offer_value,lines,reqs,notes,responsible) select (r->>'id')::uuid,$1,r->>'pid',r->'data',r->>'stage',(r->>'deadline')::timestamptz,(r->>'offer')::float8,r->'lines',r->'reqs',r->>'notes',$3 from jsonb_array_elements($2::jsonb) r", [cid, JSON.stringify(bids), uid]),
    ]);
    await q("insert into generated(id,company_id,bid_id,template_key,title,body) select (r->>'id')::uuid,$1,(r->>'bid')::uuid,r->>'key',r->>'title',r->>'body' from jsonb_array_elements($2::jsonb) r", [cid, JSON.stringify(gens)]);
    await Promise.all([
      q("insert into bid_items(bid_id,title,hint,category,template_key,done,document_id,generated_id,position) select (r->>'bid')::uuid,r->>'title',r->>'hint',r->>'cat',r->>'tpl',(r->>'done')::boolean,(r->>'doc')::uuid,(r->>'gen')::uuid,(r->>'pos')::int from jsonb_array_elements($1::jsonb) r", [JSON.stringify(items)]),
      q("insert into analyses(company_id,process_id,process,sources,state,result,chat) values($1,$2,$3::jsonb,$4::jsonb,'listo',$5::jsonb,$6::jsonb)", [cid, ia.process.id, JSON.stringify(ia.process), JSON.stringify([{ file: "ejemplo", name: "Pliego de condiciones de ejemplo.pdf", mio: false }]), JSON.stringify(ia.result), JSON.stringify(ia.chat)]),
      q("insert into bid_events(bid_id,author,text,at) select (r->>'bid')::uuid,r->>'a',r->>'t',now()-(r->>'min')::int*interval '1 minute' from jsonb_array_elements($1::jsonb) r", [JSON.stringify(evs)]),
    ]);
    return { user: uid, company: cid };
  } catch (e) {
    await q("delete from companies where id=$1 and demo", [cid]).catch(() => {});
    await q("delete from users where id=$1 and demo", [uid]).catch(() => {});
    throw e;
  }
}
