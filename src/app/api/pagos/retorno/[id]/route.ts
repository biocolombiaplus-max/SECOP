import { procesarRetorno } from "@/lib/pagos";
export const dynamic = "force-dynamic";
async function volver(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let ref = new URL(req.url).searchParams.get("ref_payco");
  if (!ref && req.method === "POST") ref = new URLSearchParams((await req.text()).slice(0, 20000)).get("ref_payco");
  // Si aún no hay respuesta, la página espera la confirmación que llega por aparte.
  if (ref) await procesarRetorno(ref.slice(0, 100)).catch((e) => console.error("[pagos] retorno", e instanceof Error ? e.message : e));
  return new Response(null, { status: 303, headers: { location: `/pagar/${encodeURIComponent(id)}?volvio=1` } });
}
export { volver as GET, volver as POST };
