import { maybeCtx } from "@/lib/auth";
import { one } from "@/lib/db";
import { MAX_FILE, safeName } from "@/lib/files";

const OK = /\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|zip|rar|7z|xml|p7z)$/i;
export async function POST(req: Request) {
  const c = await maybeCtx();
  if (!c) return Response.json({ error: "Tu sesión terminó. Ingresa de nuevo." }, { status: 401 });
  if (c.company.demo) return Response.json({ error: "En el demo no se suben archivos. En tu cuenta sí, hasta de 60 MB cada uno." }, { status: 403 });
  const b = await req.json().catch(() => null);
  const size = Number(b?.size), name = safeName(String(b?.name ?? ""));
  if (!Number.isInteger(size) || size <= 0) return Response.json({ error: "El archivo está vacío." }, { status: 400 });
  if (size > MAX_FILE) return Response.json({ error: "El archivo supera los 60 MB." }, { status: 413 });
  if (!OK.test(name)) return Response.json({ error: "Este tipo de archivo no está permitido. Usa PDF, Office, imágenes o ZIP." }, { status: 415 });
  const ext = name.split(".").pop()!.toLowerCase();
  const mime = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }[ext] ?? "application/octet-stream";
  return Response.json(await one("insert into files(company_id,name,mime,size) values($1,$2,$3,$4) returning id", [c.company.id, name, mime, size]));
}
