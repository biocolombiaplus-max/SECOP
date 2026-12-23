import { moneyShort, norm } from "./format";
import { esOfertable, prefijoUnspsc, type Proceso } from "./secop";

export interface Criterios { keywords: string[]; unspsc: string[]; departments: string[]; min_value: number | null; max_value: number | null }
export interface Afinidad { score: number | null; razones: { ok: boolean; texto: string }[] }

/** Puntaje 0-100 y explicable. Solo cuentan los criterios que la empresa configuró. */
export function afinidad(p: Proceso, c: Criterios): Afinidad {
  const r: Afinidad["razones"] = [];
  let puntos = 0, total = 0;
  const suma = (peso: number, ok: boolean, si: string, no: string) => {
    total += peso;
    if (ok) puntos += peso;
    r.push({ ok, texto: ok ? si : no });
  };
  const texto = norm(`${p.nombre} ${p.descripcion}`);
  if (c.keywords.length) {
    const hay = c.keywords.filter((k) => texto.includes(norm(k)));
    suma(45, hay.length > 0, `El objeto menciona ${hay.slice(0, 3).join(", ")}`, "El objeto no menciona tus palabras clave");
  }
  const cods = c.unspsc.map(prefijoUnspsc).filter((x) => x.length >= 2);
  // Las páginas oficiales no clasifican sus avisos: no se castiga lo que la fuente no trae.
  if (cods.length && !(p.fuente && !p.unspsc)) suma(25, cods.some((x) => p.unspsc.startsWith(x)), `Código UNSPSC ${p.unspsc} dentro de los tuyos`, `Código UNSPSC ${p.unspsc || "sin definir"} fuera de los tuyos`);
  if (c.departments.length && !(p.fuente && !p.depto)) suma(15, c.departments.some((d) => norm(d) === norm(p.depto)), `Está en ${p.depto}, donde trabajas`, `Está en ${p.depto || "un lugar sin definir"}, fuera de tu zona`);
  if ((c.min_value != null || c.max_value != null) && p.precio)
    suma(15, p.precio >= (c.min_value ?? 0) && p.precio <= (c.max_value ?? Infinity), `${moneyShort(p.precio)} está en tu rango`, `${moneyShort(p.precio)} está fuera de tu rango`);
  if (!p.fuente && !esOfertable(p.modalidad)) r.push({ ok: false, texto: "Esta modalidad no recibe ofertas en SECOP II" });
  return { score: total ? Math.round((100 * puntos) / total) : null, razones: r };
}
export const nivel = (s: number | null) => (s == null ? "none" : s >= 70 ? "alta" : s >= 40 ? "media" : "baja");

export interface Indicador { key: string; label: string; ayuda: string; sentido: "min" | "max"; sufijo?: string }
export const INDICADORES: Indicador[] = [
  { key: "liquidez", label: "Índice de liquidez", ayuda: "Activo corriente ÷ pasivo corriente", sentido: "min" },
  { key: "endeudamiento", label: "Nivel de endeudamiento (%)", ayuda: "Pasivo total ÷ activo total", sentido: "max", sufijo: "%" },
  { key: "cobertura", label: "Cobertura de intereses", ayuda: "Utilidad operacional ÷ gastos de intereses", sentido: "min" },
  { key: "roe", label: "Rentabilidad del patrimonio (%)", ayuda: "Utilidad operacional ÷ patrimonio", sentido: "min", sufijo: "%" },
  { key: "roa", label: "Rentabilidad del activo (%)", ayuda: "Utilidad operacional ÷ activo total", sentido: "min", sufijo: "%" },
  { key: "capital", label: "Capital de trabajo ($)", ayuda: "Activo corriente − pasivo corriente", sentido: "min", sufijo: "$" },
];
export type Estado = "cumple" | "no" | "falta" | "sin";
export function verificar(sentido: "min" | "max", exigido?: number | null, tuyo?: number | null): Estado {
  if (exigido == null) return "sin";
  if (tuyo == null) return "falta";
  return (sentido === "min" ? tuyo >= exigido : tuyo <= exigido) ? "cumple" : "no";
}
