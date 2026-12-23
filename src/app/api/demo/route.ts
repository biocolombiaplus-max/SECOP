import { FILTROS_VACIOS, buscar, contar } from "@/lib/secop";
import { countdown } from "@/lib/format";
/** Búsqueda pública de la página de ventas: pocos resultados y en caché, sin datos de clientes. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").replace(/[,;\n]/g, " ").trim().toLowerCase().slice(0, 60);
  const f = { ...FILTROS_VACIOS, q };
  try {
    const [t, r] = await Promise.all([contar(f), buscar(f, { limite: 12 })]);
    const procesos = r.procesos.filter((p) => countdown(p.cierre) !== "Cerrado").sort((a, b) => Number(!!b.precio) - Number(!!a.precio)).slice(0, 3)
      .map((p) => ({ id: p.id, entidad: p.entidad, objeto: (p.descripcion || p.nombre).slice(0, 170), precio: p.precio, cierre: p.cierre, depto: p.depto }));
    return Response.json({ total: t.total, procesos }, { headers: { "cache-control": "public, s-maxage=900, stale-while-revalidate=3600" } });
  } catch { return Response.json({ error: true }, { status: 503 }); }
}
