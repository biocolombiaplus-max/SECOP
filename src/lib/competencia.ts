import { CONTRATOS, contiene, f, hora, link, lit, n, s, soda, terminos } from "./secop";

export interface Contrato { id: string; entidad: string; nit: string; proveedor: string; objeto: string; valor: number; firma: string | null; fin: string | null; depto: string; prorrogable: boolean; url: string }
const CAMPOS = "id_contrato,nombre_entidad,departamento,documento_proveedor,proveedor_adjudicado,objeto_del_contrato,descripcion_del_proceso,valor_del_contrato,fecha_de_firma,fecha_de_fin_del_contrato,el_contrato_puede_ser_prorrogado,urlproceso";
// El portal separa con «;» lo que la entidad escribió con comas.
const contrato = (r: any): Contrato => ({
  id: s(r.id_contrato), entidad: s(r.nombre_entidad).replace(/[*/.\s]+$/, ""), nit: s(r.documento_proveedor), proveedor: s(r.proveedor_adjudicado), objeto: (s(r.objeto_del_contrato) || s(r.descripcion_del_proceso)).replace(/;/g, ","),
  valor: n(r.valor_del_contrato) ?? 0, firma: f(r.fecha_de_firma), fin: f(r.fecha_de_fin_del_contrato), depto: s(r.departamento), prorrogable: s(r.el_contrato_puede_ser_prorrogado) === "Si", url: link(r.urlproceso),
});
/** Solo contratos con empresas: los de personas naturales no son una compra que se vuelva a abrir. */
const EMPRESA = "tipodocproveedor='NIT'";
/** Al inicio del día: con la hora exacta, cada consulta sería distinta y ninguna se podría reutilizar. */
const dia = (d: Date) => `${hora(d).slice(0, 10)}T00:00:00`;
export const MESES_VENCE = [1, 3, 6, 12];
export interface FiltroVence { q: string; depto: string; meses: number; min: number | null }

/** Contratos vigentes que terminan pronto: si la entidad sigue necesitando lo mismo, tendrá que volver a comprar. */
export async function porVencer(o: FiltroVence, pagina = 1, ahora = new Date()) {
  const fin = new Date(ahora); fin.setUTCMonth(fin.getUTCMonth() + o.meses);
  const w = [`fecha_de_fin_del_contrato between ${lit(dia(ahora))} and ${lit(dia(fin))}`, "estado_contrato in ('En ejecución','Modificado','Aprobado','Prorrogado','Cedido','Activo')", EMPRESA, `valor_del_contrato > ${Math.max(0, Number(o.min) || 0)}`];
  const ts = terminos(o.q); if (ts.length) w.push(`(${ts.map((t) => contiene(["objeto_del_contrato"], t)).join(" or ")})`);
  if (o.depto) w.push(`departamento=${lit(o.depto)}`);
  const $where = w.join(" and ");
  const [t, rs] = await Promise.all([soda(CONTRATOS, { $select: "count(*) as c,sum(valor_del_contrato) as v", $where }), soda(CONTRATOS, { $select: CAMPOS, $where, $order: "fecha_de_fin_del_contrato,id_contrato", $limit: "20", $offset: String((pagina - 1) * 20) })]);
  return { total: n(t[0]?.c) ?? 0, valor: n(t[0]?.v) ?? 0, contratos: rs.map(contrato) };
}

export interface Proveedor { nit: string; nombre: string; contratos: number; valor: number }
const GRUPO = { $select: "documento_proveedor as nit,max(proveedor_adjudicado) as nombre,count(*) as c,sum(valor_del_contrato) as v", $group: "documento_proveedor" };
const proveedor = (r: any): Proveedor => ({ nit: s(r.nit), nombre: s(r.nombre) || `NIT ${s(r.nit)}`, contratos: n(r.c) ?? 0, valor: n(r.v) ?? 0 });
const haceUnAnio = () => lit(dia(new Date(Date.now() - 365 * 864e5)));
/** Busca empresas por nombre o NIT, o las que más venden algo, en el último año. */
export async function proveedores(o: { nombre?: string; vende?: string }): Promise<Proveedor[]> {
  // El NIT se guarda sin puntos ni dígito de verificación.
  const nit = /^[\d.\s]{6,}(-\d)?$/.test(o.nombre ?? "") ? o.nombre!.replace(/-\d$/, "").replace(/\D/g, "").slice(0, 9) : "";
  const w = [EMPRESA, nit ? `documento_proveedor=${lit(nit)}` : `fecha_de_firma > ${haceUnAnio()}`];
  if (o.nombre && !nit) w.push(contiene(["proveedor_adjudicado"], o.nombre));
  if (o.vende) w.push(contiene(["objeto_del_contrato"], o.vende));
  return (await soda(CONTRATOS, { ...GRUPO, $where: w.join(" and "), $order: "v desc", $limit: "8" })).map(proveedor).filter((p) => p.nit);
}
export const nitValido = (x: string) => /^[A-Za-z0-9-]{4,20}$/.test(x);
const lista = (nits: string[]) => `documento_proveedor in (${nits.filter(nitValido).map(lit).join(",")})`;
export async function resumen(nits: string[]): Promise<Map<string, Proveedor>> {
  if (!nits.length) return new Map();
  return new Map((await soda(CONTRATOS, { ...GRUPO, $where: `${lista(nits)} and fecha_de_firma > ${haceUnAnio()}`, $limit: "500" })).map(proveedor).map((p) => [p.nit, p]));
}
/** Contratos firmados desde una fecha (AAAA-MM-DD) por esas empresas, del más nuevo al más viejo. */
export async function firmados(nits: string[], desde: string, limite = 40, fresh = false): Promise<Contrato[]> {
  if (!nits.length) return [];
  return (await soda(CONTRATOS, { $select: CAMPOS, $where: `${lista(nits)} and fecha_de_firma >= ${lit(`${desde}T00:00:00`)}`, $order: "fecha_de_firma desc", $limit: String(limite) }, fresh)).map(contrato);
}
