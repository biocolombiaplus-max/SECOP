import { describe, expect, it } from "vitest";
import { clasificar, elegir } from "../src/lib/gemini";
import { cartaObservaciones, comprobar, informe, limpiar, nuevos, perfil, probabilidad, type Lectura, type Req } from "../src/lib/ia";
import { PLANTILLAS } from "../src/lib/docs/templates";
import { parse } from "../src/lib/docs/markup";

const req = (x: Partial<Req> = {}): Req => ({ tipo: "juridico", titulo: "RUT", detalle: "", categoria: "otros", estado: "cumple", por_que: "", arreglo: "", solucionable: true, pagina: 3, ...x });
const l = (x: Partial<Lectura> = {}): Lectura => ({ ...limpiar('{"resumen":"Compra de reactivos"}'), ...x });
const h = { ambito: "x", casos: 9, total: 10, mediana: 94, bajo: 90, alto: 97, ofertas: 3, proveedores: [] };

describe("modelos de Gemini", () => {
  it("elige Flash estable, del más nuevo al más antiguo, y deja Lite de respaldo", () => {
    const n = ["models/gemini-3.5-flash", "models/gemini-3.10-flash-preview", "models/gemini-4-flash", "models/gemini-3.5-flash-lite", "models/gemini-3-pro", "models/gemini-3.8-flash-tts", "models/embedding"];
    expect(elegir(n)).toEqual(["gemini-4-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"]);
    expect(elegir(n, true)[0]).toBe("gemini-3.5-flash-lite");
    expect(elegir([])[0]).toBe("gemini-flash-latest");
  });
  it("distingue llave mala, cupo agotado, saturación y archivo dañado", () => {
    expect(clasificar(400, "API key not valid. Please pass a valid API key.")).toBe("llave");
    expect(clasificar(429, "RESOURCE_EXHAUSTED")).toBe("cupo");
    expect(clasificar(503, "overloaded")).toBe("saturado");
    expect(clasificar(400, "The document has no pages.")).toBe("archivo");
    expect(clasificar(400, "The input token count exceeds the maximum")).toBe("grande");
  });
});
describe("lectura del pliego", () => {
  it("descarta lo que no tiene la forma esperada y limita los puntos al máximo", () => {
    const r = limpiar('```json\n{"resumen":"Hola","requisitos":[{"titulo":"A","estado":"raro","categoria":"inventada","pagina":-2},{"titulo":""},null],"puntaje":[{"criterio":"Precio","maximo":40,"hoy":90,"posible":10}],"indicadores":{"liquidez":"1"}}\n```');
    expect(r.requisitos).toHaveLength(1);
    expect(r.requisitos[0]).toMatchObject({ estado: "revisar", categoria: "otros", pagina: null });
    expect(r.puntaje[0]).toMatchObject({ hoy: 40, posible: 40 });
    expect(r.indicadores.liquidez).toBeNull();
    expect(() => limpiar("no es json")).toThrow();
  });
  it("comprueba documentos e indicadores con los datos de la empresa, no con lo que diga la IA", () => {
    const x = comprobar(l({ requisitos: [req({ titulo: "Cámara", categoria: "camara" }), req({ titulo: "RUP", categoria: "rup", estado: "falta" })], indicadores: { liquidez: 1.5, endeudamiento: 60, roe: 5 } }),
      [{ name: "Cámara", category: "camara", expires_at: "2027-01-01" }, { name: "RUP", category: "rup", expires_at: null }], { liquidez: 2, endeudamiento: 70 }, "2027-01-15T10:00:00-05:00");
    const e = Object.fromEntries(x.requisitos.map((r) => [r.titulo, r.estado]));
    expect(e).toMatchObject({ Cámara: "falta", RUP: "cumple", "Índice de liquidez": "cumple", "Nivel de endeudamiento (%)": "no", "Rentabilidad del patrimonio (%)": "revisar" });
  });
});
describe("probabilidad", () => {
  const puntaje = [{ criterio: "Calidad", maximo: 100, hoy: 50, posible: 95, como: "", pagina: 1 }];
  it("baja con más rivales y con requisitos incumplidos, y sube con más puntos", () => {
    const bien = probabilidad(l({ requisitos: [req()], puntaje }), h);
    expect(bien.base).toBe(25);
    expect(bien.posible).toBeGreaterThan(bien.hoy);
    expect(probabilidad(l({ requisitos: [req()], puntaje }), { ...h, ofertas: 12 }).hoy).toBeLessThan(bien.hoy);
    expect(probabilidad(l({ requisitos: [req({ estado: "no" })], puntaje }), h).hoy).toBeLessThan(bien.hoy);
  });
  it("si falta algo que no se puede resolver, los ajustes no inflan el resultado", () => {
    const r = probabilidad(l({ requisitos: [req({ estado: "no", solucionable: false })], puntaje }), h);
    expect(r.veredicto).toBe("no"); expect(r.posible).toBeLessThan(25);
  });
  it("siempre queda entre 1 y 90, sin prometer una victoria", () => {
    const r = probabilidad(l({ requisitos: [req()], puntaje: [{ ...puntaje[0], hoy: 100, posible: 100 }] }), { ...h, ofertas: 1 });
    expect(r.hoy).toBeLessThanOrEqual(90);
    expect(probabilidad(l({ requisitos: Array.from({ length: 9 }, () => req({ estado: "no", solucionable: false })) }), { ...h, ofertas: 60 }).hoy).toBeGreaterThanOrEqual(1);
  });
});
describe("privacidad y salidas", () => {
  it("el perfil no lleva nombre, NIT, contactos ni clientes", () => {
    const t = perfil({ id: "", name: "Secreta SAS", nit: "900123", logo_file: null, keywords: ["aseo"], unspsc: [], departments: [], min_value: null, max_value: null, data: { rep_nombre: "Ana Privada", email: "a@b.co", cuenta_numero: "555", ind_liquidez: "2" } }, [{ client: "Cliente Oculto", contract_no: "77-X", object: "Aseo de oficinas", value: 1e8, start_date: null, end_date: null, unspsc: [] }], []);
    for (const x of ["Secreta", "900123", "Ana Privada", "a@b.co", "555", "Cliente Oculto", "77-X"]) expect(t).not.toContain(x);
    expect(t).toContain("Aseo de oficinas");
  });
  it("pasa a la postulación solo lo que falta", () => {
    const x = l({ requisitos: [req({ titulo: "RUT", categoria: "rut" }), req({ titulo: "Visita técnica" }), req({ titulo: "Liquidez", tipo: "financiero" })] });
    expect(nuevos(x, [{ title: "Registro tributario", category: "rut" }]).map((r) => r.titulo)).toEqual(["Visita técnica"]);
  });
  it("arma la carta con las observaciones y el informe en PDF", () => {
    const base = PLANTILLAS.find((p) => p.key === "observaciones")!.body, c = cartaObservaciones(l({ observaciones: [{ numeral: "4.3", observacion: "Limita la competencia", solicitud: "Ampliar el plazo" }] }), base);
    expect(c).toContain("Ampliar el plazo"); expect(c).not.toContain("qué se observa"); expect(c).toContain("selección objetiva");
    const x = l({ requisitos: [req({ detalle: "a|b" })] }), a = { process: { entidad: "E", nombre: "N", precio: 1 }, result: { l: x, prob: probabilidad(x, h), hist: h } } as never;
    expect((parse(informe(a)).find((b) => b.t === "table") as { rows: unknown[][] }).rows.every((r) => r.length === 3)).toBe(true);
  });
});
