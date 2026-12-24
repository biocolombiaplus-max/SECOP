import { norm } from "./format";

/** Conjuntos oficiales de Colombia Compra Eficiente en datos.gov.co */
const PROCESOS = "p6dx-8zbt";
export const CONTRATOS = "jbjy-vk9h";
/** El portal separa los archivos por año. Cuando publique uno nuevo, agrégalo aquí. */
const ARCHIVOS: Record<string, string> = { "2026": "dmgg-8hin", "2025": "h4m3-b4e2", "2024": "nbae-kzan", "2023": "3skv-9na7", "2022": "kgcd-kt7i" };

export interface Proceso {
  id: string; ref: string; portafolio: string; entidad: string; nit: string; depto: string; ciudad: string; orden: string;
  nombre: string; descripcion: string; fase: string; estado: string; abierto: boolean; modalidad: string; justificacion: string;
  tipo: string; precio: number | null; duracion: string; publicado: string | null; actualizado: string | null; cierre: string | null;
  unspsc: string; adjudicado: boolean; proveedor: string; valorAdjudicado: number | null; respuestas: number; visitas: number; url: string;
  /** Vacío en SECOP II; en lo demás, de dónde salió: «SECOP I» o el nombre de la página oficial. */
  fuente?: string;
}

export interface Filtros {
  q: string; excluir: string; entidad: string; modalidades: string[]; departamentos: string[]; unspsc: string[];
  min: number | null; max: number | null; abiertas: boolean; ofertables: boolean; publicadoDias: number | null;
}
export const FILTROS_VACIOS: Filtros = {
  q: "", excluir: "", entidad: "", modalidades: [], departamentos: [], unspsc: [], min: null, max: null,
  abiertas: true, ofertables: true, publicadoDias: null,
};

const M = "upper(modalidad_de_contratacion)";
const DIRECTA_OF = `${M} like 'CONTRATACI%N DIRECTA (CON OFERTAS)%'`;
const ESPECIAL_OF = `${M} like 'CONTRATACI%N R%GIMEN ESPECIAL (CON OFERTAS)%'`;
const DIRECTA = `(${M} like 'CONTRATACI%N DIRECTA%' and not ${DIRECTA_OF})`;
const ESPECIAL = `(${M} like 'CONTRATACI%N R%GIMEN ESPECIAL%' and not ${ESPECIAL_OF})`;

export const MODALIDADES: { key: string; label: string; ayuda: string; ofertable: boolean; where: string }[] = [
  { key: "licitacion", label: "Licitación pública", ayuda: "Contratos grandes, abiertos a todos", ofertable: true, where: `${M} like 'LICITACI%N P%BLICA%'` },
  { key: "abreviada", label: "Selección abreviada", ayuda: "Menor cuantía y subasta inversa", ofertable: true, where: `${M} like 'SELECCI%N ABREVIADA%'` },
  { key: "minima", label: "Mínima cuantía", ayuda: "Rápidos, gana el menor precio", ofertable: true, where: `${M} like 'M%NIMA CUANT%A%'` },
  { key: "meritos", label: "Concurso de méritos", ayuda: "Consultoría, auditoría e interventoría", ofertable: true, where: `${M} like '%CONCURSO%M%RITOS%'` },
  { key: "especial_ofertas", label: "Régimen especial con ofertas", ayuda: "Hospitales y empresas públicas que reciben ofertas", ofertable: true, where: ESPECIAL_OF },
  { key: "directa_ofertas", label: "Contratación directa con ofertas", ayuda: "La entidad recibe ofertas en línea", ofertable: true, where: DIRECTA_OF },
  { key: "informacion", label: "Solicitud de información", ayuda: "Cotizaciones y estudios de mercado previos", ofertable: true, where: `${M} like 'SOLICITUD DE INFORMACI%N%'` },
  { key: "directa", label: "Contratación directa sin ofertas", ayuda: "Ya tiene proveedor: sirve para estudiar el mercado", ofertable: false, where: DIRECTA },
  { key: "especial", label: "Régimen especial sin ofertas", ayuda: "Ya tiene proveedor: sirve para estudiar el mercado", ofertable: false, where: ESPECIAL },
];
export function esOfertable(modalidad: string) {
  const m = norm(modalidad);
  return !(/^contratacion (directa|regimen especial)/.test(m) && !m.includes("con ofertas"));
}

