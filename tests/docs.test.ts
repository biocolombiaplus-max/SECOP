import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { espacios, estadoFirma, parse, pendientes, plain, type Firmas } from "@/lib/docs/markup";
import { PLANTILLAS, requisitos, CATEGORIAS } from "@/lib/docs/templates";
import { toDocx } from "@/lib/docs/docx";
import { toPdf } from "@/lib/docs/pdf";
import { CAMPOS, VARIABLES, rellenar, totales, valores, type CompanyRow } from "@/lib/docs/vars";
import { mapear } from "@/lib/secop";

const c: CompanyRow = { id: "x", name: "Salud & Datos S.A.S.", nit: "900.123.456-7", data: Object.fromEntries(CAMPOS.map((f) => [f.key, f.label])), logo_file: null, keywords: [], unspsc: [], departments: [], min_value: null, max_value: null };
c.data.ind_liquidez = "1.85";
const lines = [{ descripcion: "Hemograma | tipo IV", unidad: "Unidad", cantidad: 10, precio: 15000, iva: 0 }, { descripcion: "Reactivo", unidad: "Kit", cantidad: 1.5, precio: 100000, iva: 19 }];
const bid = { data: mapear({ id_del_proceso: "1", referencia_del_proceso: "MC-001", entidad: "Hospital ≥ San José → sede", descripci_n_del_procedimiento: "Exámenes", precio_base: "500000", ciudad_entidad: "Tunja" }), offer_value: null, lines };
const v = valores(c, [{ client: "ESE", contract_no: "1", object: "Lab", value: 17509050, start_date: null, end_date: null, unspsc: [] }], bid, 1750905);
const m = { empresa: c.name, nit: c.nit, contacto: "Calle 1 · correo@x.co" };

it("calcula la cotización con IVA por ítem", () => expect(totales(lines)).toEqual({ subtotal: 300000, iva: 28500, total: 328500 }));
it("todas las variables de las plantillas existen", () => {
  for (const p of PLANTILLAS) for (const [, k] of p.body.matchAll(/\{\{([a-z_]+)\}\}/g)) expect(VARIABLES, `${p.key}: ${k}`).toHaveProperty(k);
});
it("los requisitos apuntan a categorías y plantillas reales", () => {
  for (const mod of ["Licitación pública", "Selección Abreviada de Menor Cuantía", "Mínima cuantía", "Contratación régimen especial (con ofertas)", "Solicitud de información a los Proveedores"])
    for (const r of requisitos(mod)) { if (r.category) expect(CATEGORIAS.map((x) => x.key)).toContain(r.category); if (r.template) expect(PLANTILLAS.map((x) => x.key)).toContain(r.template); }
});
it("con los datos completos, la carta no deja pendientes", () => {
  const t = rellenar(PLANTILLAS[0].body, v);
  expect(pendientes(t)).toBe(0); expect(t).toContain("TRESCIENTOS VEINTIOCHO MIL QUINIENTOS PESOS");
  expect(pendientes(rellenar("{{empresa}} {{banco}}", { empresa: "x" }))).toBe(1);
});
it("la barra vertical en un ítem no rompe la tabla", () => {
  const t = parse(v.tabla_economica)[0];
  expect(t.t === "table" && t.rows[1].length).toBe(7); expect(t.t === "table" && plain(t.rows[1][1])).toBe("Hemograma / tipo IV");
});
it.each(PLANTILLAS.map((p) => [p.key, p] as const))("exporta %s a PDF y Word", async (_, p) => {
  const body = rellenar(p.body, v);
  expect((await PDFDocument.load(await toPdf(body, m, p.name))).getPageCount()).toBeGreaterThan(0);
  const xml = await (await JSZip.loadAsync(await toDocx(body, m, p.name))).file("word/document.xml")!.async("string");
  expect(xml).toContain("Salud &amp; Datos");
});
it("un documento largo pasa de página", async () => {
  expect((await PDFDocument.load(await toPdf(Array(300).fill("Texto de prueba.").join("\n"), m, "x"))).getPageCount()).toBeGreaterThan(3);
});

it("la firma sale en su espacio, en PDF y en Word", async () => {
  const img = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", f = (...n: number[]): Firmas => Object.fromEntries(n.map((i) => [i, { img, by: "x", at: "2026-01-01" }]));
  const body = "Atentamente,\n\nfirma: **Ana**; CC 1\n\nfirma: Luis; TP 2";
  expect(espacios(body).map((l) => plain(l[0]))).toEqual(["Ana", "Luis"]);
  expect([0, 1, 2].map((n) => estadoFirma(body, n))).toEqual(["", "parcial", "firmado"]);
  const fotos = async (x: Firmas) => (await PDFDocument.load(await toPdf(body, m, "x", x))).context.enumerateIndirectObjects().filter(([, o]) => /\/Subtype \/Image/.test(String((o as any).dict ?? ""))).length;
  const [cero, una, dos] = await Promise.all([fotos({}), fotos(f(1)), fotos(f(0, 1))]);
  expect(una).toBeGreaterThan(cero); expect(dos).toBeGreaterThan(una);
  const xml = await (await JSZip.loadAsync(await toDocx(body, m, "x", f(1)))).file("word/document.xml")!.async("string");
  expect(xml.indexOf("<w:drawing>")).toBeGreaterThan(xml.indexOf("Ana")); expect(xml.indexOf("<w:drawing>")).toBeLessThan(xml.indexOf("Luis"));
});
