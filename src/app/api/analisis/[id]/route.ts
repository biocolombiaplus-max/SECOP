import { maybeCtx } from "@/lib/auth";
import { one } from "@/lib/db";
import { exportar } from "@/lib/export";
import { disposition } from "@/lib/files";
import { informe, type Analisis } from "@/lib/ia";
import { tieneIA, vencido } from "@/lib/planes";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await maybeCtx(), { id } = await params;
  const a = c && tieneIA(c.company) && (c.user.role === "admin" || !vencido(c.company)) && /^[0-9a-f-]{36}$/i.test(id) ? await one<Analisis>("select * from analyses where id=$1 and company_id=$2 and result is not null and state='listo'", [id, c.company.id]) : undefined;
  if (!c || !a) return new Response("No encontrado", { status: 404 });
  const b = await exportar(c.company, { title: "Análisis del pliego", body: informe(a) }, "pdf");
  return new Response(Buffer.from(b), { headers: { "content-type": "application/pdf", "content-disposition": disposition(`Análisis ${a.process.ref || "del pliego"}.pdf`), "cache-control": "no-store" } });
}
