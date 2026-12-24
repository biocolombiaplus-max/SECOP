import { createHash } from "node:crypto";
import { one, q } from "./db";
import { norm, today } from "./format";
import { claveDe, cortado, leerDetalle, leerPagina, sigueAbierto, type Aviso } from "./lector";
import { DEPARTAMENTOS, buscar, codigoUnspsc, contar, contiene, f, hora, link, lit, n, obtener, prefijoUnspsc, s, soda, terminos, type Filtros, type Proceso } from "./secop";

const SECOP1 = "f789-7hwg";
const PLAN = "9sue-ezhx";
/** Un aviso sin fecha de cierre deja de mostrarse después de estos días. */
export const DIAS_SIN_CIERRE = 20;

export const FUENTES = [
  { key: "", label: "SECOP II", texto: "Procesos del SECOP II, tomados directamente de los datos abiertos de Colombia Compra Eficiente." },
  { key: "secop1", label: "SECOP I", texto: "Entidades que todavía publican en el SECOP I. Ese portal no entrega la fecha de cierre: confírmala en el proceso oficial." },
  { key: "web", label: "Páginas oficiales", texto: "Avisos publicados en la página de cada entidad, a veces antes de llegar al SECOP." },
  { key: "plan", label: "Próximas compras", texto: "Lo que las entidades planean comprar y aún no han abierto. Te da tiempo de prepararte y de pedir que te inviten a cotizar." },
] as const;

const vacio = { portafolio: "", orden: "", nombre: "", fase: "", justificacion: "", duracion: "", unspsc: "", adjudicado: false, proveedor: "", valorAdjudicado: null, respuestas: 0, visitas: 0, actualizado: null, cierre: null };

// ---------- SECOP I ----------
const M1 = "upper(modalidad_de_contratacion)";
const MOD1: Record<string, string> = {
  licitacion: `${M1} like 'LICITACI%N%'`, abreviada: `(${M1} like 'SELECCI%N ABREVIADA%' or ${M1} like 'SUBASTA%')`, minima: `${M1} like '%M%NIMA CUANT%A%'`,
  meritos: `${M1} like 'CONCURSO%'`, especial_ofertas: `${M1} like 'R%GIMEN ESPECIAL%'`, directa: `${M1} like 'CONTRATACI%N DIRECTA%'`,
};
/** El SECOP I pierde las tildes de forma irregular («PRESTACIoN»): el comodín las cubre todas. */
export function whereSecop1(fil: Filtros, now = new Date()): string {
  const w = ["estado_del_proceso='Convocado'", `fecha_de_cargue_en_el_secop >= ${lit(hora(new Date(+now - Math.min(fil.publicadoDias ?? DIAS_SIN_CIERRE, 60) * 864e5)))}`];
  const quiere = [...terminos(fil.q).map((t) => contiene(["detalle_del_objeto_a_contratar"], t)), ...fil.unspsc.map(prefijoUnspsc).filter((c) => c.length >= 2).map((c) => `id_clase like ${lit(`${c.slice(0, 6)}%`)}`)];
  if (quiere.length) w.push(`(${quiere.join(" or ")})`);
  for (const t of terminos(fil.excluir)) w.push(`not ${contiene(["detalle_del_objeto_a_contratar"], t)}`);
  if (fil.entidad.trim()) w.push(contiene(["nombre_entidad"], fil.entidad));
  const ms = fil.modalidades.map((m) => MOD1[m]).filter(Boolean);
  if (ms.length) w.push(`(${ms.join(" or ")})`); else if (fil.modalidades.length) w.push("1=0"); else w.push(`not ${MOD1.directa}`);
  // Bogotá aparece con otro nombre en este portal, y «Norte De Santander» con otra mayúscula.
  if (fil.departamentos.length) w.push(`upper(departamento_entidad) in (${fil.departamentos.map((d) => lit(d.includes("Bogot") ? "BOGOTÁ D.C." : d.toUpperCase())).join(",")})`);
  if (fil.min != null) w.push(`cuantia_proceso >= ${Number(fil.min)}`);
  if (fil.max != null) w.push(`cuantia_proceso <= ${Number(fil.max)}`);
  return w.join(" and ");
}
/** El SECOP I daña las tildes de los textos en mayúscula («PRESTACIoN; EXaMENES»). */
export const arreglar = (t: string) => t.replace(/(?<=[A-ZÑÁÉÍÓÚ])[aeiou](?=[A-ZÑÁÉÍÓÚ]|[\s;,.)]|$)/g, (v) => ({ a: "Á", e: "É", i: "Í", o: "Ó", u: "Ú" })[v]!).replace(/(?<=\S);(?= )/g, ",");
export function mapear1(r: any): Proceso {
  const e = s(r.nombre_entidad);
  return { ...vacio, fuente: "SECOP I", id: `S1-${s(r.uid)}`, ref: s(r.numero_de_proceso) || s(r.numero_de_constancia), entidad: e, nit: s(r.nit_de_la_entidad), depto: s(r.departamento_entidad), ciudad: s(r.municipio_entidad),
    descripcion: arreglar(s(r.detalle_del_objeto_a_contratar)) || s(r.objeto_a_contratar), estado: s(r.estado_del_proceso), abierto: norm(s(r.estado_del_proceso)) === "convocado", modalidad: s(r.modalidad_de_contratacion), tipo: s(r.tipo_de_contrato),
    precio: n(r.cuantia_proceso) || null, publicado: f(r.fecha_de_cargue_en_el_secop), unspsc: codigoUnspsc(s(r.id_clase)).padEnd(8, "0").replace(/^0+$/, ""), url: link(r.ruta_proceso_en_secop_i) };
}
export async function buscar1(fil: Filtros, o: { pagina?: number; limite?: number; fresh?: boolean } = {}) {
  const lim = o.limite ?? 20, rows = await soda(SECOP1, { $where: whereSecop1(fil), $order: "fecha_de_cargue_en_el_secop desc", $limit: String(lim), $offset: String(((o.pagina ?? 1) - 1) * lim) }, o.fresh);
  return { procesos: [...new Map(rows.map(mapear1).map((p) => [p.id, p])).values()], leidos: rows.length };
}
export async function contar1(fil: Filtros) {
  const [r] = await soda(SECOP1, { $select: "count(*) as total,sum(cuantia_proceso) as valor", $where: whereSecop1(fil) });
  return { total: n(r?.total) ?? 0, valor: n(r?.valor) ?? 0 };
}

