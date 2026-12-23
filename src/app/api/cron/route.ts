import { correrTodo } from "@/lib/alerts";
import { safeEqual } from "@/lib/crypto";

export const maxDuration = 300;
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s) return Response.json({ error: "Falta la variable CRON_SECRET" }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${s}`)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const r = await correrTodo();
  // El repositorio puede ser público: el registro solo muestra conteos, no nombres.
  if (r.errores.length) console.error("[alertas]", r.errores);
  return Response.json({ ...r, errores: r.errores.length }, { status: r.errores.length ? 207 : 200 });
}
