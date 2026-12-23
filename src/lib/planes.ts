import { daysUntil } from "./format";

export interface Plan { key: string; nombre: string; precio: number; para: string; alertas: number; postulaciones: number; empresas: number; usuarios: number; mercado: boolean; destacado?: boolean }
/** Precios y límites: se cambian solo aquí y se actualizan en la página de ventas y en la plataforma. */
export const PLANES: Plan[] = [
  { key: "esencial", nombre: "Esencial", precio: 39900, para: "Para empezar a venderle al Estado", alertas: 3, postulaciones: 3, empresas: 1, usuarios: 1, mercado: false },
  { key: "profesional", nombre: "Profesional", precio: 79900, para: "Para empresas que se presentan cada mes", alertas: 15, postulaciones: Infinity, empresas: 1, usuarios: 5, mercado: true, destacado: true },
  { key: "agencia", nombre: "Agencia", precio: 139900, para: "Para asesores y grupos con varias empresas", alertas: Infinity, postulaciones: Infinity, empresas: 5, usuarios: 15, mercado: true },
];
export interface Ventas { empresa: string; nit: string; email: string; whatsapp: string; llave?: string; titular?: string }
type C = { plan?: string | null; paid_until?: string | null };
/** Sin plan = empresa propia de la plataforma, sin límites. */
export const planDe = (c: C) => PLANES.find((p) => p.key === c.plan);
export const limite = (c: C, k: "alertas" | "postulaciones") => planDe(c)?.[k] ?? Infinity;
export const tieneMercado = (c: C) => planDe(c)?.mercado ?? true;
export const DIAS_GRACIA = 3;
export const vencido = (c: C, now = new Date()) => !!planDe(c) && !!c.paid_until && daysUntil(c.paid_until, now)! < -DIAS_GRACIA;
