import JSZip from "jszip";
import { maybeCtx } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { estadoFirma } from "@/lib/docs/markup";
import { exportar, membrete } from "@/lib/export";
import { disposition, readFile, safeName } from "@/lib/files";
import { date } from "@/lib/format";
import type { Proceso } from "@/lib/secop";

export const maxDuration = 120;
/** Arma el expediente: cada requisito numerado, con su documento cargado o generado. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await maybeCtx(), { id } = await params;
  const b = c && /^[0-9a-f-]{36}$/i.test(id) ? await one<{ data: Proceso; deadline: Date | null }>("select data,deadline from bids where id=$1 and company_id=$2", [id, c.company.id]) : undefined;
  if (!c || !b) return new Response("No encontrado", { status: 404 });
  const items = await q<any>(`select i.title,i.done,(select coalesce(jsonb_agg(jsonb_build_object('fid',f.id,'fname',f.name,'name',d.name) order by d.id is distinct from i.document_id, array_position(i.extra,d.id)),'[]') from documents d join files f on f.id=d.file_id where d.company_id=$2 and (d.id=i.document_id or d.id=any(i.extra))) docs,g.title gtitle,g.body gbody,g.signatures gsig from bid_items i
    left join generated g on g.id=i.generated_id and g.company_id=$2 where i.bid_id=$1 order by i.position`, [id, c.company.id]);
  const otros = await q<any>("select d.name,f.id fid,f.name fname from documents d join files f on f.id=d.file_id where d.bid_id=$1 and d.company_id=$2 and not d.archived and not exists(select 1 from bid_items i where i.bid_id=$1 and (i.document_id=d.id or d.id=any(i.extra)))", [id, c.company.id]);
  const zip = new JSZip(), m = await membrete(c.company), idx: string[] = [];
  const ext = (n: string) => (/\.[a-z0-9]{1,5}$/i.exec(n)?.[0] ?? "").toLowerCase();
  let n = 0;
  for (const i of items) {
    const k = String(++n).padStart(2, "0"), base = `${k} - ${safeName(i.title)}`, hay: string[] = [];
    // Con varios documentos, cada uno lleva su número y su nombre: 05.1, 05.2…
    for (const [j, d] of (i.docs as { fid: string; fname: string; name: string }[]).entries()) zip.file(i.docs.length > 1 ? `${k}.${j + 1} - ${safeName(d.name)}${ext(d.fname)}` : base + ext(d.fname), await readFile(d.fid));
    if (i.docs.length) hay.push(i.docs.length > 1 ? `${i.docs.length} documentos cargados` : "documento cargado");
    if (i.gbody) { zip.file(`${base}${i.docs.length ? " (generado)" : ""}.pdf`, await exportar(c.company, { title: i.gtitle, body: i.gbody, signatures: i.gsig }, "pdf", m)); const e = estadoFirma(i.gbody, Object.keys(i.gsig).length); hay.push(e === "firmado" ? "documento generado y firmado" : e ? "documento generado, falta una firma" : "documento generado, revisar y firmar"); }
    idx.push(`${k}. ${i.title}: ${hay.join(" y ") || (i.done ? "marcado como listo, sin archivo" : "PENDIENTE")}`);
  }
  const usados = new Set<string>();
  for (const o of otros) {
    let nom = safeName(o.name) + ext(o.fname);
    for (let k = 2; usados.has(nom); k++) nom = `${safeName(o.name)} (${k})${ext(o.fname)}`;
    usados.add(nom); zip.file(`Otros documentos/${nom}`, await readFile(o.fid));
  }
  zip.file("00 - Índice.txt", `EXPEDIENTE DE LA OFERTA\r\n\r\nProponente: ${c.company.name}\r\nEntidad: ${b.data.entidad}\r\nProceso: ${b.data.ref}\r\nCierre: ${date(b.deadline, true)}\r\n\r\n${idx.join("\r\n")}\r\n`);
  const bytes = await zip.generateAsync({ type: "uint8array" });
  // Se envía por partes: algunos servidores limitan el tamaño de una respuesta completa.
  let pos = 0;
  const cuerpo = new ReadableStream<Uint8Array>({ pull(k) { if (pos >= bytes.length) return k.close(); k.enqueue(bytes.slice(pos, pos + 65536)); pos += 65536; } });
  return new Response(cuerpo, { headers: { "content-type": "application/zip", "content-disposition": disposition(`Expediente ${b.data.ref || b.data.id}.zip`), "cache-control": "no-store" } });
}
