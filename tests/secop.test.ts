import { describe, expect, it } from "vitest";
import { FILTROS_VACIOS, conTildes, patron, construirWhere, esOfertable, filtrosDeParams, mapear, paramsDeFiltros, prefijoUnspsc, unicos } from "@/lib/secop";
import { countdown, daysUntil, parseDecimal, parseMoney, urgency } from "@/lib/format";
import { afinidad, verificar } from "@/lib/match";
import { pesosEnLetras } from "@/lib/docs/letras";
import { cambios } from "@/lib/alerts";

describe("consulta al SECOP", () => {
  it("escapa comillas y comodines del usuario", () => {
    const w = construirWhere({ ...FILTROS_VACIOS, abiertas: false, ofertables: false, q: "O'Higgins%') or 1=1" });
    expect(w).toContain("'%O''HIGGINS '') OR 1=1%'");
  });
  it("busca con y sin tildes", () => {
    const w = construirWhere({ ...FILTROS_VACIOS, q: "auditoría" });
    expect(w).toContain("'%AUDITOR_A%'"); expect(patron("salud")).toBe("SALUD"); expect(patron("AUDITORÍA  médica")).toBe(patron("auditoria medica"));
    expect(conTildes("auditoria medica")).toBe("auditoría médica"); expect(conTildes("capacitacion")).toBe("capacitación");
  });
  it("acota el histórico y descarta borradores", () => {
    expect(construirWhere({ ...FILTROS_VACIOS, abiertas: false })).toMatch(/fecha_de_publicacion_del >= /);
    expect(construirWhere(FILTROS_VACIOS)).toContain("'Borrador'");
  });
  it("compara el cierre en hora colombiana", () => {
    expect(construirWhere(FILTROS_VACIOS, new Date("2026-12-23T03:00:00Z"))).toContain("'2026-12-22T22:00:00'");
  });
  it("reduce los códigos UNSPSC a su nivel", () => {
    expect(["85000000", "85120000", "V1.85121800", "85121803", "80000000"].map(prefijoUnspsc)).toEqual(["85", "8512", "851218", "85121803", "80"]);
  });
  it("conserva los filtros al ir y volver de la dirección", () => {
    const f = { ...FILTROS_VACIOS, q: "laboratorio, reactivos", modalidades: ["minima", "licitacion"], departamentos: ["Antioquia"], unspsc: ["85121800"], min: 1000, abiertas: false };
    const p: Record<string, string[]> = {};
    for (const [k, v] of paramsDeFiltros(f)) (p[k] ??= []).push(v);
    expect(filtrosDeParams(p)).toEqual(f);
  });
  it("distingue modalidades que reciben ofertas", () => {
    expect(["Contratación directa", "Contratación régimen especial", "Contratación Directa (con ofertas)", "Contratación régimen especial (con ofertas)", "Mínima cuantía"].map(esOfertable)).toEqual([false, false, true, true, true]);
  });
  it("deja una fila por proceso y descarta enlaces peligrosos", () => {
    const a = mapear({ id_del_proceso: "1", id_del_portafolio: "P", fecha_de_ultima_publicaci: "2026-01-01T00:00:00.000", urlproceso: { url: "javascript:alert(1)" } });
    const b = mapear({ id_del_proceso: "2", id_del_portafolio: "P", fecha_de_ultima_publicaci: "2026-02-01T00:00:00.000", nombre_del_proveedor: "No Definido" });
    expect(unicos([a, b]).map((p) => p.id)).toEqual(["2"]); expect(a.url).toBe(""); expect(b.proveedor).toBe("");
  });
});
describe("fechas y números", () => {
  const now = new Date("2026-12-23T04:30:00Z"); // 22 dic, 11:30 p. m. en Colombia
  it("cuenta días de calendario colombianos", () => {
    expect(daysUntil("2026-12-23T08:00:00-05:00", now)).toBe(1);
    expect(countdown("2026-12-23T08:00:00-05:00", now)).toBe("Cierra mañana");
    expect(countdown("2026-12-22T10:00:00-05:00", now)).toBe("Cerrado");
    expect(countdown("2026-12-22", now)).toBe("Cierra hoy");
    expect(urgency("2026-12-29T08:00:00-05:00", now)).toBe("warm");
  });
  it("lee cifras escritas a la colombiana", () => {
    expect(parseMoney("$ 1.500.000,50")).toBe(1500000); expect(parseMoney("")).toBeNull();
    expect(parseDecimal("1.234,5")).toBe(1234.5); expect(parseDecimal("1.5")).toBe(1.5);
  });
  it("escribe valores en letras", () => {
    expect(pesosEnLetras(1000000)).toBe("UN MILLÓN DE PESOS M/CTE");
    expect(pesosEnLetras(21001000)).toBe("VEINTIÚN MILLONES MIL PESOS M/CTE");
    expect(pesosEnLetras(1234567891)).toBe("MIL DOSCIENTOS TREINTA Y CUATRO MILLONES QUINIENTOS SESENTA Y SIETE MIL OCHOCIENTOS NOVENTA Y UN PESOS M/CTE");
    expect(pesosEnLetras(100)).toBe("CIEN PESOS M/CTE");
  });
});
describe("afinidad y cambios", () => {
  const p = mapear({ id_del_proceso: "1", nombre_del_procedimiento: "Servicio de Laboratorio Clinico", departamento_entidad: "Antioquia", codigo_principal_de_categoria: "V1.85121800", precio_base: "50000000", modalidad_de_contratacion: "Mínima cuantía" });
  const c = { keywords: ["laboratorio clínico"], unspsc: ["85120000"], departments: ["Antioquia"], min_value: null, max_value: 1e8 };
  it("puntúa solo lo configurado", () => {
    expect(afinidad(p, c).score).toBe(100);
    expect(afinidad(p, { ...c, departments: ["Caldas"] }).score).toBe(85);
    expect(afinidad(p, { keywords: [], unspsc: [], departments: [], min_value: null, max_value: null }).score).toBeNull();
  });
  it("verifica mínimos y máximos", () => {
    expect([verificar("min", 1.5, 2), verificar("max", 60, 70), verificar("min", 1, null), verificar("min", null, 1)]).toEqual(["cumple", "no", "falta", "sin"]);
  });
  it("detecta prórrogas", () => { expect(cambios(p, { ...p, cierre: "2027-01-05T10:00:00-05:00" })[0]).toContain("Fecha de cierre"); expect(cambios(p, p)).toEqual([]); });
});
