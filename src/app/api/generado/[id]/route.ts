import { maybeCtx } from "@/lib/auth";
import { one } from "@/lib/db";
import { exportar } from "@/lib/export";
import { disposition } from "@/lib/files";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await maybeCtx(), { id } = await params;
  const g = c && /^[0-9a-f-]{36}$/i.test(id) ? await one<{ title: string; body: string }>("select title,body from generated where id=$1 and company_id=$2", [id, c.company.id]) : undefined;
  if (!c || !g) return new Response("No encontrado", { status: 404 });
  const fmt = new URL(req.url).searchParams.get("f") === "docx" ? "docx" : "pdf";
  const b = await exportar(c.company, g, fmt);
  return new Response(Buffer.from(b), { headers: {
    "content-type": fmt === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "content-disposition": disposition(`${g.title}.${fmt}`), "cache-control": "no-store" } });
}
