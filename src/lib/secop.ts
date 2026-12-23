import { norm } from "./format";

/** Conjuntos oficiales de Colombia Compra Eficiente en datos.gov.co */
const PROCESOS = "p6dx-8zbt";
const CONTRATOS = "jbjy-vk9h";
const ARCHIVOS = "dmgg-8hin";

export interface Proceso {
  id: string; ref: string; portafolio: string; entidad: string; nit: string; depto: string; ciudad: string; orden: string;
  nombre: string; descripcion: string; fase: string; estado: string; abierto: boolean; modalidad: string; justificacion: string;
  tipo: string; precio: number | null; duracion: string; publicado: string | null; actualizado: string | null; cierre: string | null;
  unspsc: string; adjudicado: boolean; proveedor: string; valorAdjudicado: number | null; respuestas: number; visitas: number; url: string;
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
/** Las palabras se comparan con y sin tildes; los comodines del usuario se eliminan. */
export function variantes(term: string): string[] {
  const t = term.replace(/[%_\\]/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
  const flat = norm(t).toUpperCase();
  return [...new Set([t, flat])].filter(Boolean);
}
const contiene = (cols: string[], term: string) =>
  `(${variantes(term).flatMap((v) => cols.map((c) => `upper(${c}) like ${lit(`%${v}%`)}`)).join(" or ")})`;

export const terminos = (s: string) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 25);
export const codigoUnspsc = (s: string) => s.replace(/^v1\./i, "").replace(/\D/g, "").slice(0, 8);
/** 85000000 busca todo el segmento, 85120000 la familia, 85121800 la clase. */
export const prefijoUnspsc = (s: string) => codigoUnspsc(s).replace(/(00)+$/, "");

/** Hora colombiana sin zona, que es como SECOP publica sus fechas. */
const hora = (d: Date) => new Date(+d - 5 * 36e5).toISOString().slice(0, 19);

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
  else if (f.ofertables) w.push(`not ${DIRECTA} and not ${ESPECIAL}`);
  if (f.departamentos.length) w.push(`departamento_entidad in (${f.departamentos.map(lit).join(",")})`);
  if (f.min != null) w.push(`precio_base >= ${Number(f.min)}`);
  if (f.max != null) w.push(`precio_base <= ${Number(f.max)}`);
  if (f.abiertas)
    w.push(`estado_de_apertura_del_proceso='Abierto' and (fecha_de_recepcion_de is null or fecha_de_recepcion_de > ${lit(hora(now))})`);
  if (f.publicadoDias) w.push(`fecha_de_publicacion_del >= ${lit(hora(new Date(+now - f.publicadoDias * 864e5)))}`);
  return w.join(" and ");
}

export class SecopError extends Error {}
async function soda(ds: string, params: Record<string, string>, fresh = false): Promise<any[]> {
  const base = process.env.SODA_BASE || "https://www.datos.gov.co/resource";
  const url = `${base}/${ds}.json?${new URLSearchParams(params)}`;
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.SOCRATA_APP_TOKEN) headers["X-App-Token"] = process.env.SOCRATA_APP_TOKEN;
  let last = "";
  for (let i = 0; i < 2; i++) {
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

const n = (v: any) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const s = (v: any) => {
  const t = v == null ? "" : String(v).trim();
  return /^(no definido|no adjudicado|n\/a|nd)$/i.test(t) ? "" : t;
};
const f = (v: any) => (v ? `${String(v).slice(0, 19)}-05:00` : null);
const link = (v: any) => {
  const u = typeof v === "string" ? v : v?.url;
  return typeof u === "string" && /^https?:\/\//i.test(u) ? u : "";
};

export function mapear(r: any): Proceso {
  return {
    id: s(r.id_del_proceso), ref: s(r.referencia_del_proceso), portafolio: s(r.id_del_portafolio), entidad: s(r.entidad), nit: s(r.nit_entidad),
    depto: s(r.departamento_entidad), ciudad: s(r.ciudad_entidad), orden: s(r.ordenentidad), nombre: s(r.nombre_del_procedimiento),
    descripcion: s(r.descripci_n_del_procedimiento), fase: s(r.fase), estado: s(r.estado_del_procedimiento) || s(r.estado_resumen),
    abierto: norm(s(r.estado_de_apertura_del_proceso)) === "abierto", modalidad: s(r.modalidad_de_contratacion),
    justificacion: s(r.justificaci_n_modalidad_de), tipo: s(r.tipo_de_contrato), precio: n(r.precio_base),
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
  const extra = o.orden === "cierre" ? `${where ? " and " : ""}fecha_de_recepcion_de is not null` : "";
  const w: Record<string, string> = where || extra ? { $where: where + extra } : {};
  const rows = await soda(PROCESOS, {
    ...w, $order: `${orden.soql}, id_del_proceso`, $limit: String(limite), $offset: String(((o.pagina ?? 1) - 1) * limite),
  }, o.fresh);
  return { procesos: unicos(rows.map(mapear)), leidos: rows.length };
}
export async function contar(fil: Filtros) {
  const w = construirWhere(fil);
  const [r] = await soda(PROCESOS, { $select: "count(*) as total,sum(precio_base) as valor", ...(w ? { $where: w } : {}) });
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
  const rows = await soda(ARCHIVOS, { $where: `proceso=${lit(p.portafolio)}`, $limit: "100", $order: "fecha_carga desc" });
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

/** A qué porcentaje del presupuesto se ha adjudicado en procesos comparables. */
export async function historialPrecios(p: Proceso) {
  const clase = p.unspsc.slice(0, 4);
  if (!clase) return null;
  const base = `adjudicado='Si' and precio_base > 0 and valor_total_adjudicacion > 0 and codigo_principal_de_categoria like ${lit(`V1.${clase}%`)} and not ${DIRECTA} and not ${ESPECIAL}`;
  const pedir = (extra: string) => soda(PROCESOS, { $where: base + extra, $order: "fecha_de_publicacion_del desc", $limit: "300" });
  let rows = await pedir(` and nit_entidad=${lit(p.nit)}`), ambito = "esta entidad";
  if (rows.length < 5) { rows = await pedir(` and departamento_entidad=${lit(p.depto)}`); ambito = p.depto; }
  const casos = unicos(rows.map(mapear));
  // Fuera de este rango suelen ser errores de digitación o adjudicaciones parciales por lote.
  const rel = casos.map((c) => (100 * c.valorAdjudicado!) / c.precio!).filter((x) => x >= 30 && x <= 105);
  const prov = new Map<string, number>();
  for (const c of casos) if (c.proveedor) prov.set(c.proveedor, (prov.get(c.proveedor) ?? 0) + 1);
  return {
    ambito, casos: rel.length, mediana: mediana(rel), ofertas: mediana(casos.map((c) => c.respuestas).filter((x) => x > 0)),
    proveedores: [...prov].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nombre, veces]) => ({ nombre, veces })),
  };
}

