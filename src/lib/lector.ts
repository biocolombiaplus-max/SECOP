import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { norm } from "./format";

/** Lo que se reconoce en la página oficial de una entidad. Solo título, datos básicos y enlace. */
export interface Aviso { ref: string; objeto: string; url: string; estado: string; modalidad: string; depto: string; precio: number | null; publicado: string | null; cierre: string | null; tipo?: string }

const BOT = "Mozilla/5.0 (compatible; BIOadjudicaBot/1.0)";
const MAX = 4 * 1024 * 1024;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", hellip: "…", iexcl: "¡", iquest: "¿", ordm: "º", ordf: "ª", deg: "°" };
const DIAC: Record<string, string> = { acute: "\u0301", grave: "\u0300", uml: "\u0308", tilde: "\u0303", circ: "\u0302" };
export function texto(h: string) {
  return h.replace(/<[^>]*>/g, " ").replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (m, d, x, k) => {
    if (d || x) { const c = parseInt(d ?? x, d ? 10 : 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : " "; }
    if (ENT[k]) return ENT[k];
    const y = /^([a-z])(acute|grave|uml|tilde|circ)$/i.exec(k);
    return y ? (y[1] + DIAC[y[2].toLowerCase()]).normalize("NFC") : m;
  }).replace(/\s+/g, " ").trim();
}
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** Fecha en cualquiera de los formatos que usan las entidades, como AAAA-MM-DD. */
export function fechaDe(t: string): string | null {
  const x = norm(t);
  let m = /(20\d\d)-(\d\d)-(\d\d)/.exec(x), a = 0, me = 0, d = 0;
  if (m) [a, me, d] = [+m[1], +m[2], +m[3]];
  else if ((m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)\b/.exec(x))) [d, me, a] = [+m[1], +m[2], +m[3]];
  else if ((m = /\b(\d{1,2})\s+(?:de\s+)?([a-z]{3,10})\.?\s+(?:de[l]?\s+)?(20\d\d)\b/.exec(x))) { d = +m[1]; a = +m[3]; me = MESES.findIndex((k) => k.startsWith(m![2].replace("setiembre", "septiembre").slice(0, 3))) + 1; }
  return a && me >= 1 && me <= 12 && d >= 1 && d <= 31 ? `${a}-${String(me).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
}
/** Acepta «$815,112,186,700.00» y «$ 711.749.999». */
export function plataDe(t: string): number | null {
  const x = t.replace(/[^\d.,]/g, "").replace(/[.,]\d{1,2}$/, "").replace(/[.,]/g, "");
  return x && Number(x) >= 1000 ? Number(x) : null;
}
const CERRADO = /cerrad|adjudicad|celebrad|desiert|cancelad|terminad|liquidad|finalizad|revocad|suspendid|descartad|evaluacion|suscrit|legalizad/;
const ABIERTO = /abiert|convocad|en proceso|en curso|vigente|publicad|activ|recepcion|recibiendo/;
/** null: la página no dice si sigue abierto. */
export function sigueAbierto(a: Pick<Aviso, "estado" | "cierre">, hoy: string): boolean | null {
  const e = norm(a.estado);
  if (CERRADO.test(e)) return false;
  if (a.cierre) return a.cierre.slice(0, 10) >= hoy;
  return ABIERTO.test(e) ? true : null;
}

type Campo = "ref" | "objeto" | "estado" | "modalidad" | "depto" | "precio" | "publicado" | "cierre";
/** El orden importa: «Fecha de cierre» antes que cualquier otra fecha. */
const COLUMNAS: [Campo, RegExp][] = [
  ["cierre", /cierre|vencimiento|limite|fecha.*(final|fin\b)|hasta/], ["publicado", /publica|apertura|created|creacion|^fecha|inicio/], ["estado", /estado|situacion/],
  ["precio", /presupuesto|valor|cuantia|precio/], ["objeto", /objeto|descripcion|nombre|asunto|detalle|body/], ["modalidad", /modalidad|tipo|contractual/],
  ["depto", /departamento|lugar|ubicacion|municipio|ciudad/], ["ref", /codigo|numero|consecutivo|proceso|convocatoria|invitacion|licitacion|referencia|titulo|title|cons\b|no\.?$/],
];
const campoDe = (h: string) => COLUMNAS.find(([, r]) => r.test(norm(h)))?.[0];
const absoluta = (h: string, base: string) => { try { const u = new URL(texto(h), base); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch { return ""; } };
const enlace = (h: string) => /<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(h);

/** Muchas páginas llaman «modalidad» al tipo de contrato. */
const modalidadDe = (t: string) => (/invitacion|licitacion|cuantia|concurso|subasta|directa|especial|abreviada|solicitud/.test(norm(t)) ? { modalidad: t, tipo: "" } : { modalidad: "", tipo: t });
function armar(c: Partial<Record<Campo, string>>, url: string): Aviso | null {
  const objeto = (c.objeto || c.ref || "").slice(0, 900), ref = (c.ref ?? "").slice(0, 300);
  if (objeto.length < 8) return null;
  return { ref: ref === objeto ? "" : ref, objeto: ref.split(" ").length > 4 && c.objeto && !norm(c.objeto).includes(norm(ref).slice(0, 25)) ? `${ref}. ${objeto}` : objeto, url, estado: (c.estado ?? "").slice(0, 60), ...modalidadDe((c.modalidad ?? "").slice(0, 80)),
    depto: (c.depto ?? "").split("/")[0].replace(/,? ?D\.? ?C\.?$/i, "").trim().slice(0, 60), precio: c.precio ? plataDe(c.precio) : null, publicado: c.publicado ? fechaDe(c.publicado) : null, cierre: c.cierre ? fechaDe(c.cierre) : null };
}
function deTablas(html: string, base: string): Aviso[] {
  const out: Aviso[] = [];
  for (const [t] of html.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const filas = [...t.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((x) => x[2]));
    const i = filas.findIndex((f) => f.length > 1 && new Set(f.map((x) => campoDe(texto(x))).filter(Boolean)).size > 1);
    if (i < 0) continue;
    const cols = filas[i].map((x) => campoDe(texto(x)));
    if (!cols.includes("objeto") && !cols.includes("ref")) continue;
    for (const f of filas.slice(i + 1)) {
      const c: Partial<Record<Campo, string>> = {};
      f.forEach((x, k) => { const n = cols[k]; if (n && !c[n]) c[n] = texto(x); });
      const h = f.map((x) => enlace(x)).find(Boolean), a = armar(c, (h && absoluta(h[1] ?? h[2] ?? "", base)) || base);
      if (a) out.push(a);
    }
  }
  return out;
}
/** Páginas que traen la lista como datos dentro del código, por ejemplo «const DATA = [{…}]». */
function deDatos(html: string, base: string): Aviso[] {
  for (const m of html.matchAll(/(?:const|var|let)\s+\w+\s*=\s*(\[\s*\{)/g)) {
    const ini = m.index + m[0].length - m[1].length;
    let prof = 0, cad = false, fin = -1;
    for (let i = ini; i < html.length; i++) {
      const ch = html[i];
      if (cad) { if (ch === "\\") i++; else if (ch === '"') cad = false; }
      else if (ch === '"') cad = true;
      else if (ch === "[" || ch === "{") prof++;
      else if ((ch === "]" || ch === "}") && --prof === 0) { fin = i + 1; break; }
    }
    if (fin < 0) continue;
    let d: any; try { d = JSON.parse(html.slice(ini, fin)); } catch { continue; }
    const out = (d as any[]).map((r) => {
      const c: Partial<Record<Campo, string>> = {}; let url = "";
      for (const [k, v] of Object.entries(r ?? {})) {
        if (typeof v === "string" || typeof v === "number") { const n = campoDe(k); if (/^(url|link|enlace)$/i.test(k)) url = absoluta(String(v), base); else if (n && !c[n]) c[n] = texto(String(v)); }
        else if (Array.isArray(v) && !url && typeof v[0]?.url === "string") url = absoluta(v[0].url, base);
      }
      return c.objeto ? armar(c, url || base) : null;
    }).filter((x) => x != null);
    if (out.length) return out;
  }
  return [];
}
const CONTRATA = /\b(invitacion(es)?|convocatoria|licitacion|concurso (de meritos|abierto|cerrado)|solicitud (publica|privada|simple|unica) de ofertas?|solicitud de (oferta|cotizacion|propuesta)|terminos de referencia|pliego|subasta|proceso de (seleccion|contratacion)|seleccion abreviada|minima cuantia|menor cuantia)\b/;
const RUIDO = /historic|manual|politica|formato|plan anual|resolucion de|preguntas frecuentes|tutorial|guia |hoja de vida|becas?\b|empleo|vacante|docente/;
function deEnlaces(html: string, base: string): Aviso[] {
  const out: Aviso[] = [];
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)) {
    const t = texto(m[3]), n = norm(t);
    // Un menú dice «Convocatorias»; un aviso trae número, año o una frase completa.
    if (t.length < 22 || !CONTRATA.test(n) || RUIDO.test(n) || !(/\d/.test(t) || t.length > 60)) continue;
    const url = absoluta(m[1] ?? m[2] ?? "", base);
    if (url) out.push({ ref: "", objeto: t.slice(0, 900), url, estado: "", modalidad: "", depto: "", precio: null, publicado: fechaDe(t), cierre: null });
  }
  return out;
}
export const cortado = (t: string) => /(\.\.\.|…)$/.test(t);
/** La lista a veces recorta el objeto: se completa con el texto de la página del aviso. */
export function completar(html: string, corto: string): string | null {
  const ini = norm(corto.replace(/[\s,.;]*(\.\.\.|…)$/, "")).replace(/\s+/g, " ").trim();
  if (ini.length < 15) return null;
  const bloques = html.replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, "").split(/<\/?(?:div|p|td|li|h\d|section|article|dd|dt|span)\b[^>]*>/i).map(texto);
  const hay = bloques.filter((b) => norm(b).startsWith(ini) && !cortado(b)).sort((a, b) => b.length - a.length)[0];
  return hay ? hay.slice(0, 1500) : null;
}
export function leerAvisos(html: string, base: string): Aviso[] {
  const h = html.replace(/<!--[\s\S]*?-->/g, ""), sin = h.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, "");
  let a = deTablas(sin, base);
  if (!a.length) a = deDatos(h, base);
  if (!a.length) a = deEnlaces(sin, base);
  const m = new Map<string, Aviso>();
  for (const x of a) { const k = claveDe(x); if (!m.has(k)) m.set(k, x); }
  return [...m.values()].slice(0, 1500);
}
/** Identifica un aviso entre lecturas aunque cambie su estado, su fecha o su enlace. */
export const claveDe = (a: Aviso) => createHash("sha256").update(norm(`${a.ref}|${a.ref ? "" : a.url}|${a.objeto.slice(0, 160)}`)).digest("hex").slice(0, 24);

/** Reglas de robots.txt para cualquier robot: gana la más larga, como indica el estándar. */
export function permitido(robots: string, ruta: string) {
  const reglas: [boolean, string][] = []; let mio = false, enAgentes = false;
  for (const l of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(l);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!enAgentes) mio = false; enAgentes = true; if (v === "*" || /^bioadjudicabot$/i.test(v)) mio = true; }
    else { enAgentes = false; if (mio && v) reglas.push([k === "allow", v]); }
  }
  let mejor: [boolean, number] = [true, -1];
  for (const [ok, r] of reglas) {
    const re = new RegExp("^" + r.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(ruta) && (r.length > mejor[1] || (r.length === mejor[1] && ok))) mejor = [ok, r.length];
  }
  return mejor[0];
}

/** Direcciones internas: una página externa no puede llevarnos a la red del servidor. */
export function esPrivada(ip: string): boolean {
  if (isIP(ip) === 6) {
    const x = ip.toLowerCase(), v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
    if (v4) return esPrivada(v4[1]);
    // Solo el espacio público global (2000::/3).
    return !/^[23]/.test(x) || x.startsWith("2002:") || x.startsWith("2001:0:") || x.startsWith("2001::");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
export async function urlSegura(u: string) {
  let x: URL; try { x = new URL(u); } catch { throw new Error("La dirección no es válida."); }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password || (x.port && !["80", "443"].includes(x.port))) throw new Error("Usa una dirección web normal, que empiece por https://.");
  const h = x.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(h) ? [h] : (await lookup(h, { all: true }).catch(() => [])).map((r) => r.address);
  // Solo en pruebas detrás de un proxy, donde el servidor no resuelve nombres.
  if (!ips.length && process.env.LECTOR_LOCAL) return x;
  if (!ips.length) throw new Error("No encontramos ese sitio.");
  if (ips.some(esPrivada)) throw new Error("Esa dirección no es pública.");
  return x;
}
async function bajar(u: string, seg = 20): Promise<{ status: number; body: string; url: string }> {
  let url = u;
  for (let i = 0; i < 5; i++) {
    const x = await urlSegura(url);
    const r = await fetch(x, { redirect: "manual", cache: "no-store", headers: { "user-agent": BOT, accept: "text/html,text/plain,*/*;q=0.5", "accept-language": "es-CO,es" }, signal: AbortSignal.timeout(seg * 1000) });
    const loc = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && loc) { await r.body?.cancel(); url = new URL(loc, x).href; continue; }
    const partes: Uint8Array[] = []; let n = 0;
    if (r.body) for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) { n += c.length; if (n > MAX) throw new Error("La página es demasiado grande."); partes.push(c); }
    const b = Buffer.concat(partes), cs = /charset=["']?([\w-]+)/i.exec(r.headers.get("content-type") ?? "")?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(b.subarray(0, 2048).toString("latin1"))?.[1] ?? "utf-8";
    let body: string; try { body = new TextDecoder(cs).decode(b); } catch { body = b.toString("utf8"); }
    return { status: r.status, body, url };
  }
  throw new Error("La página redirige demasiadas veces.");
}
export const leerDetalle = async (u: string, corto: string) => { const r = await bajar(u, 12); return r.status === 200 ? completar(r.body, corto) : null; };
/** Lee una página oficial si su robots.txt lo permite. */
export async function leerPagina(u: string): Promise<Aviso[]> {
  const x = await urlSegura(u);
  const rb = await bajar(new URL("/robots.txt", x).href, 10).catch(() => null);
  if (rb && rb.status >= 500) throw new Error("El sitio no respondió. Lo intentaremos de nuevo.");
  if (rb && rb.status === 200 && !/<html/i.test(rb.body.slice(0, 500)) && !permitido(rb.body, x.pathname + x.search)) throw new Error("El sitio pide que no lo lean programas automáticos.");
  let r; try { r = await bajar(u); } catch (e) { throw new Error(e instanceof Error && e.name === "Error" ? e.message : "El sitio no respondió. Lo intentaremos de nuevo."); }
  if (r.status !== 200) throw new Error([401, 403, 429].includes(r.status) ? "El sitio no permite la lectura automática." : `El sitio respondió con el código ${r.status}.`);
  return leerAvisos(r.body, r.url);
}
