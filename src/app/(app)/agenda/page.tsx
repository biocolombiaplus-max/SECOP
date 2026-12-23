import Link from "next/link";
import { Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { today } from "@/lib/format";
export const metadata = { title: "Agenda" };
export default async function P({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { company } = await ctx(), sp = await searchParams, hoy = today();
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? "") ? sp.mes! : hoy.slice(0, 7), [y, m] = mes.split("-").map(Number);
  const iso = (d: Date) => d.toISOString().slice(0, 10), mover = (n: number) => iso(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
  const ini = new Date(Date.UTC(y, m - 1, 1)); ini.setUTCDate(1 - ((ini.getUTCDay() + 6) % 7));
  const nd = Math.ceil((+new Date(Date.UTC(y, m, 1)) - +ini) / 864e5 / 7) * 7, dias = Array.from({ length: nd }, (_, i) => iso(new Date(+ini + i * 864e5)));
  const [b, d, t] = await Promise.all([
    q<any>("select id,data->>'entidad' e,to_char(deadline at time zone 'America/Bogota','YYYY-MM-DD') f,to_char(deadline at time zone 'America/Bogota','HH24:MI') h from bids where company_id=$1 and deadline is not null and stage not in ('descartada','perdida') order by deadline", [company.id]),
    q<any>("select id,name,expires_at f from documents where company_id=$1 and not archived and expires_at<>''", [company.id]),
    q<any>("select i.id,i.title,i.due f,b.id bid from bid_items i join bids b on b.id=i.bid_id where b.company_id=$1 and i.due<>'' and not i.done", [company.id])]);
  const evs = [...b.map((x) => ({ f: x.f, t: `${x.h} ${x.e}`, h: `/postulaciones/${x.id}`, c: "" })), ...t.map((x) => ({ f: x.f, t: x.title, h: `/postulaciones/${x.bid}`, c: "" })), ...d.map((x) => ({ f: x.f, t: `Vence ${x.name}`, h: "/documentos", c: "doc" }))];
  const titulo = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return <><Top title={titulo[0].toUpperCase() + titulo.slice(1)} actions={<><Link className="btn" href={`?mes=${mover(-1)}`}>Mes anterior</Link><Link className="btn" href="/agenda">Hoy</Link><Link className="btn" href={`?mes=${mover(1)}`}>Mes siguiente</Link></>}>Cierres de tus postulaciones, tareas y documentos que vencen.</Top>
    <div className="cal">{["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((x) => <div className="dow" key={x}>{x}</div>)}{dias.map((x) => { const l = evs.filter((e) => e.f === x), out = !x.startsWith(mes); return <div key={x} className={`${out ? "out" : ""} ${x === hoy ? "now" : ""} ${l.length || x === hoy ? "" : "vac"}`}><b className="num">{Number(x.slice(8))}</b>{l.map((e, i) => <Link key={i} className={`ev ${e.c}`} href={e.h} title={e.t}>{e.t}</Link>)}</div>; })}</div></>;
}