// ---------- Próximas compras (planes anuales de adquisiciones) ----------
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export interface Compra { id: string; entidad: string; objeto: string; valor: number | null; modalidad: string; anio: number; mes: number; cuando: string; correo: string; telefono: string; unspsc: string }
export function mesesPlan(now = new Date()): { anio: number; mes: number }[] {
  const [a, m] = today(now).split("-").map(Number);
  return Array.from({ length: 5 }, (_, i) => ({ anio: a + Math.floor((m - 1 + i) / 12), mes: (m - 1 + i) % 12 }));
}
/** Usa la copia guardada si es reciente, o la anterior si el portal no responde. */
async function guardado<T>(clave: string, horas: number, pedir: () => Promise<T>): Promise<T> {
  const key = createHash("sha256").update(clave).digest("hex"), c = await one<{ value: T; at: Date }>("select value,at from cache where key=$1", [key]);
  if (c && Date.now() - +new Date(c.at) < horas * 36e5) return c.value;
  try {
    const v = await pedir();
    await q("insert into cache(key,value) values($1,$2::jsonb) on conflict(key) do update set value=excluded.value,at=now()", [key, JSON.stringify(v)]);
    return v;
  } catch (e) { if (c) return c.value; throw e; }
}
export async function proximas(fil: Filtros): Promise<{ compras: Compra[]; faltan: string[] }> {
  const inc = terminos(fil.q).map((t) => contiene(["descripcion"], t)), cods = fil.unspsc.map(prefijoUnspsc).filter((c) => c.length >= 2).map((c) => `categorias_unspsc like ${lit(`${c}%`)}`);
  const w = ["procesos_relacionados='No Definido'", "upper(modalidad) not like 'CONTRATACI_N DIRECTA'"];
  if (inc.length + cods.length) w.push(`(${[...inc, ...cods].join(" or ")})`);
  for (const t of terminos(fil.excluir)) w.push(`not ${contiene(["descripcion"], t)}`);
  if (fil.entidad.trim()) w.push(contiene(["nombre_entidad"], fil.entidad));
  if (fil.min != null) w.push(`valor_total_esperado >= ${Number(fil.min)}`);
  if (fil.max != null) w.push(`valor_total_esperado <= ${Number(fil.max)}`);
  // Una consulta por mes: el conjunto es enorme. Ordenarlo allá lo bloquea.
  const uno = async ({ anio, mes }: { anio: number; mes: number }): Promise<Compra[]> => (await soda(PLAN, { $where: [`annio=${lit(String(anio))}`, `fecha_esperada_de_inicio=${lit(MESES[mes])}`, ...w].join(" and "), $limit: "60",
    $select: "id,nombre_entidad,descripcion,valor_total_esperado,modalidad,correo_del_contacto,telefono_del_contacto,categorias_unspsc" }, true)).map((r) => ({ id: s(r.id), entidad: s(r.nombre_entidad).replace(/[*/]+$/, ""), objeto: arreglar(s(r.descripcion)).replace(/^[\d_./\s-]{3,}(?=[A-Za-zÁ-ú])/, ""), valor: n(r.valor_total_esperado) || null,
      modalidad: s(r.modalidad), anio, mes, cuando: `${MESES[mes]} de ${anio}`, correo: s(r.correo_del_contacto), telefono: s(r.telefono_del_contacto), unspsc: s(r.categorias_unspsc) }));
  const meses = mesesPlan(), rs: (Compra[] | null)[] = [];
  let error: unknown;
  // De a tres, para no saturar el portal. Los planes cambian poco: se guardan un día y, si el portal falla, sirve la copia anterior.
  for (let i = 0; i < meses.length; i += 3) rs.push(...await Promise.all(meses.slice(i, i + 3).map((m) => guardado(`plan|${m.anio}|${m.mes}|${w.join("|")}`, 24, () => uno(m)).catch((e) => { error = e; return null; }))));
  const ok = rs.filter((r) => r != null);
  if (!ok.length) throw error;
  // Los contratos con una persona natural no son una oportunidad para una empresa.
  const personal = /prest\w+ (?:los |sus |de )?servicios? (profesional|personal|tecnico|de apoyo|como|temporal)|servicios profesionales|apoyo a la gestion/;
  const vistos = new Set<string>();
  const faltan = meses.filter((_, i) => !rs[i]).map((m) => MESES[m.mes].toLowerCase());
  const compras = ok.flat().filter((c) => { const k = norm(`${c.entidad}|${c.objeto}`); return c.objeto && !personal.test(norm(c.objeto)) && !vistos.has(k) && vistos.add(k); })
    .sort((a, b) => a.anio - b.anio || a.mes - b.mes || (b.valor ?? 0) - (a.valor ?? 0));
  return { compras, faltan };
}

