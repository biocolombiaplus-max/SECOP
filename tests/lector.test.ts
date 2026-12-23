import { describe, expect, it } from "vitest";
import { completar, esPrivada, fechaDe, leerAvisos, permitido, plataDe, sigueAbierto, urlSegura } from "@/lib/lector";

const B = "https://entidad.gov.co/contratacion";
describe("lector de páginas oficiales", () => {
  it("lee tablas con encabezado, enlace relativo, estado, valor y fechas", () => {
    const [a, b] = leerAvisos(`<table><tr><th>Código</th><th>Estado</th><th>Objeto</th><th>Presupuesto</th><th>Fecha de apertura</th><th>Fecha de cierre</th></tr>
      <tr><td><a href="/c/7">INV-007</a></td><td>Abierto</td><td>Suministro de reactivos &amp; insumos cl&iacute;nicos</td><td>$815,112,186,700.00</td><td>3 de Diciembre de 2026</td><td>28/12/2026</td></tr>
      <tr><td>INV-006</td><td>Adjudicado</td><td>Mantenimiento de equipos</td><td>$ 711.749.999</td><td>2026-11-02</td><td></td></tr></table>`, B);
    expect(a).toMatchObject({ ref: "INV-007", objeto: "Suministro de reactivos & insumos clínicos", url: "https://entidad.gov.co/c/7", precio: 815112186700, publicado: "2026-12-03", cierre: "2026-12-28" });
    expect(b).toMatchObject({ precio: 711749999, publicado: "2026-11-02", cierre: null, url: B });
    expect([sigueAbierto(a, "2026-12-23"), sigueAbierto(a, "2026-12-29"), sigueAbierto(b, "2026-12-23")]).toEqual([true, false, false]);
  });
  it("lee listas incrustadas como datos, aunque traigan corchetes en el texto", () => {
    const a = leerAvisos(`<script>const X = 1; const DATA = [{"proceso":"SA26-1","objeto":"Compra de \\"guantes\\" [lote 1]; final","estado":"EN PROCESO","fecha":"30/11/2026","docs":[{"url":"https://e.co/a.pdf"}]}]; f();</script>`, B);
    expect(a).toEqual([expect.objectContaining({ ref: "SA26-1", objeto: 'Compra de "guantes" [lote 1]; final', url: "https://e.co/a.pdf", publicado: "2026-11-30" })]);
  });
  it("en páginas de enlaces separa los avisos del menú y descarta javascript:", () => {
    const a = leerAvisos(`<a href="/x">Convocatorias</a><a href="/m">Manual de contratación 2026 e invitación pública</a><a href="javascript:alert(1)">Invitación pública 014 de 2026 compra</a>
      <a href='i14.pdf'><b>Invitación pública N.º 014 de 2026</b>: suministro de alimentos</a>`, B);
    expect(a.map((x) => [x.objeto, x.url])).toEqual([["Invitación pública N.º 014 de 2026 : suministro de alimentos", "https://entidad.gov.co/i14.pdf"]]);
  });
  it("no toma por aviso una tabla cualquiera", () => { expect(leerAvisos("<table><tr><th>Nombre</th><th>Cargo</th></tr><tr><td>Ana María Pérez</td><td>Gerente</td></tr></table>", B)).toEqual([]); });
  it("completa el objeto recortado con la página del aviso", () => {
    expect(completar("<div>Objeto:</div><div>CONTRATAR LA  EJECUCI&Oacute;N DE OBRAS DE ADECUACIÓN EN CALI</div>", "CONTRATAR LA EJECUCIÓN DE OBRAS...")).toBe("CONTRATAR LA EJECUCIÓN DE OBRAS DE ADECUACIÓN EN CALI");
    expect(completar("<p>Otra cosa</p>", "CONTRATAR LA EJECUCIÓN DE OBRAS...")).toBeNull();
  });
  it("entiende fechas y valores", () => {
    expect([fechaDe("21 de Diciembre de 2026"), fechaDe("5/3/2026"), fechaDe("12 sep 2026"), fechaDe("pronto"), fechaDe("40/13/2026")]).toEqual(["2026-12-21", "2026-03-05", "2026-09-12", null, null]);
    expect([plataDe("$1.500.000,50"), plataDe("N/A")]).toEqual([1500000, null]);
  });
  it("respeta robots.txt", () => {
    const r = "User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin/\nDisallow: /*.pdf$\nAllow: /admin/publico\n";
    expect(["/contratacion", "/admin/x", "/admin/publico", "/a/b.pdf", "/a/b.pdf?x"].map((p) => permitido(r, p))).toEqual([true, false, true, false, true]);
    expect(permitido("User-agent: *\nDisallow: /", "/x")).toBe(false); expect(permitido("User-agent: *\nDisallow:", "/x")).toBe(true);
  });
  it("no visita direcciones internas", async () => {
    for (const ip of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "192.168.0.4", "172.20.0.1", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "0.0.0.0"]) expect(esPrivada(ip), ip).toBe(true);
    for (const ip of ["190.24.1.1", "8.8.8.8", "2606:4700::1"]) expect(esPrivada(ip), ip).toBe(false);
    for (const u of ["http://127.0.0.1/x", "http://[::1]/", "http://2130706433/", "http://localhost/x", "file:///etc/passwd", "https://a:b@x.co/", "https://8.8.8.8:8080/", "hola"]) await expect(urlSegura(u), u).rejects.toThrow();
  });
});
