import { daysUntil } from "./format";

export interface Plan { key: string; nombre: string; precio: number; para: string; alertas: number; postulaciones: number; empresas: number; usuarios: number; mercado: boolean; firma: boolean; ia: boolean; competidores: number; destacado?: boolean }
/** Precios y límites: se cambian solo aquí y se actualizan en la página de ventas y en la plataforma. */
export const PLANES: Plan[] = [
  { key: "esencial", nombre: "Esencial", precio: 85000, para: "Para empezar a venderle al Estado", alertas: 3, postulaciones: 3, empresas: 1, usuarios: 1, mercado: false, firma: false, ia: false, competidores: 0 },
  { key: "profesional", nombre: "Profesional", precio: 130000, para: "Para empresas que se presentan cada mes", alertas: 15, postulaciones: Infinity, empresas: 1, usuarios: 5, mercado: true, firma: true, ia: true, competidores: 10, destacado: true },
  { key: "agencia", nombre: "Agencia", precio: 180000, para: "Para asesores y grupos con varias empresas", alertas: Infinity, postulaciones: Infinity, empresas: 5, usuarios: 15, mercado: true, firma: true, ia: true, competidores: Infinity },
];
export interface Ventas { empresa: string; nit: string; email: string; whatsapp: string; llave?: string; titular?: string }
type C = { plan?: string | null; paid_until?: string | null };
/** Sin plan = empresa propia de la plataforma, sin límites. */
export const planDe = (c: C) => PLANES.find((p) => p.key === c.plan);
export const limite = (c: C, k: "alertas" | "postulaciones" | "competidores") => planDe(c)?.[k] ?? Infinity;
export const tieneMercado = (c: C) => planDe(c)?.mercado ?? true;
export const tieneFirma = (c: C) => planDe(c)?.firma ?? true;
export const tieneIA = (c: C) => planDe(c)?.ia ?? true;
export const DIAS_GRACIA = 3;
export const vencido = (c: C, now = new Date()) => !!planDe(c) && !!c.paid_until && daysUntil(c.paid_until, now)! < -DIAS_GRACIA;

const cant = (n: number, uno: string, v: string) => (n === Infinity ? `${v[0].toUpperCase()}${v.slice(1)} sin límite` : `${n} ${n === 1 ? uno : v}`);
/** Lo que trae cada plan, para la página de ventas y Ajustes. */
export const incluye = (p: Plan): { ok: boolean; t: string }[] => [
  { ok: true, t: cant(p.alertas, "alerta", "alertas") }, { ok: true, t: cant(p.postulaciones, "postulación activa", "postulaciones activas") },
  { ok: true, t: cant(p.empresas, "empresa", "empresas") }, { ok: true, t: cant(p.usuarios, "usuario", "usuarios") },
  { ok: true, t: "19 plantillas en Word y PDF" }, { ok: true, t: "Archivo con avisos de vencimiento" }, { ok: true, t: "Expediente completo en ZIP" },
  { ok: p.ia, t: "Pliegos leídos con IA" }, { ok: p.firma, t: "Firma con el dedo" }, { ok: p.mercado, t: "Mercado: precios y compradores" }, { ok: p.mercado, t: "Contratos por vencer" },
  { ok: p.competidores > 0, t: p.competidores === Infinity ? "Competidores vigilados sin límite" : p.competidores ? `${p.competidores} competidores vigilados` : "Competidores vigilados" },
];
