// Toma las pantallas del manual entrando al demo, con procesos reales.
// Uso: node manual/capturas.cjs <dirección de la app> <carpeta de salida>
const { chromium } = require("playwright");
const fs = require("node:fs");
const U = process.argv[2], OUT = process.argv[3];
const LIMPIO = ".guia,.guia-b,.demo-b{display:none!important}.main:has(.guia){padding-bottom:24px!important}*{caret-color:transparent!important}";
const SOLO = LIMPIO + ".side{display:none!important}.shell{display:block!important}.main{padding:22px 26px!important;max-width:none!important}";
const datos = {};
/** Una firma de ejemplo, dibujada con el puntero. */
const TRAZOS = [[46, (t) => [0.16 + 0.2 * t + 0.075 * Math.sin(t * 15), 0.42 - 0.28 * Math.sin(t * 3.1) * Math.cos(t * 9)]], [60, (t) => [0.36 + 0.4 * t, 0.45 + 0.13 * Math.sin(t * 26) * (1 - t * 0.7)]], [26, (t) => [0.2 + 0.62 * t, 0.7 - 0.1 * t + 0.05 * Math.sin(t * 4)]]];
async function firma(p) {
  await p.click('button:has-text("Firmar con el dedo")'); await p.waitForSelector(".fm-d[open] canvas");
  const b = await p.locator(".fm-d canvas").boundingBox();
  for (const [n, f] of TRAZOS) for (let i = 0; i < n; i++) { const [x, y] = f(i / (n - 1)); await p.mouse.move(b.x + x * b.width, b.y + y * b.height); if (!i) await p.mouse.down(); if (i === n - 1) await p.mouse.up(); }
}

async function foto(p, n, { url, h = 700, antes, pins = [], desde, css = SOLO, w, margen = 16, x: x0 = 0, y: yy }) {
  if (url) await p.goto(U + url, { waitUntil: "networkidle" });
  if (css) await p.addStyleTag({ content: css });
  if (antes) await antes(p);
  // Una entidad publicó su proceso sin la primera letra: en el manual se lee completo.
  await p.evaluate(() => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) w.currentNode.nodeValue = w.currentNode.nodeValue.replace(/^NTERVENTOR/, "INTERVENTOR"); });
  await p.waitForTimeout(500);
  const vp = p.viewportSize(), ancho = w ?? vp.width;
  const y0 = yy ?? (desde ? Math.max(0, (await p.locator(desde).first().boundingBox()).y + (await p.evaluate(() => scrollY)) - margen) : 0);
  const alto = Math.min(h, (await p.evaluate(() => document.documentElement.scrollHeight)) - y0);
  datos[n] = { w: ancho, h: alto, pins: [] };
  for (const s of pins) {
    const b = await p.locator(s).first().boundingBox({ timeout: 4000 }).catch(() => null);
    const y = b && b.y + (await p.evaluate(() => scrollY)) - y0;
    if (!b || y > alto - 8) console.log("SIN PIN", n, s, y);
    else datos[n].pins.push([Math.round((1000 * (b.x - x0)) / ancho) / 10, Math.round((1000 * y) / alto) / 10]);
    if (!b || y > alto - 8) datos[n].pins.push(null);
  }
  await p.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 74, fullPage: vp.width > 500, // la barra del celular va fija abajo
    clip: { x: x0, y: y0, width: ancho, height: alto } });
}