export const DEPARTAMENTOS = [
  "Amazonas", "Antioquia", "Arauca", "Atlántico", "Bolívar", "Boyacá", "Caldas", "Caquetá", "Casanare", "Cauca", "Cesar", "Chocó",
  "Córdoba", "Cundinamarca", "Distrito Capital de Bogotá", "Guainía", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño",
  "Norte de Santander", "Putumayo", "Quindío", "Risaralda", "San Andrés, Providencia y Santa Catalina", "Santander", "Sucre", "Tolima",
  "Valle del Cauca", "Vaupés", "Vichada",
];

export const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
/** El comodín "_" va solo donde puede haber una tilde: así «auditoria» y «AUDITORÍA» coinciden, sin confundir «salud» con «sólido». */
export function patron(term: string) {
  return term.replace(/[%_\\]/g, " ").trim().split(/\s+/).map((w) => (/[^\x00-\x7f]/.test(w) ? w : conTildes(w)).toUpperCase().replace(/[^\x00-\x7f]/g, "_")).join(" ");
}
export const contiene = (cols: string[], term: string) => `(${cols.map((c) => `upper(${c}) like ${lit(`%${patron(term)}%`)}`).join(" or ")})`;

export const terminos = (s: string) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 25);
export const codigoUnspsc = (s: string) => s.replace(/^v1\./i, "").replace(/\D/g, "").slice(0, 8);
/** 85000000 busca todo el segmento, 85120000 la familia, 85121800 la clase. */
export const prefijoUnspsc = (s: string) => codigoUnspsc(s).replace(/(00)+$/, "");

/** Hora colombiana sin zona, que es como SECOP publica sus fechas. */
export const hora = (d: Date) => new Date(+d - 5 * 36e5).toISOString().slice(0, 19);

const NO_VIGENTES = ["Borrador", "Cancelado", "En aprobación", "Aprobado", "Seleccionado"];
export const DIAS_HISTORICO = 180;

export function construirWhere(f: Filtros, now = new Date()): string {
  const w: string[] = [];
  const COLS = ["nombre_del_procedimiento", "descripci_n_del_procedimiento"];
  const inc = terminos(f.q);
  const cods = f.unspsc.map(prefijoUnspsc).filter((c) => c.length >= 2);
  // Palabras y códigos se suman: una entidad puede clasificar mal el proceso.
  const quiere = [
    ...inc.map((t) => contiene(COLS, t)),
    ...cods.map((c) => `codigo_principal_de_categoria like ${lit(`V1.${c}%`)}`),
  ];
  if (quiere.length) w.push(`(${quiere.join(" or ")})`);
  for (const t of terminos(f.excluir)) w.push(`not ${contiene(["nombre_del_procedimiento"], t)}`);
  if (f.entidad.trim()) w.push(contiene(["entidad"], f.entidad));
  const mods = MODALIDADES.filter((m) => f.modalidades.includes(m.key));
  if (mods.length) w.push(`(${mods.map((m) => m.where).join(" or ")})`);
  else if (f.ofertables) w.push(`(${MODALIDADES.filter((m) => m.ofertable).map((m) => m.where).join(" or ")})`);
  if (f.departamentos.length) w.push(`departamento_entidad in (${f.departamentos.map(lit).join(",")})`);
  if (f.min != null) w.push(`precio_base >= ${Number(f.min)}`);
  if (f.max != null) w.push(`precio_base <= ${Number(f.max)}`);
  // El portal marca «Abierto» en miles de borradores y contratos sin fecha: solo cuenta lo que tiene un cierre futuro.
  if (f.abiertas) w.push(`estado_de_apertura_del_proceso='Abierto' and fecha_de_recepcion_de > ${lit(hora(now))} and estado_del_procedimiento not in (${NO_VIGENTES.map(lit).join(",")})`);
  // Sin un cierre futuro hay que acotar por fecha: el histórico completo no responde a tiempo.
  const dias = f.publicadoDias ?? (f.abiertas ? null : DIAS_HISTORICO);
  w.push(dias ? `fecha_de_publicacion_del >= ${lit(hora(new Date(+now - dias * 864e5)))}` : "fecha_de_publicacion_del is not null");
  return w.join(" and ");
}