export interface Mercado {
  total: number; valor: number; promedio: number;
  proveedores: { nombre: string; doc: string; contratos: number; valor: number }[];
  entidades: { nombre: string; contratos: number; valor: number }[];
  recientes: { entidad: string; proveedor: string; objeto: string; valor: number; fecha: string | null; url: string }[];
}
export async function mercado(o: { q: string; depto: string; proveedor: string; anio: number }): Promise<Mercado> {
  const w = [`fecha_de_firma >= '${o.anio}-01-01T00:00:00' and fecha_de_firma < '${o.anio + 1}-01-01T00:00:00'`, "valor_del_contrato > 0"];
  const t = terminos(o.q);
  if (t.length) w.push(`(${t.map((x) => contiene(["descripcion_del_proceso"], x)).join(" or ")})`);
  if (o.depto) w.push(`departamento=${lit(o.depto)}`);
  if (o.proveedor.trim()) w.push(contiene(["proveedor_adjudicado"], o.proveedor));
  const $where = w.join(" and ");
  const [tot, prov, ent, rec] = await Promise.all([
    soda(CONTRATOS, { $select: "count(*) as c,sum(valor_del_contrato) as v", $where }),
    soda(CONTRATOS, { $select: "proveedor_adjudicado,documento_proveedor,count(*) as c,sum(valor_del_contrato) as v", $where, $group: "proveedor_adjudicado,documento_proveedor", $order: "v desc", $limit: "10" }),
    soda(CONTRATOS, { $select: "nombre_entidad,count(*) as c,sum(valor_del_contrato) as v", $where, $group: "nombre_entidad", $order: "v desc", $limit: "10" }),
    soda(CONTRATOS, { $select: "nombre_entidad,proveedor_adjudicado,descripcion_del_proceso,valor_del_contrato,fecha_de_firma,urlproceso", $where, $order: "fecha_de_firma desc", $limit: "15" }),
  ]);
  const total = n(tot[0]?.c) ?? 0, valor = n(tot[0]?.v) ?? 0;
  return {
    total, valor, promedio: total ? valor / total : 0,
    proveedores: prov.map((r) => ({ nombre: s(r.proveedor_adjudicado) || "Sin nombre", doc: s(r.documento_proveedor), contratos: n(r.c) ?? 0, valor: n(r.v) ?? 0 })),
    entidades: ent.map((r) => ({ nombre: s(r.nombre_entidad), contratos: n(r.c) ?? 0, valor: n(r.v) ?? 0 })),
    recientes: rec.map((r) => ({ entidad: s(r.nombre_entidad), proveedor: s(r.proveedor_adjudicado), objeto: s(r.descripcion_del_proceso), valor: n(r.valor_del_contrato) ?? 0, fecha: r.fecha_de_firma ? String(r.fecha_de_firma).slice(0, 10) : null, url: link(r.urlproceso) })),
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