// ---------- Páginas oficiales ----------
export interface Fuente { id: string; name: string; url: string; depto: string; active: boolean; items: number; last_ok: Date | null; last_try: Date | null; last_error: string | null; abiertos?: number }
/** Páginas comprobadas una por una: publican la lista abierta y su robots.txt permite leerla. */
export const INICIALES = [
  { name: "Findeter", url: "https://www.findeter.gov.co/convocatorias", depto: "" },
  { name: "Bancóldex", url: "https://www.bancoldex.com/sobre-bancoldex/contrataciones/invitaciones-contratar", depto: "Bogotá" },
  { name: "Fiducoldex", url: "https://fiducoldex.com.co/invitaciones", depto: "Bogotá" },
  { name: "E.S.E. Hospital Universitario Erasmo Meoz", url: "https://herasmomeoz.gov.co/contratacion-{año}/", depto: "Norte de Santander" },
];
/** Portales que exigen registro o no muestran una lista abierta: se consultan directamente. */
export const DIRECTOS = [
  { name: "Ecopetrol", texto: "Invita a través de SAP Ariba. Regístrate como proveedor para recibir sus solicitudes.", url: "https://proveedores.ecopetrol.com.co/es-ES/" },
  { name: "EPM", texto: "Publica sus compras en Te Cuento, con solicitudes abiertas y planeadas.", url: "https://www.epm.com.co/proveedoresycontratistas/contratacion/te-cuento/" },
  { name: "Fiduprevisora", texto: "Contratación en línea de la fiduciaria y sus patrimonios.", url: "https://www.fiduprevisora.com.co/inicio/contratacion-en-linea/" },
  { name: "Emcali", texto: "Empresas Municipales de Cali, desde su página principal.", url: "https://www.emcali.com.co/" },
];
export async function sembrar() {
  // Solo la primera vez: si el administrador quita una página, no vuelve a aparecer.
  if (!(await one("insert into settings(key,value) values('fuentes','1'::jsonb) on conflict(key) do nothing returning key"))) return;
  for (const x of INICIALES) await q("insert into sources(name,url,depto) values($1,$2,$3) on conflict(url) do nothing", [x.name, x.url, x.depto]);
}
const deptoDe = (t: string) => { const x = norm(t); return x ? DEPARTAMENTOS.find((d) => norm(d) === x) ?? (x.includes("bogota") ? "Distrito Capital de Bogotá" : t) : ""; };
const dia = (d: string | null, h: string) => (d ? `${d}T${h}-05:00` : null);
export function avisoAProceso(a: Aviso, x: Pick<Fuente, "id" | "name" | "depto">, abierto: boolean): Proceso {
  return { ...vacio, fuente: x.name, id: `WEB-${x.id.slice(0, 8)}-${claveDe(a)}`, ref: a.ref, entidad: x.name, nit: "", depto: deptoDe(a.depto || x.depto), ciudad: "", descripcion: a.objeto, estado: a.estado, abierto, modalidad: a.modalidad || "Invitación de la entidad", tipo: a.tipo ?? "", precio: a.precio, publicado: dia(a.publicado, "00:00:00"), cierre: dia(a.cierre, "23:59:00"), url: a.url };
}
/** «{año}» en la dirección se reemplaza por el año en curso; en enero, si aún no existe, por el anterior. */
export const direccion = (url: string, atras = 0) => url.replace("{año}", String(Number(today().slice(0, 4)) - atras));
export async function leerFuente(x: Fuente, leer: (u: string) => Promise<Aviso[]> = leerPagina, detalle = leerDetalle) {
  await q("update sources set last_try=now() where id=$1", [x.id]);
  try {
    const as = await leer(direccion(x.url)).catch((e) => { if (x.url.includes("{año}")) return leer(direccion(x.url, 1)); throw e; });
    if (!as.length) throw new Error("No reconocimos avisos de contratación en esta página.");
    const hoy = today(), previa = !x.last_ok, corte = today(new Date(Date.now() - DIAS_SIN_CIERRE * 864e5));
    const filas = as.map((a) => {
      let ab = sigueAbierto(a, hoy);
      // Sin estado ni cierre: lo reciente cuenta como abierto. En la primera lectura no se sabe qué es nuevo.
      if (ab == null) ab = a.publicado ? a.publicado >= corte : !previa;
      return avisoAProceso(a, x, ab);
    });
    const cortos = filas.filter((p) => p.abierto && cortado(p.descripcion));
    if (cortos.length) {
      const antes = new Map((await q<{ id: string; t: string }>("select id,data->>'descripcion' t from notices where id=any($1::text[])", [cortos.map((p) => p.id)])).map((r) => [r.id, r.t]));
      let pedidos = 0;
      for (const p of cortos) {
        const y = antes.get(p.id);
        if (y && !cortado(y)) p.descripcion = y;
        else if (p.url !== x.url && pedidos++ < 12) p.descripcion = (await detalle(p.url, p.descripcion).catch(() => null)) ?? p.descripcion;
      }
    }
    await q(`insert into notices(id,source_id,data,texto,abierto) select r->>'id',$1,r,r->>'t',(r->>'abierto')::boolean from jsonb_array_elements($2::jsonb) r
      on conflict(id) do update set data=excluded.data,texto=excluded.texto,last_seen=now(),
        abierto=case when excluded.data->>'estado'='' and excluded.data->>'cierre' is null and excluded.data->>'publicado' is null then notices.abierto else excluded.abierto end`,
      [x.id, JSON.stringify(filas.map((p) => ({ ...p, t: norm(`${p.descripcion} ${p.ref}`) })))]);
    // Lo que la entidad retiró de su página deja de ofrecerse.
    await q("update notices set abierto=false where source_id=$1 and abierto and last_seen < now()-interval '3 days'", [x.id]);
    await q("update sources set last_ok=now(),last_error=null,items=$2 where id=$1", [x.id, filas.length]);
    return { leidos: filas.length, abiertos: filas.filter((p) => p.abierto).length };
  } catch (e) {
    const m = e instanceof Error ? e.message : "No se pudo leer.";
    await q("update sources set last_error=$2 where id=$1", [x.id, m]);
    throw e;
  }
}
/** Cada página se consulta pocas veces al día, para no molestar al sitio de la entidad. */
export async function leerFuentes(): Promise<string[]> {
  await sembrar();
  const xs = await q<Fuente>("update sources set last_try=now() where active and id in (select id from sources where active and (last_try is null or last_try < now()-interval '4 hours') order by last_try nulls first limit 40 for update skip locked) returning *"), errores: string[] = [];
  for (let i = 0; i < xs.length; i += 5) await Promise.all(xs.slice(i, i + 5).map((x) => leerFuente(x).catch((e) => { errores.push(`${x.name}: ${e instanceof Error ? e.message : e}`); })));
  return errores;
}
/** Filtra en memoria los avisos vivos con las mismas reglas de la búsqueda. */
export function encaja(p: Proceso, fil: Filtros) {
  const t = norm(`${p.descripcion} ${p.ref}`), inc = terminos(fil.q);
  if (inc.length ? !inc.some((k) => t.includes(norm(k))) : fil.unspsc.length > 0) return false;
  if (terminos(fil.excluir).some((k) => t.includes(norm(k)))) return false;
  if (fil.entidad.trim() && !norm(p.entidad).includes(norm(fil.entidad.trim()))) return false;
  if (fil.modalidades.length && !fil.modalidades.includes("especial_ofertas")) return false;
  if (fil.departamentos.length && p.depto && !fil.departamentos.some((d) => norm(d) === norm(p.depto))) return false;
  if (p.precio != null && ((fil.min != null && p.precio < fil.min) || (fil.max != null && p.precio > fil.max))) return false;
  return true;
}
const vivos = `n.abierto and s.active and (case when n.data->>'cierre' is not null then (n.data->>'cierre')::timestamptz > now()
  when n.data->>'publicado' is not null and n.data->>'estado'='' then (n.data->>'publicado')::timestamptz > now()-interval '${DIAS_SIN_CIERRE} days'
  when n.data->>'estado'='' then n.first_seen > now()-interval '${DIAS_SIN_CIERRE} days' else true end)`;