export class SecopError extends Error {}
export async function soda(ds: string, params: Record<string, string>, fresh = false): Promise<any[]> {
  const base = process.env.SODA_BASE || "https://www.datos.gov.co/resource";
  const url = `${base}/${ds}.json?${new URLSearchParams(params)}`;
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.SOCRATA_APP_TOKEN) headers["X-App-Token"] = process.env.SOCRATA_APP_TOKEN;
  let last = "";
  const ini = Date.now();
  for (let i = 0; i < 3; i++) {
    // El portal suele fallar por instantes: se espera un poco, sin pasar del tiempo que alguien aguanta mirando.
    if (i) { if (Date.now() - ini > 14000) break; await new Promise((k) => setTimeout(k, i * 900)); }
    try {
      const r = await fetch(url, {
        headers, signal: AbortSignal.timeout(25000),
        ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 300 } }),
      });
      if (r.ok) return await r.json();
      last = `respuesta ${r.status}`;
      const detalle = (await r.text()).slice(0, 300);
      console.error("[secop]", ds, r.status, detalle);
      if (r.status < 500 && r.status !== 429) break;
    } catch (e) {
      last = e instanceof Error && e.name === "TimeoutError" ? "tardó demasiado en responder" : "no hay conexión";
    }
  }
  throw new SecopError(`El portal de datos del SECOP no respondió (${last}). Intenta de nuevo en unos minutos.`);
}

export const n = (v: any) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
export const s = (v: any) => {
  const t = v == null ? "" : String(v).trim();
  return /^(no definido|no especificado|no adjudicado|n\/a|nd)$/i.test(t) ? "" : t;
};
export const f = (v: any) => (v ? `${String(v).slice(0, 19)}-05:00` : null);
export const link = (v: any) => {
  const u = typeof v === "string" ? v : v?.url;
  return typeof u === "string" && /^https?:\/\//i.test(u) ? u : "";
};

export function mapear(r: any): Proceso {
  return {
    id: s(r.id_del_proceso), ref: s(r.referencia_del_proceso), portafolio: s(r.id_del_portafolio), entidad: s(r.entidad), nit: s(r.nit_entidad),
    depto: s(r.departamento_entidad), ciudad: s(r.ciudad_entidad), orden: s(r.ordenentidad), nombre: s(r.nombre_del_procedimiento),
    descripcion: s(r.descripci_n_del_procedimiento), fase: s(r.fase), estado: s(r.estado_del_procedimiento) || s(r.estado_resumen),
    abierto: norm(s(r.estado_de_apertura_del_proceso)) === "abierto", modalidad: s(r.modalidad_de_contratacion),
    justificacion: s(r.justificaci_n_modalidad_de), tipo: s(r.tipo_de_contrato), precio: n(r.precio_base) || null,
    duracion: n(r.duracion) ? `${r.duracion} ${s(r.unidad_de_duracion)}`.trim() : "",
    publicado: f(r.fecha_de_publicacion_del), actualizado: f(r.fecha_de_ultima_publicaci), cierre: f(r.fecha_de_recepcion_de),
    unspsc: codigoUnspsc(s(r.codigo_principal_de_categoria)), adjudicado: norm(s(r.adjudicado)) === "si",
    proveedor: s(r.nombre_del_proveedor), valorAdjudicado: n(r.valor_total_adjudicacion) || null,
    respuestas: n(r.respuestas_al_procedimiento) ?? 0, visitas: n(r.visualizaciones_del) ?? 0, url: link(r.urlproceso),
  };
}

