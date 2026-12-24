import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { Membrete } from "./docx";
import { imageSize } from "./image";
import { parse, type Firmas, type Run } from "./markup";

const W = 612, H = 792, MX = 72, TOP = 124, BOT = 70, ANCHO = W - 2 * MX;
const TINTA = rgb(0.07, 0.09, 0.17), GRIS = rgb(0.33, 0.36, 0.46), LINEA = rgb(0.73, 0.75, 0.82), MARCA = rgb(1, 0.93, 0.45);
interface Tok { text: string; font: PDFFont; miss?: boolean }

export async function toPdf(body: string, m: Membrete, title: string, firmas: Firmas = {}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title); pdf.setAuthor(m.empresa); pdf.setLanguage("es-CO");
  const reg = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const soportados = new Set(reg.getCharacterSet());
  // La fuente estándar no tiene todos los símbolos: se sustituyen para que el PDF nunca falle.
  const limpio = (s: string) => [...s.replace(/[\u00a0\u202f\u2009]/g, " ").replace(/→/g, "->").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/\t/g, " ").normalize("NFC")]
    .map((c) => (soportados.has(c.codePointAt(0)!) ? c : "?")).join("");
  // pdf-lib mide con kerning pero dibuja sin él: se suma letra por letra para que los espacios queden exactos.
  const memo = new Map<string, number>();
  const mide = (f: PDFFont, t: string, size: number) => {
    let w = 0;
    for (const ch of t) {
      const k = (f === bold ? "b" : "r") + ch;
      let v = memo.get(k);
      if (v === undefined) memo.set(k, (v = f.widthOfTextAtSize(ch, 1)));
      w += v;
    }
    return w * size;
  };
  const dim = m.logo && imageSize(m.logo);
  const logo = m.logo && dim ? await (dim.type === "png" ? pdf.embedPng(m.logo) : pdf.embedJpg(m.logo)).catch(() => null) : null;

  const fs = new Map(await Promise.all(Object.entries(firmas).map(async ([k, f]) => [k, await pdf.embedPng(Buffer.from(f.img, "base64"))] as const)));
  let page: PDFPage, y = 0, ns = 0;
  const nueva = () => {
    page = pdf.addPage([W, H]);
    if (logo && dim) {
      const k = Math.min(130 / dim.w, 44 / dim.h);
      page.drawImage(logo, { x: MX, y: H - 40 - dim.h * k, width: dim.w * k, height: dim.h * k });
    } else page.drawText(limpio(m.empresa).slice(0, 60), { x: MX, y: H - 62, size: 13, font: bold, color: TINTA });
    page.drawText(limpio(`${m.empresa} · NIT ${m.nit}`).slice(0, 100), { x: MX, y: H - 98, size: 8.5, font: reg, color: GRIS });
    page.drawLine({ start: { x: MX, y: H - 105 }, end: { x: W - MX, y: H - 105 }, thickness: 0.6, color: LINEA });
    y = H - TOP;
  };
  nueva();
  const cabe = (h: number) => { if (y - h < BOT) nueva(); };

  const lineas = (rs: Run[], size: number, ancho: number, todoNegrita = false): Tok[][] => {
    const out: Tok[][] = [[]];
    let x = 0;
    for (const r of rs) {
      const font = r.bold || todoNegrita ? bold : reg;
      for (let w of limpio(r.text).split(/(\s+)/)) {
        if (!w) continue;
        let an = mide(font, w, size);
        if (x + an > ancho && x > 0) { out.push([]); x = 0; if (/^\s+$/.test(w)) continue; }
        while (an > ancho && w.length > 1) {
          let k = w.length;
          while (k > 1 && mide(font, w.slice(0, k), size) > ancho) k--;
          out[out.length - 1].push({ text: w.slice(0, k), font, miss: r.missing }); out.push([]);
          w = w.slice(k); an = mide(font, w, size);
        }
        out[out.length - 1].push({ text: w, font, miss: r.missing }); x += an;
      }
    }
    return out;
  };
  const ancho = (l: Tok[], size: number) => l.reduce((a, t) => a + mide(t.font, t.text, size), 0);
  const pinta = (l: Tok[], x: number, yy: number, size: number) => {
    for (const t of l) {
      const w = mide(t.font, t.text, size);
      if (t.miss) page.drawRectangle({ x, y: yy - 2, width: w, height: size + 2, color: MARCA });
      page.drawText(t.text, { x, y: yy, size, font: t.font, color: TINTA });
      x += w;
    }
  };
  const parrafo = (rs: Run[], o: { size?: number; x?: number; centro?: boolean; neg?: boolean; antes?: number; despues?: number } = {}) => {
    const size = o.size ?? 10.5, lh = size * 1.42, x = o.x ?? MX, an = W - MX - x;
    if (y < H - TOP) y -= o.antes ?? 0;
    lineas(rs, size, an, o.neg).forEach((l) => { cabe(lh); y -= lh; pinta(l, o.centro ? x + (an - ancho(l, size)) / 2 : x, y, size); });
    y -= o.despues ?? 7;
  };

  const bs = parse(body);
  for (const [i, b] of bs.entries()) {
    if (b.t === "h1") parrafo(b.runs.map((r) => ({ ...r, text: r.text.toUpperCase() })), { size: 13, centro: true, neg: true, despues: 14 });
    else if (b.t === "h2") { cabe(60); parrafo(b.runs, { size: 11.5, neg: true, antes: 8, despues: 5 }); }
    else if (b.t === "p") {
      const f = bs[i + 1];
      if (f?.t === "sign") cabe((fs.has(String(ns)) ? 104 : 80) + f.lines.length * 15); // "Atentamente" nunca queda lejos de la firma
      parrafo(b.runs, b.junto ? { despues: 0 } : {});
    }
    else if (b.t === "li") { cabe(15); page!.drawText("•", { x: MX + 6, y: y - 14.9, size: 10.5, font: reg, color: TINTA }); parrafo(b.runs, { x: MX + 20, despues: 4 }); }
    else if (b.t === "break") nueva();
    else if (b.t === "sign") {
      const im = fs.get(String(ns++)), alto = im ? 68 : 44;
      cabe(alto + b.lines.length * 14 + 12); y -= alto;
      if (im) { const k = Math.min(190 / im.width, 60 / im.height); page!.drawImage(im, { x: MX + 8, y: y - 3, width: im.width * k, height: im.height * k }); }
      page!.drawLine({ start: { x: MX, y }, end: { x: MX + 220, y }, thickness: 0.8, color: TINTA });
      b.lines.forEach((l) => parrafo(l, { size: 10, despues: 0 }));
      y -= 12;
    } else {
      const n = b.rows[0].length, size = n > 5 ? 7.8 : 9, lh = size * 1.35, pad = 5;
      // Las columnas se reparten según su contenido, con mínimos y máximos razonables.
      const peso = b.rows[0].map((_, i) => Math.min(46, Math.max(...b.rows.map((r) => {
        const t = r[i].map((x) => x.text).join("");
        return Math.max(t.length * 0.8, ...t.split(/\s+/).map((w) => w.length + 3));
      }), 5)));
      const s = peso.reduce((a, c) => a + c, 0), an = peso.map((p) => (ANCHO * p) / s);
      for (const r of b.rows) {
        const cs = r.map((c, i) => lineas(c, size, an[i] - 2 * pad));
        const h = Math.min(Math.max(...cs.map((c) => c.length)) * lh + 2 * pad, H - TOP - BOT);
        cabe(h);
        let x = MX;
        cs.forEach((c, i) => {
          page!.drawRectangle({ x, y: y - h, width: an[i], height: h, borderColor: LINEA, borderWidth: 0.6 });
          c.slice(0, Math.floor((h - 2 * pad) / lh + 0.01)).forEach((l, k) => pinta(l, x + pad, y - pad - size - k * lh + 1, size));
          x += an[i];
        });
        y -= h;
      }
      y -= 12;
    }
  }
  const ps = pdf.getPages();
  ps.forEach((p, i) => {
    const t = limpio(`${m.contacto}   |   Página ${i + 1} de ${ps.length}`);
    const size = Math.min(8, (8 * ANCHO) / mide(reg, t, 8));
    p.drawText(t, { x: (W - mide(reg, t, size)) / 2, y: 38, size, font: reg, color: GRIS });
  });
  return pdf.save();
}
