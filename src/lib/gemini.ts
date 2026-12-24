/** Conexión con Gemini usando la llave de cada empresa. La llave viaja solo en el encabezado, nunca en la dirección. */
const BASE = process.env.GEMINI_BASE || "https://generativelanguage.googleapis.com";
export type Falla = "llave" | "cupo" | "saturado" | "archivo" | "grande" | "otro";
export class IAError extends Error { constructor(public tipo: Falla, m: string) { super(m); } }
const MENSAJE: Record<Falla, string> = {
  llave: "Google no aceptó la llave. Crea una nueva en AI Studio y pégala completa.",
  cupo: "Se acabó el cupo gratis de Gemini por ahora. Espera unos minutos; si sigue igual, se renueva mañana.",
  saturado: "Gemini está muy ocupado en este momento. Intenta de nuevo en unos minutos.",
  archivo: "Gemini no pudo leer uno de los archivos. Comprueba que abre bien y que no tiene contraseña.",
  grande: "El pliego es demasiado largo para leerlo de una vez. Sube solo el pliego de condiciones, sin los anexos.",
  otro: "Gemini no respondió como esperábamos. Intenta de nuevo.",
};
export const falla = (t: Falla) => new IAError(t, MENSAJE[t]);

/** Traduce la respuesta de error de Google. */
export function clasificar(status: number, cuerpo: string): Falla {
  if (/API[_ ]?KEY|API key/i.test(cuerpo) && (status === 400 || status === 401 || status === 403)) return "llave";
  if (status === 401) return "llave";
  if (status === 429) return "cupo";
  if (status >= 500) return "saturado";
  if (/token count|exceeds the maximum|too many pages|page limit/i.test(cuerpo)) return "grande";
  if (status === 403 || status === 404 || /file|document|mime|pdf/i.test(cuerpo)) return "archivo";
  return "otro";
}
async function pedir(url: string, llave: string, init: RequestInit = {}, ms = 30000): Promise<Response> {
  let r: Response;
  try { r = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), "x-goog-api-key": llave }, signal: AbortSignal.timeout(ms), cache: "no-store" }); }
  catch { throw falla("saturado"); }
  return r;
}

/** Solo modelos Flash estables, del más nuevo al más antiguo. Al usar la lista de Google, sigue sirviendo cuando retiren uno. */
export function elegir(nombres: string[], rapido = false): string[] {
  const v = nombres.map((n) => /^(?:models\/)?(gemini-(\d+(?:\.\d+)?)-flash(-lite)?)$/.exec(n)).filter((m) => !!m).map((m) => ({ id: m[1], v: Number(m[2]), lite: !!m[3] })).sort((a, b) => b.v - a.v);
  const flash = v.filter((x) => !x.lite).slice(0, 3), lite = v.filter((x) => x.lite).slice(0, 2);
  const r = (rapido ? [...lite, ...flash] : [...flash, ...lite]).map((x) => x.id);
  return r.length ? r : ["gemini-flash-latest", "gemini-flash-lite-latest"];
}
export async function modelos(llave: string): Promise<string[]> {
  const r = await pedir(`${BASE}/v1beta/models?pageSize=1000`, llave);
  if (!r.ok) { const f = clasificar(r.status, await r.text()); throw falla(f === "archivo" ? "llave" : f); }
  const j = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (j.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name);
}

/** Deja el archivo en Google durante 48 horas, para no enviarlo otra vez en cada pregunta. */
export async function subirArchivo(llave: string, data: Uint8Array, mime: string): Promise<string> {
  const ini = await pedir(`${BASE}/upload/v1beta/files`, llave, { method: "POST", body: JSON.stringify({ file: { displayName: "documento" } }), headers: { "content-type": "application/json", "x-goog-upload-protocol": "resumable", "x-goog-upload-command": "start", "x-goog-upload-header-content-length": String(data.length), "x-goog-upload-header-content-type": mime } });
  const url = ini.headers.get("x-goog-upload-url");
  if (!ini.ok || !url) throw falla(ini.ok ? "otro" : clasificar(ini.status, await ini.text()));
  const r = await pedir(url, llave, { method: "POST", body: Buffer.from(data), headers: { "x-goog-upload-offset": "0", "x-goog-upload-command": "upload, finalize" } }, 90000);
  if (!r.ok) throw falla(clasificar(r.status, await r.text()));
  let f = ((await r.json()) as { file: { name: string; uri: string; state?: string } }).file;
  for (let i = 0; f.state === "PROCESSING" && i < 30; i++) {
    await new Promise((s) => setTimeout(s, 1500));
    const x = await pedir(`${BASE}/v1beta/${f.name}`, llave);
    if (x.ok) f = await x.json();
  }
  if (f.state && f.state !== "ACTIVE") throw falla("archivo");
  return f.uri;
}

export type Parte = { text: string } | { fileData: { fileUri: string; mimeType: string } };
interface Pedido { sistema: string; partes: Parte[]; esquema?: object; rapido?: boolean; ligero?: boolean; limite: number }
/** Prueba con varios modelos: si uno no tiene cupo o está saturado, sigue con el próximo. */
export async function generar(llave: string, p: Pedido): Promise<{ texto: string; modelo: string }> {
  let ultima: Falla = "otro", cupo = false;
  for (const m of elegir(await modelos(llave), p.rapido)) {
    for (const conEsquema of p.esquema ? [true, false] : [false]) {
      const queda = p.limite - Date.now();
      if (queda < 8000) throw falla(cupo ? "cupo" : "saturado");
      const partes = p.esquema && !conEsquema ? [...p.partes, { text: `Responde solo con un JSON válido que cumpla este esquema:\n${JSON.stringify(p.esquema)}` }] : p.partes;
      const r = await pedir(`${BASE}/v1beta/models/${m}:generateContent`, llave, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        systemInstruction: { parts: [{ text: p.sistema }] }, contents: [{ role: "user", parts: partes }],
        generationConfig: { ...(p.esquema && { responseMimeType: "application/json" }), ...(conEsquema && { responseJsonSchema: p.esquema }), ...(p.ligero && { mediaResolution: "MEDIA_RESOLUTION_LOW" }) },
      }) }, Math.min(queda, 170000)).catch((e: IAError) => e);
      if (r instanceof Error) { ultima = r.tipo; break; }
      if (!r.ok) {
        const t = await r.text(); ultima = clasificar(r.status, t); cupo ||= ultima === "cupo";
        if (ultima === "llave" || ultima === "grande") throw falla(ultima);
        if (conEsquema && r.status === 400 && /schema/i.test(t)) continue;
        break;
      }
      const j = (await r.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }, c = j.candidates?.[0];
      const texto = (c?.content?.parts ?? []).filter((x) => !x.thought).map((x) => x.text ?? "").join("").trim();
      if (!texto || (p.esquema && c?.finishReason === "MAX_TOKENS")) { ultima = "otro"; break; }
      return { texto, modelo: m };
    }
  }
  throw falla(ultima !== "archivo" && cupo ? "cupo" : ultima);
}