export const ORDENES: Record<string, { label: string; soql: string }> = {
  recientes: { label: "Publicados recientemente", soql: "fecha_de_publicacion_del desc" },
  cierre: { label: "Cierran primero", soql: "fecha_de_recepcion_de asc" },
  valor: { label: "Mayor valor", soql: "precio_base desc" },
};

/** Un proceso puede aparecer una vez por fase: se conserva la fila más reciente. */
export function unicos(ps: Proceso[]) {
  const m = new Map<string, Proceso>();
  for (const p of ps) {
    if (!p.id) continue;
    const k = p.portafolio || p.id;
    const prev = m.get(k);
    if (!prev || (p.actualizado || p.publicado || "") > (prev.actualizado || prev.publicado || "")) m.set(k, p);
  }
  return [...m.values()];
}

export async function buscar(fil: Filtros, o: { orden?: string; pagina?: number; limite?: number; fresh?: boolean } = {}) {
  const limite = o.limite ?? 20;
  const where = construirWhere(fil);
  const orden = ORDENES[o.orden ?? ""] ?? ORDENES.recientes;
  const extra = o.orden === "cierre" ? " and fecha_de_recepcion_de is not null" : "";
  const rows = await soda(PROCESOS, {
    $where: where + extra, $order: `${orden.soql}, id_del_proceso`, $limit: String(limite), $offset: String(((o.pagina ?? 1) - 1) * limite),
  }, o.fresh);
  return { procesos: unicos(rows.map(mapear)), leidos: rows.length };
}
export async function contar(fil: Filtros) {
  const w = construirWhere(fil);
  const [r] = await soda(PROCESOS, { $select: "count(*) as total,sum(precio_base) as valor", $where: w });
  return { total: n(r?.total) ?? 0, valor: n(r?.valor) ?? 0 };
}
export async function obtener(ids: string[], fresh = false): Promise<Proceso[]> {
  const out: Proceso[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const g = ids.slice(i, i + 50);
    const rows = await soda(PROCESOS, { $where: `id_del_proceso in (${g.map(lit).join(",")})`, $limit: "500" }, fresh);
    const m = new Map<string, Proceso>();
    for (const p of rows.map(mapear)) {
      const prev = m.get(p.id);
      if (!prev || (p.actualizado || "") > (prev.actualizado || "")) m.set(p.id, p);
    }
    out.push(...m.values());
  }
  return out;
}

export interface Archivo { nombre: string; descripcion: string; fecha: string | null; url: string }
export async function archivos(p: Proceso): Promise<Archivo[]> {
  if (!p.portafolio) return [];
  const rows = await soda(ARCHIVOS[p.publicado?.slice(0, 4) ?? ""] ?? ARCHIVOS["2026"], { $where: `proceso=${lit(p.portafolio)}`, $limit: "100", $order: "fecha_carga desc" });
  return rows.map((r) => ({
    nombre: s(r.nombre_archivo), descripcion: s(r.descripci_n), fecha: r.fecha_carga ? String(r.fecha_carga).slice(0, 10) : null,
    url: link(r.url_descarga_documento),
  }));
}

