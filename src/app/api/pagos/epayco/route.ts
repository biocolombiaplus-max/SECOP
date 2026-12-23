import { procesarAviso, type Aviso } from "@/lib/pagos";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
async function leer(req: Request): Promise<Aviso> {
  const a: Aviso = Object.fromEntries(new URL(req.url).searchParams);
  if (req.method !== "POST") return a;
  const texto = (await req.text()).slice(0, 50000);
  if (req.headers.get("content-type")?.includes("json")) { try { for (const [k, v] of Object.entries(JSON.parse(texto))) a[k] = String(v ?? ""); } catch { /* cuerpo inválido: fallará la firma */ } }
  else for (const [k, v] of new URLSearchParams(texto)) a[k] = v;
  return a;
}
async function recibir(req: Request) {
  try { const { status } = await procesarAviso(await leer(req)); return new Response(status === 200 ? "OK" : "No válido", { status }); }
  // Con un 500, ePayco vuelve a enviar el aviso.
  catch (e) { console.error("[pagos] aviso", e instanceof Error ? e.message : e); return new Response("Error", { status: 500 }); }
}
export { recibir as GET, recibir as POST };
