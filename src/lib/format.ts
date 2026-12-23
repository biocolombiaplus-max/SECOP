const TZ = "America/Bogota";
const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export const money = (n?: number | null) => (n == null ? "Sin valor" : cop.format(n).replace(/\u00a0/g, " "));
export function moneyShort(n?: number | null) {
  if (n == null || n === 0) return "Sin valor";
  const f = (v: number, d: number) => v.toLocaleString("es-CO", { maximumFractionDigits: d });
  if (n >= 1e12) return `$ ${f(n / 1e12, 1)} bill.`;
  if (n >= 1e6) return `$ ${f(n / 1e6, n >= 1e8 ? 0 : 1)} M`;
  return money(n);
}
export const num = (n: number) => n.toLocaleString("es-CO");
export const pct = (n: number) => `${n.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;

export function date(d?: string | Date | null, withTime = false) {
  if (!d) return "Sin fecha";
  // Una fecha sin hora es un día del calendario colombiano, no un instante UTC.
  const v = typeof d === "string" && d.length === 10 ? new Date(`${d}T12:00:00-05:00`) : new Date(d);
  if (isNaN(+v)) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: TZ, day: "numeric", month: "short", year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(v);
}
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
export const longDate = (now = new Date()) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(now);

/** Días de calendario (hora colombiana) hasta la fecha. Negativo si ya pasó. */
export function daysUntil(d?: string | Date | null, now = new Date()) {
  if (!d) return null;
  const day = typeof d === "string" && d.length === 10 ? d : today(new Date(d));
  return Math.round((Date.parse(day) - Date.parse(today(now))) / 864e5);
}
export function countdown(d?: string | Date | null, now = new Date()) {
  if (!d) return "Sin fecha de cierre";
  if (!(typeof d === "string" && d.length === 10) && +new Date(d) < +now) return "Cerrado";
  const n = daysUntil(d, now)!;
  if (n < 0) return "Cerrado";
  return n === 0 ? "Cierra hoy" : n === 1 ? "Cierra mañana" : `Cierra en ${n} días`;
}
export type Urgency = "past" | "hot" | "warm" | "calm" | "none";
export function urgency(d?: string | Date | null, now = new Date()): Urgency {
  if (!d) return "none";
  if (countdown(d, now) === "Cerrado") return "past";
  const n = daysUntil(d, now)!;
  return n <= 3 ? "hot" : n <= 7 ? "warm" : "calm";
}
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const splitList = (s?: string | null) =>
  [...new Set((s || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))];
export const parseMoney = (s: unknown) => {
  const t = String(s ?? "").replace(/[^\d,]/g, "").split(",")[0];
  return t ? Number(t) : null;
};
export const parseDecimal = (s: unknown) => {
  let t = String(s ?? "").trim().replace(/[^\d.,-]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
export const fileSize = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
