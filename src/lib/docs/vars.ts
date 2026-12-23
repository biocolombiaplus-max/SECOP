import { longDate, money, date } from "../format";
import { pesosEnLetras } from "./letras";
import type { Proceso } from "../secop";

export interface Campo { key: string; label: string; ph?: string; tipo?: "email" | "date" | "area" | "select"; ops?: string[]; req?: boolean; ayuda?: string }
export const SECCIONES: { id: string; titulo: string; texto: string; campos: Campo[] }[] = [
  { id: "empresa", titulo: "Datos de la empresa", texto: "Aparecen en el encabezado y en el cuerpo de todos los documentos.", campos: [
    { key: "tipo_persona", label: "Tipo de proponente", tipo: "select", ops: ["Persona jurídica", "Persona natural"], req: true },
    { key: "direccion", label: "Dirección", ph: "Calle 100 # 15-20, oficina 301", req: true },
    { key: "ciudad", label: "Ciudad", ph: "Bogotá D.C.", req: true },
    { key: "telefono", label: "Teléfono", ph: "300 123 4567", req: true },
    { key: "email", label: "Correo de notificaciones", tipo: "email", ph: "licitaciones@tuempresa.com", req: true },
    { key: "web", label: "Página web", ph: "www.tuempresa.com" },
    { key: "matricula", label: "Matrícula mercantil", ph: "01234567" },
    { key: "camara", label: "Cámara de comercio", ph: "Bogotá" },
    { key: "tamano", label: "Tamaño empresarial", tipo: "select", ops: ["Microempresa", "Pequeña empresa", "Mediana empresa", "Gran empresa"], req: true },
    { key: "objeto_social", label: "Objeto social resumido", tipo: "area", ph: "Prestación de servicios de…" },
    { key: "habilitacion", label: "Código de habilitación REPS (salud)", ph: "Solo si prestas servicios de salud" },
  ] },
  { id: "representante", titulo: "Representante legal", texto: "Es quien firma las cartas y certificaciones.", campos: [
    { key: "rep_nombre", label: "Nombre completo", req: true },
    { key: "rep_tipo_doc", label: "Tipo de documento", tipo: "select", ops: ["Cédula de ciudadanía", "Cédula de extranjería", "Pasaporte"], req: true },
    { key: "rep_doc", label: "Número de documento", req: true },
    { key: "rep_expedicion", label: "Lugar de expedición", ph: "Medellín", req: true },
    { key: "rep_cargo", label: "Cargo", ph: "Representante legal", req: true },
    { key: "rep_suplente", label: "Suplente (opcional)" },
  ] },
  { id: "contador", titulo: "Contador y revisor fiscal", texto: "Para los estados financieros y la certificación de aportes.", campos: [
    { key: "contador_nombre", label: "Contador" }, { key: "contador_tp", label: "Tarjeta profesional del contador", ph: "123456-T" },
    { key: "revisor_nombre", label: "Revisor fiscal (si aplica)" }, { key: "revisor_tp", label: "Tarjeta profesional del revisor" },
  ] },
  { id: "banco", titulo: "Cuenta bancaria", texto: "Para la oferta económica y los pagos.", campos: [
    { key: "banco", label: "Banco", ph: "Bancolombia" }, { key: "cuenta_tipo", label: "Tipo de cuenta", tipo: "select", ops: ["Ahorros", "Corriente"] },
    { key: "cuenta_numero", label: "Número de cuenta" },
  ] },
  { id: "avisos", titulo: "Avisos por correo", texto: "Quién recibe cierres próximos, cambios en procesos y vencimientos.", campos: [
    { key: "correos_alertas", label: "Correos separados por coma", ph: "gerencia@empresa.com, juridica@empresa.com", ayuda: "Si lo dejas vacío, llegan a los administradores." },
  ] },
];
export const CAMPOS = SECCIONES.flatMap((s) => s.campos);

export interface CompanyRow {
  id: string; name: string; nit: string; data: Record<string, string>; logo_file: string | null;
  keywords: string[]; unspsc: string[]; departments: string[]; min_value: number | null; max_value: number | null;
  plan?: string | null; paid_until?: string | null; demo?: boolean;
}
export interface Exp { client: string; contract_no: string; object: string; value: number; start_date: string | null; end_date: string | null; unspsc: string[] }
export interface Linea { descripcion: string; unidad: string; cantidad: number; precio: number; iva: number }
export interface BidRow { data: Proceso; offer_value: number | null; lines: Linea[] }

export function totales(l: Linea[]) {
  const subtotal = l.reduce((a, x) => a + Math.round(x.cantidad * x.precio), 0);
  const iva = l.reduce((a, x) => a + Math.round((Math.round(x.cantidad * x.precio) * x.iva) / 100), 0);
  return { subtotal, iva, total: subtotal + iva };
}
const cell = (s: unknown) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const row = (...c: unknown[]) => `| ${c.map(cell).join(" | ")} |`;