export async function avisosWeb(fil: Filtros): Promise<Proceso[]> {
  const rs = await q<{ data: Proceso }>(`select n.data from notices n join sources s on s.id=n.source_id where ${vivos} order by coalesce((n.data->>'publicado')::timestamptz,n.first_seen) desc limit 3000`);
  return rs.map((r) => r.data).filter((p) => encaja(p, fil));
}
export const fuentes = () => q<Fuente>(`select s.*,(select count(*)::int from notices n where n.source_id=s.id and ${vivos}) abiertos from sources s order by s.name`);

export interface Pagina { procesos: Proceso[]; total: number | null; valor: number; mas: boolean }
/** Una página de resultados. Se guarda 10 minutos; si el portal falla, sirve la de hoy en vez de un error. */
export function paginaDe(fu: string, fil: Filtros, orden = "recientes", pagina = 1): Promise<Pagina> {
  if (fu === "web") return avisosWeb(fil).then((t) => ({ procesos: t.slice((pagina - 1) * 20, pagina * 20), total: t.length, valor: t.reduce((a, p) => a + (p.precio ?? 0), 0), mas: t.length > pagina * 20 }));
  // La copia guardada puede traer un proceso que cerró hace unos minutos: ya no se ofrece postularse.
  const ahora = Date.now(), alDia = (r: Pagina): Pagina => ({ ...r, procesos: r.procesos.map((p) => (p.cierre && +new Date(p.cierre) < ahora ? { ...p, abierto: false } : p)) });
  return guardado(`pag|${today()}|${fu}|${orden}|${pagina}|${JSON.stringify(fil)}`, 1 / 6, async () => {
    const [r, t] = await Promise.all(fu === "secop1" ? [buscar1(fil, { pagina }), contar1(fil).catch(() => null)] : [buscar(fil, { orden, pagina }), contar(fil).catch(() => null)]);
    return { procesos: r.procesos, total: t?.total ?? null, valor: t?.valor ?? 0, mas: t ? pagina * 20 < t.total : r.leidos === 20 };
  }).then(alDia);
}

