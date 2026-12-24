import { ArrowLeft, FileDown } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PliegoForm } from "@/components/ia";
import { Empty, Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { categoria } from "@/lib/docs/templates";
import { traer } from "@/lib/fuentes";
import { date, norm } from "@/lib/format";
import { LEGIBLE, MIAS } from "@/lib/ia";
import { tieneIA } from "@/lib/planes";
import { archivos, type Proceso } from "@/lib/secop";
export const metadata = { title: "Analizar un pliego" };
// La lectura continúa después de responder y puede tardar varios minutos.
export const maxDuration = 300;
export default async function P({ searchParams }: { searchParams: Promise<{ p?: string; otra?: string }> }) {
  const { company } = await ctx(), sp = await searchParams, pid = typeof sp.p === "string" ? sp.p.slice(0, 80) : "";
  if (!tieneIA(company) || !pid) redirect("/ia");
  const ya = await one<{ id: string }>("select id from analyses where company_id=$1 and process_id=$2", [company.id, pid]);
  if (ya && !sp.otra) redirect(`/ia/${ya.id}`);
  if (company.demo) { const e = await one<{ id: string }>("select id from analyses where company_id=$1 limit 1", [company.id]); redirect(e ? `/ia/${e.id}?demo=1` : "/ia"); }
  if (!(company as unknown as { ai_key: string | null }).ai_key) redirect(`/ia?p=${encodeURIComponent(pid)}`);
  const bid = await one<{ id: string; data: Proceso }>("select id,data from bids where company_id=$1 and process_id=$2", [company.id, pid]);
  const p = bid?.data ?? (await traer([pid]).catch(() => []))[0] ?? (await one<{ data: Proceso }>("select data from hits where company_id=$1 and process_id=$2", [company.id, pid]))?.data;
  if (!p) return <Empty title="No encontramos este proceso" action={<Link className="btn" href="/buscar">Volver a buscar</Link>}>Puede que la entidad lo haya retirado o que su portal no responda ahora.</Empty>;
  const ds = (await q<{ file: string; name: string; category: string; bid_id: string | null }>("select f.id file,f.name,d.category,d.bid_id from documents d join files f on f.id=d.file_id where d.company_id=$1 and not d.archived and f.complete and (d.category=any($2::text[]) or (d.category='pliegos' and d.bid_id=$3)) order by d.created_at desc", [company.id, MIAS, bid?.id ?? null])).filter((d) => LEGIBLE.test(d.name));
  const pliegos = ds.filter((d) => d.category === "pliegos");
  return <><Link className="back" href={`/proceso/${encodeURIComponent(pid)}`}><ArrowLeft size={16} />Volver al proceso</Link><Top title="Analizar el pliego con IA">{p.entidad} · {corto(p.descripcion || p.nombre)}</Top>
    <div className="two ia-dos"><section className="panel"><h2>1. Descarga el pliego</h2><p>El SECOP solo entrega los archivos a personas. Pulsa el pliego y guárdalo en tu equipo o celular.</p><Suspense fallback={<div className="load"><i /></div>}><Lista p={p} /></Suspense></section>
      <section className="panel"><h2>2. Súbelo y listo</h2><p>La IA lo lee completo y lo compara con tu empresa.</p><PliegoForm pid={pid} bidId={bid?.id} pliegos={pliegos.slice(0, 8).map(({ file, name }) => ({ file, name }))} mias={ds.filter((d) => d.category !== "pliegos").slice(0, 4).map((d) => ({ file: d.file, name: d.name, tipo: categoria(d.category) }))} /></section></div></>;
}
const corto = (s: string) => (s.length > 130 ? `${s.slice(0, 127).trimEnd()}…` : s);
const peso = (s: string) => { const x = norm(s); return (/pliego|invitacion|condiciones|terminos/.test(x) ? 4 : 0) + (/definitiv/.test(x) ? 2 : 0) + (/adenda/.test(x) ? 3 : 0) + (/anexo.*tecnic|estudio.*previo|ficha/.test(x) ? 2 : 0) - (/aviso|acta|respuesta|resolucion|cdp|matriz|formato|minuta/.test(x) ? 3 : 0); };
async function Lista({ p }: { p: Proceso }) {
  const oficial = p.url && <a className="btn" href={p.url} target="_blank" rel="noreferrer">Abrir el proceso en su portal</a>;
  const d = p.fuente ? [] : await archivos(p).catch(() => []);
  const o = d.filter((x) => x.url).map((x) => ({ ...x, n: peso(`${x.nombre} ${x.descripcion}`) })).sort((a, b) => b.n - a.n);
  if (!o.length) return <div className="stack-s"><p className="mute">Los datos abiertos aún no traen los documentos de este proceso. Descárgalos en su portal.</p>{oficial}</div>;
  return <div className="stack-s"><div className="ia-a">{o.slice(0, 6).map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer"><FileDown size={18} aria-hidden /><span><b>{x.nombre}</b><small className="mute">{date(x.fecha)}</small></span>{x.n >= 4 && <span className="tag brand">Recomendado</span>}</a>)}</div>{oficial}</div>;
}