export const mediana = (v: number[]) => {
  if (!v.length) return null;
  const o = [...v].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

const cuartil = (v: number[], p: number) => (v.length ? [...v].sort((a, b) => a - b)[Math.round((v.length - 1) * p)] : null);

/** A qué porcentaje del presupuesto se ha adjudicado en procesos comparables. */
export async function historialPrecios(p: Proceso) {
  const clase = p.unspsc.slice(0, 4);
  if (!clase) return null;
  const desde = hora(new Date(Date.now() - 3 * 365 * 864e5));
  const base = `adjudicado='Si' and fecha_de_publicacion_del >= ${lit(desde)} and precio_base > 0 and valor_total_adjudicacion > 0 and codigo_principal_de_categoria like ${lit(`V1.${clase}%`)} and not ${DIRECTA} and not ${ESPECIAL}`;
  const pedir = (extra: string) => soda(PROCESOS, { $where: base + extra, $order: "fecha_de_publicacion_del desc", $limit: "300" });
  let rows = await pedir(` and nit_entidad=${lit(p.nit)}`), ambito = "esta entidad";
  if (rows.length < 5) { rows = await pedir(` and departamento_entidad=${lit(p.depto)}`); ambito = p.depto; }
  const casos = unicos(rows.map(mapear));
  // Fuera de este rango suelen ser errores de digitación o adjudicaciones parciales por lote.
  const rel = casos.map((c) => (100 * c.valorAdjudicado!) / c.precio!).filter((x) => x >= 30 && x <= 105);
  const prov = new Map<string, number>();
  for (const c of casos) if (c.proveedor) prov.set(c.proveedor, (prov.get(c.proveedor) ?? 0) + 1);
  return {
    ambito, total: casos.length, casos: rel.length, mediana: mediana(rel), bajo: cuartil(rel, 0.25), alto: cuartil(rel, 0.75), ofertas: mediana(casos.map((c) => c.respuestas).filter((x) => x > 0)),
    proveedores: [...prov].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nombre, veces]) => ({ nombre, veces })),
  };
}

