import { maybeCtx } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { CHUNK, chunksOf, disposition, fileOf } from "@/lib/files";

type P = { params: Promise<{ id: string }> };
const esId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function PUT(req: Request, { params }: P) {
  const c = await maybeCtx(), { id } = await params;
  if (!c) return Response.json({ error: "Tu sesión terminó. Ingresa de nuevo." }, { status: 401 });
  if (c.company.demo) return Response.json({ error: "En el demo no se suben archivos." }, { status: 403 });
  const f = esId(id) ? await one<{ size: number }>("select size from files where id=$1 and company_id=$2 and not complete", [id, c.company.id]) : undefined;
  if (!f) return Response.json({ error: "No encontramos esta subida." }, { status: 404 });
  const i = Number(new URL(req.url).searchParams.get("i")), n = Math.ceil(f.size / CHUNK);
  const data = Buffer.from(await req.arrayBuffer());
  if (!Number.isInteger(i) || i < 0 || i >= n || data.length !== Math.min(CHUNK, f.size - i * CHUNK)) return Response.json({ error: "El archivo llegó incompleto. Intenta de nuevo." }, { status: 400 });
  await q("insert into file_chunks(file_id,idx,data) values($1,$2,$3) on conflict(file_id,idx) do update set data=excluded.data", [id, i, data]);
  await q("update files set complete=true where id=$1 and (select count(*) from file_chunks where file_id=$1)=$2", [id, n]);
  return Response.json({ ok: true });
}
export async function GET(req: Request, { params }: P) {
  const c = await maybeCtx(), { id } = await params;
  const f = c && esId(id) ? await fileOf(id, c.company.id) : undefined;
  if (!f) return new Response("No encontrado", { status: 404 });
  const it = chunksOf(id);
  const body = new ReadableStream<Uint8Array>({ async pull(k) { const { value, done } = await it.next(); if (done) k.close(); else k.enqueue(value); } });
  const inline = /^(application\/pdf|image\/)/.test(f.mime) && !new URL(req.url).searchParams.has("descargar");
  return new Response(body, { headers: { "content-type": f.mime, "content-disposition": disposition(f.name, inline), "cache-control": "private, max-age=3600" } });
}
