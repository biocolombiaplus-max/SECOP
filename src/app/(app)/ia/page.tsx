import { ArrowRight, ExternalLink, KeyRound } from "lucide-react";
import Link from "next/link";
import { Confirm, Form } from "@/components/client";
import { Empty, Top } from "@/components/ui";
import { conectarIA, quitarIA } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { date } from "@/lib/format";
import { VEREDICTO, type Analisis } from "@/lib/ia";
import { tieneIA } from "@/lib/planes";
export const metadata = { title: "Pliegos con IA" };
export default async function P({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { company } = await ctx(), k = company as unknown as { ai_key: string | null; ai_tail: string | null }, sp = await searchParams;
  if (!tieneIA(company)) return <><Top title="Pliegos con IA" /><Empty title="Lee un pliego de 100 páginas en minutos" action={<Link className="btn pri" href="/ajustes#plan">Ver planes</Link>}>En los planes Profesional y Agencia, la IA resume el pliego, revisa si cumples cada requisito, estima tu probabilidad de ganar y te dice qué ajustar.</Empty></>;
  const [as, bids] = await Promise.all([
    q<Analisis>("select id,process,state,result,updated_at,updated_at<now()-interval '6 minutes' as viejo from analyses where company_id=$1 order by updated_at desc limit 60", [company.id]),
    q<{ process_id: string; data: { descripcion: string; nombre: string; entidad: string } }>("select process_id,data from bids b where company_id=$1 and stage in ('analisis','preparando') and not exists(select 1 from analyses a where a.company_id=b.company_id and a.process_id=b.process_id) order by deadline nulls last limit 5", [company.id]),
  ]), lista = !!k.ai_key || company.demo, vuelve = typeof sp.p === "string" ? sp.p.slice(0, 80) : "";
  return <><Top title="Pliegos con IA">La IA lee el pliego, revisa si cumples y te dice qué ajustar para ganar.</Top><div className="stack">
    {!lista && <section className="panel ia-c"><div><h2>Conecta Gemini gratis, una sola vez</h2><p className="mute">Google te da una llave propia sin costo y sin tarjeta. Tarda unos dos minutos.</p>
      <ol className="ia-p"><li><div><b>Abre Google AI Studio</b><p>Entra con cualquier cuenta de Gmail y acepta las condiciones.</p><a className="btn sm" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Abrir AI Studio<ExternalLink size={15} aria-hidden /></a></div></li><li><div><b>Pulsa «Create API key»</b><p>En español puede decir «Crear clave de API». Si pide un proyecto, crea uno con cualquier nombre.</p></div></li><li><div><b>Copia la llave y pégala aquí</b><p>Es un texto largo. La guardamos cifrada y solo se usa para tus análisis.</p></div></li></ol></div>
      <Form action={conectarIA} submit={<><KeyRound size={17} aria-hidden />Conectar Gemini</>} btn="btn pri wide"><label className="field"><span>Tu llave de Gemini</span><input name="llave" type="password" required autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Pega aquí la llave" /></label><p className="small mute">¿Tienes Gemini Pro? Esa suscripción es para el chat y no trae llave. Con la misma cuenta puedes crear una gratis.</p><p className="small mute">Con la llave gratis, Google puede usar lo que recibe para mejorar sus productos. Por eso enviamos el pliego y un perfil sin tu nombre, NIT ni contactos.</p></Form></section>}
    {k.ai_key && vuelve && <p className="msg ok between"><span>Gemini está conectado.</span><Link href={`/ia/nuevo?p=${encodeURIComponent(vuelve)}`}>Seguir con el pliego</Link></p>}
    {as.length > 0 && <section className="panel flush"><div className="between"><h2>Pliegos analizados</h2></div><div className="list">{as.map((a) => { const r = a.state === "listo" ? a.result : null, malo = a.state === "error" || (a.state === "leyendo" && (a as unknown as { viejo: boolean }).viejo); return <Link className="li" key={a.id} href={`/ia/${a.id}`}><div><p className="strong clip">{a.process.descripcion || a.process.nombre}</p><p className="small mute">{a.process.entidad} · {date(a.updated_at)}</p></div>{r ? <span className="ia-n"><b className="num">{r.prob.hoy} %</b><small>{VEREDICTO[r.prob.veredicto]}</small></span> : <span className={`tag ${malo ? "hot" : "brand"}`}>{malo ? "No terminó" : "Leyendo"}</span>}</Link>; })}</div></section>}
    {lista && bids.length > 0 && !company.demo && <section className="panel flush"><div className="between"><div><h2>Tus postulaciones sin analizar</h2></div></div><div className="list">{bids.map((b) => <Link className="li" key={b.process_id} href={`/ia/nuevo?p=${encodeURIComponent(b.process_id)}`}><div><p className="strong clip">{b.data.descripcion || b.data.nombre}</p><p className="small mute">{b.data.entidad}</p></div><ArrowRight size={18} aria-hidden /></Link>)}</div></section>}
    {lista && !as.length && !bids.length && <Empty title="Analiza tu primer pliego" action={<Link className="btn pri" href="/buscar">Buscar procesos</Link>}>Abre un proceso que te interese y pulsa «Analizar el pliego con IA».</Empty>}
    {k.ai_key && <section className="panel between"><div><h2 style={{ marginBottom: 4 }}>Gemini conectado</h2><p className="small mute">Llave terminada en {k.ai_tail}. El cupo gratis lo fija Google y se renueva cada día.</p></div><Confirm action={quitarIA} id="1" ask="¿Desconectar Gemini? Tus análisis se conservan.">Desconectar</Confirm></section>}
  </div></>;
}