export interface Mercado {
  total: number; valor: number; promedio: number;
  proveedores: { nombre: string; contratos: number; valor: number }[];
  entidades: { nombre: string; contratos: number; valor: number }[];
  recientes: { entidad: string; proveedor: string; objeto: string; valor: number; fecha: string | null; url: string }[];
}
const TILDES = new Map("auditoría médica médico médicas médicos clínico clínica clínicos clínicas público pública públicos públicas enfermería asesoría consultoría interventoría tecnología tecnológico biomédico biomédicos quirúrgico diagnóstico diagnósticos odontología odontológico radiología imágenes análisis exámenes técnico técnica logístico logística estratégica estratégicas electrónica informática cafetería papelería vehículos farmacéutico psicología fisioterapia oncología".split(" ").map((w) => [norm(w), w]));
/** El índice del portal distingue tildes: se consulta la frase con tildes y sin ellas. */
export function conTildes(t: string) {
  return norm(t).split(/\s+/).map((w) => TILDES.get(w) ?? w.replace(/cion$/, "ción").replace(/sion$/, "sión")).join(" ");
}
export async function mercado(o: { q: string; depto: string; proveedor: string; anio: number }): Promise<Mercado> {
  const w = [`fecha_de_firma >= '${o.anio}-01-01T00:00:00' and fecha_de_firma < '${o.anio + 1}-01-01T00:00:00'`, "valor_del_contrato > 0"];
  if (o.depto) w.push(`departamento=${lit(o.depto)}`);
  const frase = norm((terminos(o.q)[0] ?? "").replace(/["%_\\]/g, " ")).replace(/\s+/g, " ").trim(), prov = o.proveedor.replace(/["%_\\]/g, " ").trim();
  if (prov) w.push(contiene(["proveedor_adjudicado"], prov));
  const con = conTildes(frase), marcadas = con.split(" ").filter((x) => x !== norm(x));
  const consultas = [{ q: [con, prov].filter(Boolean).join(" "), w: w.join(" and ") }];
  // La segunda consulta excluye lo que ya trajo la primera, para no sumar dos veces.
  if (marcadas.length) consultas.push({ q: [frase, prov].filter(Boolean).join(" "), w: [...w, `not (${marcadas.map((x) => `upper(descripcion_del_proceso) like ${lit(`%${x.toUpperCase()}%`)}`).join(" and ")})`].join(" and ") });
  const pedir = async (p: Record<string, string>) => (await Promise.all(consultas.map((c) => soda(CONTRATOS, { ...p, $where: c.w, $q: c.q })))).flat();
  const [tot, prv, ent, rec] = await Promise.all([
    pedir({ $select: "count(*) as c,sum(valor_del_contrato) as v" }),
    pedir({ $select: "proveedor_adjudicado as k,count(*) as c,sum(valor_del_contrato) as v", $group: "k", $order: "v desc", $limit: "60" }),
    pedir({ $select: "nombre_entidad as k,count(*) as c,sum(valor_del_contrato) as v", $group: "k", $order: "v desc", $limit: "60" }),
    pedir({ $select: "nombre_entidad,proveedor_adjudicado,descripcion_del_proceso,valor_del_contrato,fecha_de_firma,urlproceso", $order: "fecha_de_firma desc", $limit: "15" }),
  ]);
  const juntar = (rows: any[]) => {
    const m = new Map<string, { nombre: string; contratos: number; valor: number }>();
    for (const r of rows) {
      const nombre = s(r.k) || "Sin nombre publicado", x = m.get(nombre) ?? { nombre, contratos: 0, valor: 0 };
      x.contratos += n(r.c) ?? 0; x.valor += n(r.v) ?? 0; m.set(nombre, x);
    }
    return [...m.values()].sort((a, b) => b.valor - a.valor).slice(0, 10);
  };
  const total = tot.reduce((a, r) => a + (n(r.c) ?? 0), 0), valor = tot.reduce((a, r) => a + (n(r.v) ?? 0), 0);
  return {
    total, valor, promedio: total ? valor / total : 0, proveedores: juntar(prv), entidades: juntar(ent),
    recientes: rec.sort((a, b) => String(b.fecha_de_firma).localeCompare(String(a.fecha_de_firma))).slice(0, 15).map((r) => ({ entidad: s(r.nombre_entidad), proveedor: s(r.proveedor_adjudicado), objeto: s(r.descripcion_del_proceso), valor: n(r.valor_del_contrato) ?? 0, fecha: r.fecha_de_firma ? String(r.fecha_de_firma).slice(0, 10) : null, url: link(r.urlproceso) })),
  };
}

/** Lee y escribe los filtros en la dirección de la página. */
export function filtrosDeParams(p: Record<string, string | string[] | undefined>): Filtros {
  const uno = (k: string) => (Array.isArray(p[k]) ? p[k]![0] : (p[k] as string)) || "";
  const varios = (k: string) => (p[k] == null ? [] : Array.isArray(p[k]) ? (p[k] as string[]) : [p[k] as string]).filter(Boolean);
  const plata = (k: string) => { const t = uno(k).replace(/\D/g, ""); return t ? Number(t) : null; };
  return {
    q: uno("q").slice(0, 600), excluir: uno("excluir").slice(0, 300), entidad: uno("entidad").slice(0, 120),
    modalidades: varios("modalidad").filter((m) => MODALIDADES.some((x) => x.key === m)),
    departamentos: varios("depto").filter((d) => DEPARTAMENTOS.includes(d)),
    unspsc: terminos(uno("unspsc")).map(codigoUnspsc).filter((c) => c.length >= 2),
    min: plata("min"), max: plata("max"), abiertas: uno("cerradas") !== "1", ofertables: uno("todas") !== "1",
    publicadoDias: Number(uno("dias")) || null,
  };
}
export function paramsDeFiltros(f: Filtros): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.excluir) p.set("excluir", f.excluir);
  if (f.entidad) p.set("entidad", f.entidad);
  f.modalidades.forEach((m) => p.append("modalidad", m));
  f.departamentos.forEach((d) => p.append("depto", d));
  if (f.unspsc.length) p.set("unspsc", f.unspsc.join(", "));
  if (f.min != null) p.set("min", String(f.min));
  if (f.max != null) p.set("max", String(f.max));
  if (!f.abiertas) p.set("cerradas", "1");
  if (!f.ofertables) p.set("todas", "1");
  if (f.publicadoDias) p.set("dias", String(f.publicadoDias));
  return p;
}