/** Nombre visible de cada variable: sirve de ayuda y de texto cuando falta el dato. */
export const VARIABLES: Record<string, string> = {
  fecha: "Fecha de hoy", empresa: "Razón social", nit: "NIT",
  ...Object.fromEntries(CAMPOS.filter((c) => c.key !== "correos_alertas").map((c) => [c.key, c.label])),
  proceso_numero: "Número del proceso", proceso_objeto: "Objeto del proceso", entidad: "Entidad contratante", entidad_nit: "NIT de la entidad",
  entidad_ciudad: "Ciudad de la entidad", modalidad: "Modalidad de contratación", fecha_cierre: "Fecha de cierre", presupuesto: "Presupuesto oficial",
  valor_oferta: "Valor de la oferta", valor_oferta_letras: "Valor de la oferta en letras",
  tabla_economica: "Tabla con los ítems de tu oferta", tabla_experiencia: "Tabla con tus contratos", tabla_indicadores: "Tabla con tus indicadores",
};

export function valores(c: CompanyRow, exps: Exp[], b?: BidRow | null, smmlv?: number): Record<string, string> {
  const v: Record<string, string> = { fecha: longDate(), empresa: c.name, nit: c.nit };
  for (const f of CAMPOS) v[f.key] = c.data[f.key] || "";
  if (b) {
    const p = b.data, t = totales(b.lines), total = b.lines.length ? t.total : b.offer_value;
    Object.assign(v, {
      proceso_numero: p.ref || p.id, proceso_objeto: p.descripcion || p.nombre, entidad: p.entidad, entidad_nit: p.nit,
      entidad_ciudad: p.ciudad, modalidad: p.modalidad, fecha_cierre: p.cierre ? date(p.cierre, true) : "",
      presupuesto: p.precio ? money(p.precio) : "", valor_oferta: total ? money(total) : "", valor_oferta_letras: total ? pesosEnLetras(total) : "",
    });
    if (b.lines.length)
      v.tabla_economica = [
        row("**Ítem**", "**Descripción**", "**Unidad**", "**Cantidad**", "**Valor unitario**", "**IVA**", "**Subtotal**"),
        ...b.lines.map((l, i) => row(i + 1, l.descripcion, l.unidad, l.cantidad.toLocaleString("es-CO"), money(l.precio), `${l.iva} %`, money(Math.round(l.cantidad * l.precio)))),
        row("", "", "", "", "", "**Subtotal**", money(t.subtotal)), row("", "", "", "", "", "**IVA**", money(t.iva)),
        row("", "", "", "", "", "**Total**", `**${money(t.total)}**`),
      ].join("\n");
  }
  if (exps.length)
    v.tabla_experiencia = [
      row("**N.º**", "**Contratante**", "**Contrato**", "**Objeto**", "**Inicio y fin**", `**Valor${smmlv ? " (SMMLV)" : ""}**`),
      ...exps.map((e, i) => row(i + 1, e.client, e.contract_no, e.object, `${e.start_date || "Sin fecha"} a ${e.end_date || "en ejecución"}`,
        `${money(e.value)}${smmlv ? ` (${(e.value / smmlv).toLocaleString("es-CO", { maximumFractionDigits: 1 })})` : ""}`)),
    ].join("\n");
  const ind: [string, string, string][] = [["liquidez", "Índice de liquidez", ""], ["endeudamiento", "Nivel de endeudamiento", " %"], ["cobertura", "Razón de cobertura de intereses", ""],
    ["roe", "Rentabilidad del patrimonio", " %"], ["roa", "Rentabilidad del activo", " %"], ["capital", "Capital de trabajo", "$"]];
  const hay = ind.filter(([k]) => c.data[`ind_${k}`]);
  if (hay.length)
    v.tabla_indicadores = [row("**Indicador**", "**Valor del proponente**"), ...hay.map(([k, l, s]) => {
      const n = Number(c.data[`ind_${k}`]);
      return row(l, s === "$" ? money(n) : n.toLocaleString("es-CO") + s);
    })].join("\n");
  return v;
}
export function rellenar(body: string, v: Record<string, string>) {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, k: string) => v[k.toLowerCase()] || `[COMPLETAR: ${VARIABLES[k.toLowerCase()] ?? k}]`);
}
export function avance(c: CompanyRow, conExperiencia: boolean) {
  const faltan = CAMPOS.filter((f) => f.req && !c.data[f.key]).map((f) => f.label);
  if (!c.nit) faltan.unshift("NIT");
  if (!c.logo_file) faltan.push("Logo");
  if (!c.keywords.length && !c.unspsc.length) faltan.push("Palabras clave o códigos UNSPSC");
  if (!conExperiencia) faltan.push("Al menos un contrato de experiencia");
  const total = CAMPOS.filter((f) => f.req).length + 4;
  return { pct: Math.round((100 * (total - faltan.length)) / total), faltan };
}
