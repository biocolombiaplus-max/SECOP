const U = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince",
  "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco",
  "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
const D = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const C = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

function tres(n: number): string {
  if (n === 100) return "cien";
  const r = n % 100;
  const dec = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ` y ${U[r % 10]}` : "");
  return [C[Math.floor(n / 100)], dec].filter(Boolean).join(" ");
}
// "uno" se apocopa delante de mil, millones y pesos.
const apoc = (s: string) => s.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
function miles(n: number): string {
  const m = Math.floor(n / 1000), r = n % 1000;
  return [m ? (m === 1 ? "mil" : `${apoc(tres(m))} mil`) : "", tres(r)].filter(Boolean).join(" ");
}
export function enLetras(v: number): string {
  let n = Math.round(Math.abs(v));
  if (!n) return "cero";
  const parts: string[] = [];
  const bill = Math.floor(n / 1e12); n %= 1e12;
  const mill = Math.floor(n / 1e6); n %= 1e6;
  if (bill) parts.push(bill === 1 ? "un billón" : `${apoc(miles(bill))} billones`);
  if (mill) parts.push(mill === 1 ? "un millón" : `${apoc(miles(mill))} millones`);
  if (n) parts.push(miles(n));
  return parts.join(" ");
}
export function pesosEnLetras(v: number) {
  const n = Math.round(Math.abs(v));
  const de = n >= 1e6 && n % 1e6 === 0 ? " de" : "";
  return `${apoc(enLetras(n))}${de} ${n === 1 ? "peso" : "pesos"} m/cte`.toUpperCase();
}