/** Trae procesos por su código, sin importar de dónde vengan. */
export async function traer(ids: string[], fresh = false): Promise<Proceso[]> {
  const s1 = ids.filter((i) => i.startsWith("S1-")), web = ids.filter((i) => i.startsWith("WEB-")), s2 = ids.filter((i) => !/^(S1|WEB)-/.test(i));
  const [a, b, c] = await Promise.all([
    s2.length ? obtener(s2, fresh) : [],
    s1.length ? soda(SECOP1, { $where: `uid in (${s1.map((i) => lit(i.slice(3))).join(",")})`, $limit: "500" }, fresh).then((r) => r.map(mapear1)) : [],
    web.length ? q<{ data: Proceso; abierto: boolean }>("select data,abierto from notices where id=any($1::text[])", [web]).then((r) => r.map((x) => ({ ...x.data, abierto: x.abierto }))) : [],
  ]);
  return [...a, ...b, ...c];
}
/** Lo que una alerta encuentra fuera del SECOP II. Si una fuente falla, la alerta sigue con las demás. */
export async function otras(fil: Filtros): Promise<Proceso[]> {
  const rs = await Promise.allSettled([buscar1({ ...fil, publicadoDias: null }, { limite: 200, fresh: true }).then((r) => r.procesos), avisosWeb(fil)]);
  for (const r of rs) if (r.status === "rejected") console.error("[fuentes]", r.reason instanceof Error ? r.reason.message : r.reason);
  return rs.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}