(async () => {
  const b = await chromium.launch();
  const ctx = async (o) => { const c = await b.newContext({ locale: "es-CO", timezoneId: "America/Bogota", colorScheme: "light", deviceScaleFactor: 2, ...o }); const p = await c.newPage(); p.setDefaultTimeout(30000); await p.goto(U + "/demo"); await p.click("button"); await p.waitForURL("**/inicio"); await p.waitForSelector(".kpis"); return p; };
  const [p, m, g] = await Promise.all([ctx({ viewport: { width: 1140, height: 900 } }), ctx({ viewport: { width: 390, height: 780 } }), ctx({ viewport: { width: 1280, height: 800 } })]);
  const intenta = async (n, f) => { try { await f(); } catch (e) { console.log("FALLO", n, e.message.split("\n")[0]); } };
  const h2 = (t) => `h2:has-text("${t}")`;

  const grande = (async () => {
    await intenta("menu", () => foto(g, "menu", { url: "/inicio", h: 800, css: LIMPIO, pins: [".nav", ".main h1", ".top .btn", ".who"] }));
  })();
  const movil = (async () => {
    await intenta("m1", () => foto(m, "m1", { url: "/inicio", h: 780, css: LIMPIO }));
    await intenta("m2", () => foto(m, "m2", { url: "/oportunidades", h: 780, css: LIMPIO }));
    await intenta("m3", () => foto(m, "m3", { url: "/inicio", h: 780, css: LIMPIO, antes: (x) => x.click(".tab-m") }));
    const q = await (await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })).newPage();
    await intenta("m4", async () => {
      await m.goto(U + "/generador", { waitUntil: "networkidle" }); await m.locator(".list a.li").first().click(); await m.waitForURL("**/generador/*"); await m.waitForLoadState("networkidle"); await m.addStyleTag({ content: LIMPIO });
      await firma(m); await foto(m, "m4", { css: "", h: 780 });
    });
    await intenta("m0", () => foto(q, "m0", { url: "/", h: 780, css: "" }));
    const l = await (await b.newContext({ viewport: { width: 1060, height: 800 }, deviceScaleFactor: 2 })).newPage();
    await intenta("cuenta", () => foto(l, "cuenta", { url: "/?plan=profesional", h: 720, css: "", desde: "#cuenta", margen: 0, pins: [".lp-seg", "[name=name]", "[name=datos]", ".lp-form button"] }));
  })();

  await intenta("inicio", () => foto(p, "inicio", { url: "/inicio", h: 880, pins: [".kpis", h2("Cierran pronto"), h2("Nuevas para ti"), h2("Documentos por renovar")] }));
  await intenta("empresa", () => foto(p, "empresa", { url: "/empresa", h: 1005, pins: ["[name=name]", "#empresa button", h2("Logo"), h2("Información lista")] }));
  await intenta("perfil", () => foto(p, "perfil", { h: 560, css: "", desde: "#perfil", w: 800, pins: ["[name=keywords]", "[name=unspsc]", "[name=min]"] }));
  await intenta("documentos", () => foto(p, "documentos", { url: "/documentos", h: 700, pins: [".top .btn", "[name=b]", "table .tag", "table td.r"] }));
  await intenta("buscar", () => foto(p, "buscar", { url: "/buscar", h: 800, pins: [".fuentes", "#filtros [name=q]", ".ficha .hoja", ".ficha .btn", ".top .btn"] }));
  await intenta("plan", () => foto(p, "plan", { url: "/buscar?q=reactivos&fuente=plan", h: 640, antes: (x) => x.evaluate(() => {
    // Solo correos institucionales: el manual no publica los de personas.
    document.querySelectorAll(".ficha").forEach((f) => { if (!/(contratacion|relacionamiento|compras|contactenos|juridica|adquisiciones)[^\s]*@/.test(f.textContent)) f.remove(); });
  }), pins: ['.fuentes a[aria-current]', ".ficha .hoja", ".ficha a[href^=mailto]", ".ficha .val"] }));
  await g.goto(U + "/oportunidades"); const ids = await g.locator('a[href^="/proceso/CO1"]').evaluateAll((x) => [...new Set(x.map((a) => a.getAttribute("href")))]);
  await intenta("oportunidades", () => foto(p, "oportunidades", { url: "/oportunidades", h: 640, pins: ["nav.checks", ".ficha .meta .tag:has-text('Afinidad')", '.ficha button:has-text("Descartar")', '.ficha button:has-text("Postularme")'] }));
  for (const u of ids) { await p.goto(U + u, { waitUntil: "networkidle" }); if (await p.locator("text=del presupuesto es el valor típico").count() && !(await p.locator("aside >> text=Sin valor").count())) { datos.proceso_url = u; break; } }
  await intenta("proceso", () => foto(p, "proceso", { h: 1040, pins: [h2("Datos del proceso"), h2("A qué precio se gana"), h2("Documentos publicados"), "aside .hoja", h2("Afinidad"), 'aside button:has-text("Postularme"), aside a.btn.pri'] }));
  await intenta("alerta", () => foto(p, "alerta", { url: "/alertas/editar?name=Laboratorio+cl%C3%ADnico&q=laboratorio+cl%C3%ADnico%2C+reactivos%2C+toma+de+muestras&unspsc=85121800%2C+41116000", h: 1290, w: 912, antes: (x) => x.fill("[name=recipients]", "licitaciones@tuempresa.com"), pins: ["[name=name]", "[name=q]", "[name=min]", "fieldset >> nth=1", "[name=recipients]", "[name=frequency]"] }));
  await intenta("alertas", () => foto(p, "alertas", { url: "/alertas", h: 860, pins: [".top .btn", 'button:has-text("Revisar ahora")', 'button:has-text("Pausar")', ".tpl"] }));
  await intenta("tablero", () => foto(p, "tablero", { url: "/postulaciones", h: 560, pins: [".col header", ".card .tag", ".card .bar", ".card select"] }));
  const prep = p.locator(".col").nth(1).locator(".card a"), afin = prep.filter({ hasText: /reactivos|insumos|equipos/i }); await ((await afin.count()) ? afin : prep).first().click(); await p.waitForURL("**/postulaciones/*"); await p.waitForLoadState("networkidle");
  const bid = p.url().replace(U, "");
  await intenta("requisitos", () => foto(p, "requisitos", { url: bid, h: 1000, css: SOLO + ".top h1{font-size:17px!important}", pins: [".item .box", '.item button:has-text("Generar")', '.item button:has-text("Adjuntar"), .item button:has-text("Cambiar")', ".tag.hot, .item a.row", ".top select", ".top .btn.pri"] }));
  await intenta("cotizador", () => foto(p, "cotizador", { css: "", w: 800, h: 620, desde: `section:has(${h2("Cotizador")})`, pins: [`section:has(${h2("Cotizador")}) table input`, 'button:has-text("Agregar ítem")', 'section:has(h2:has-text("Cotizador")) .strong:has-text("$") >> nth=-1', 'button:has-text("Guardar cotización")'] }));
  await intenta("comparar", async () => {
    for (const [k, v] of [["liquidez", "1,5"], ["endeudamiento", "60"], ["cobertura", "3"], ["roe", "5"], ["roa", "10"], ["experiencia", "300"]]) await p.fill(`[name=${k}]`, v);
    await p.click('button:has-text("Comparar")'); await p.waitForTimeout(2500);
    await foto(p, "comparar", { url: bid, w: 800, h: 760, desde: `section:has(${h2("¿Cumples")})`, pins: ["[name=liquidez]", `section:has(${h2("¿Cumples")}) .tag`, 'button:has-text("Comparar")'] });
  });
  await intenta("galeria", () => foto(p, "galeria", { url: "/generador", h: 720, pins: [".main select", ".tpl button", ".top .btn"] }));
  await intenta("editor", async () => {
    await p.goto(U + bid, { waitUntil: "networkidle" });
    const ya = p.locator('.item a[href^="/generador/"]');
    if (await ya.count()) await ya.first().click(); else await p.locator('.item button:has-text("Generar")').first().click();
    await p.waitForURL("**/generador/*"); await p.waitForLoadState("networkidle");
    await foto(p, "editor", { h: 760, pins: ["textarea", ".paper", 'button:has-text("Firmar con el dedo")', 'button:has-text("Descargar Word")'] });
    await intenta("firma", async () => {
      await firma(p); const d = await p.locator(".fm-d").boundingBox();
      await p.addStyleTag({ content: "dialog::backdrop{background:#f1f3f9!important}" });
      await foto(p, "firma", { css: "", x: d.x, y: d.y, w: d.width, h: d.height, pins: [".tintas", ".fm-d canvas", ".fm-b", ".fm-f .firmar"] });
      await p.click(".fm-f .firmar"); await p.waitForSelector(".sgw img");
    });
    // El celular usa el mismo documento, ya firmado.
    await intenta("firmado", async () => { const w = p.locator(".sgw"); await w.scrollIntoViewIfNeeded(); await p.addStyleTag({ content: ".paper{max-height:none!important;position:static!important}" }); await p.waitForTimeout(300); const c = await p.locator(".paper").boundingBox(), s = await w.boundingBox(), y = s.y + (await p.evaluate(() => scrollY)); await foto(p, "firmado", { css: "", x: c.x, y: y - 64, w: c.width, h: s.height + 80, pins: [".sgw img", ".sg-i"] }); });
  });
  await intenta("agenda", () => foto(p, "agenda", { url: "/agenda", h: 640, antes: async (x) => { await x.click('a:has-text("Mes siguiente")'); await x.waitForURL("**mes=**"); await x.waitForLoadState("networkidle"); await x.addStyleTag({ content: SOLO }); }, pins: [".top .btn", ".ev:not(.doc)", ".ev.doc"] }));
  await intenta("mercado", () => foto(p, "mercado", { url: "/mercado?q=reactivos+de+laboratorio&anio=2026", h: 900, pins: ["[name=q]", "[name=proveedor]", ".kpis", h2("Entidades que más compran"), h2("Proveedores que más venden")] }));
  await intenta("vencen", () => foto(p, "vencen", { url: "/mercado/vencen?q=reactivos%2C+laboratorio+cl%C3%ADnico&meses=6&min=100000000&pagina=2", h: 900, pins: ["[name=q]", "[name=meses]", ".ficha .hoja", ".ficha p a", '.ficha .btn:has-text("Avisarme")'] }));
  await intenta("ia", async () => { await p.goto(U + "/ia"); await p.locator(".main .li").first().click(); await p.waitForSelector(".ia-r"); await foto(p, "ia", { h: 860, pins: [".ia-g", ".ia-r ul", h2("Tu plan para ganar"), h2("Pasa a la acción"), ".top a.btn"] }); });
  await intenta("rivales", async () => {
    await p.goto(U + "/mercado/competidores", { waitUntil: "networkidle" });
    for (let i = 1; i < 3; i++) { await p.locator('button:has-text("Vigilar")').first().click(); await p.waitForFunction((n) => document.querySelectorAll('[aria-label^="Dejar de vigilar"]').length === n, i); }
    await foto(p, "rivales", { url: "/mercado/competidores", h: 1180, pins: ["[name=b]", 'button:has-text("Vigilar")', h2("Vigilas a"), h2("Lo último que firmaron")] });
  });
  await Promise.all([grande, movil]);
  fs.writeFileSync(`${OUT}/datos.json`, JSON.stringify(datos));
  await b.close();
})().catch((e) => { console.log(e); process.exit(1); });
