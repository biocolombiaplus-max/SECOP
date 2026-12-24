import { AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, Packer, PageBreak, PageNumber, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { imageSize } from "./image";
import { parse, type Firmas, type Run } from "./markup";

export interface Membrete { empresa: string; nit: string; contacto: string; logo?: Uint8Array }

const tr = (r: Run[], extra: object = {}) => r.map((x) => new TextRun({ text: x.text, bold: x.bold, highlight: x.missing ? "yellow" : undefined, ...extra }));
const line = { style: BorderStyle.SINGLE, size: 4, color: "B9BFD1" };
const ANCHO = 9360;

export async function toDocx(body: string, m: Membrete, title: string, firmas: Firmas = {}): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];
  const bs = parse(body);
  let ns = 0;
  for (const [i, b] of bs.entries()) {
    if (b.t === "h1") children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 280 }, children: b.runs.map((x) => new TextRun({ text: x.text.toUpperCase(), bold: true, size: 26 })) }));
    else if (b.t === "h2") children.push(new Paragraph({ keepNext: true, spacing: { before: 240, after: 100 }, children: b.runs.map((x) => new TextRun({ text: x.text, bold: true, size: 24 })) }));
    else if (b.t === "p") children.push(new Paragraph({ keepNext: bs[i + 1]?.t === "sign", spacing: { after: b.junto ? 0 : 140, line: 276 }, children: tr(b.runs) }));
    else if (b.t === "li") children.push(new Paragraph({ numbering: { reference: "vinetas", level: 0 }, spacing: { after: 90, line: 276 }, children: tr(b.runs) }));
    else if (b.t === "break") children.push(new Paragraph({ children: [new PageBreak()] }));
    else if (b.t === "sign") {
      const f = firmas[String(ns++)], data = f && Buffer.from(f.img, "base64"), d = data && imageSize(data);
      if (d) { const k = Math.min(250 / d.w, 80 / d.h); children.push(new Paragraph({ keepNext: true, spacing: { before: 300, after: 0 }, indent: { left: 140 }, children: [new ImageRun({ type: "png", data, transformation: { width: Math.round(d.w * k), height: Math.round(d.h * k) } })] })); }
      children.push(new Paragraph({ keepNext: true, spacing: { before: d ? 0 : 800 }, children: [new TextRun("_______________________________________")] }));
      b.lines.forEach((l, j) => children.push(new Paragraph({ keepNext: j < b.lines.length - 1, children: tr(l) })));
      children.push(new Paragraph({}));
    } else {
      const w = Math.floor(ANCHO / b.rows[0].length);
      children.push(new Table({
        width: { size: ANCHO, type: WidthType.DXA }, columnWidths: b.rows[0].map(() => w),
        rows: b.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c) => new TableCell({
          width: { size: w, type: WidthType.DXA }, borders: { top: line, bottom: line, left: line, right: line },
          margins: { top: 70, bottom: 70, left: 100, right: 100 }, children: [new Paragraph({ children: tr(c, { size: 19 }) })],
        })) })),
      }), new Paragraph({ spacing: { after: 100 } }));
    }
  }
  const dim = m.logo && imageSize(m.logo);
  const head: Paragraph[] = [];
  if (m.logo && dim) {
    const k = Math.min(170 / dim.w, 60 / dim.h);
    head.push(new Paragraph({ children: [new ImageRun({ type: dim.type, data: m.logo, transformation: { width: Math.round(dim.w * k), height: Math.round(dim.h * k) } })] }));
  } else head.push(new Paragraph({ children: [new TextRun({ text: m.empresa, bold: true, size: 24 })] }));
  head.push(new Paragraph({ spacing: { after: 200 }, border: { bottom: { ...line, space: 6 } }, children: [new TextRun({ text: `${m.empresa} · NIT ${m.nit}`, size: 17, color: "545B75" })] }));

  const doc = new Document({
    title, creator: m.empresa,
    styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
    numbering: { config: [{ reference: "vinetas", levels: [{ level: 0, format: "bullet", text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1200, left: 1440, right: 1440 } } },
      headers: { default: new Header({ children: head }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${m.contacto}   |   Página `, size: 16, color: "545B75" }), new TextRun({ size: 16, color: "545B75", children: [PageNumber.CURRENT, " de ", PageNumber.TOTAL_PAGES] })] })] }) },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}
