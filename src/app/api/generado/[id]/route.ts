import { PDFDocument, PDFName } from "pdf-lib";
import { maybeCtx } from "@/lib/auth";
import { one } from "@/lib/db";
import type { Firmas } from "@/lib/docs/markup";
import { exportar } from "@/lib/export";
import { disposition } from "@/lib/files";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await maybeCtx(), { id } = await params;
  const g = c && /^[0-9a-f-]{36}$/i.test(id) ? await one<{ title: string; body: string; signatures: Firmas }>("select title,body,signatures from generated where id=$1 and company_id=$2", [id, c.company.id]) : undefined;
  if (!c || !g) return new Response("No encontrado", { status: 404 });
  const u = new URL(req.url).searchParams, imprimir = u.has("imprimir");
  const fmt = !imprimir && u.get("f") === "docx" ? "docx" : "pdf";
  let b = await exportar(c.company, g, fmt);
  if (imprimir) { // El PDF pide abrir la ventana de impresión en los visores que lo permiten.
    const d = await PDFDocument.load(b);
    d.catalog.set(PDFName.of("OpenAction"), d.context.obj({ Type: "Action", S: "Named", N: "Print" })); b = await d.save();
  }
  return new Response(Buffer.from(b), { headers: {
    "content-type": fmt === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "content-disposition": disposition(`${g.title}.${fmt}`, imprimir), "cache-control": "no-store" } });
}
