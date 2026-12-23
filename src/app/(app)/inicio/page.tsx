import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { Hoja, Top } from "@/components/ui";
import { ctx } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { avance } from "@/lib/docs/vars";
import { date, daysUntil, moneyShort, num, today } from "@/lib/format";
import { smtp } from "@/lib/mail";
import type { Proceso } from "@/lib/secop";

export default async function P() {
  const { user, company } = await ctx(), id = [company.id];
  const [k, cierran, nuevas, vencen, mail] = await Promise.all([
    one<any>(`select (select count(*)::int from hits where company_id=$1 and state='nueva') nuevas,
      (select count(*)::int from bids where company_id=$1 and stage in ('analisis','preparando','presentada','evaluacion')) activas,
      (select count(*)::int from bids where company_id=$1 and stage='ganada') ganadas,
      (select count(*)::int from bids where company_id=$1 and stage in ('ganada','perdida')) decididas,
      (select coalesce(sum(coalesce(offer_value,(data->>'precio')::float8)),0) from bids where company_id=$1 and stage in ('analisis','preparando','presentada','evaluacion')) valor,
      (select count(*)::int from searches where company_id=$1) alertas, (select count(*)::int from experiences where company_id=$1) exps,
      (select count(*)::int from documents where company_id=$1 and not archived) docs`, id),
    q<any>(`select b.id,b.data,b.deadline,(select count(*)::int from bid_items i where i.bid_id=b.id) total,(select count(*)::int from bid_items i where i.bid_id=b.id and i.done) listos
      from bids b where company_id=$1 and stage in ('analisis','preparando') and deadline>now() order by deadline limit 5`, id),
    q<{ id: string; data: Proceso; score: number | null }>("select id,data,score from hits where company_id=$1 and state='nueva' order by score desc nulls last,found_at desc limit 5", id),
    q<any>("select id,name,expires_at from documents where company_id=$1 and not archived and expires_at<>'' and expires_at<=$2 order by expires_at limit 5", [company.id, today(new Date(Date.now() + 30 * 864e5))]),
    smtp(),
  ]);
  const av = avance(company, k.exps > 0);
  const pasos = [
    { ok: av.pct === 100, t: "Completa los datos de tu empresa", d: av.faltan.length ? `Falta: ${av.faltan.slice(0, 3).join(", ")}${av.faltan.length > 3 ? ` y ${av.faltan.length - 3} más` : ""}` : "", h: "/empresa" },
    { ok: k.alertas > 0, t: "Crea tu primera alerta", d: "Elige tu sector y recibe los procesos nuevos", h: "/alertas" },
    { ok: !!mail, t: "Conecta el correo de alertas", d: "Para que los avisos lleguen a tu bandeja", h: "/ajustes" },
    { ok: k.docs > 0, t: "Sube tus documentos habilitantes", d: "RUT, cámara de comercio, RUP y antecedentes", h: "/documentos" },
  ];
  const listos = pasos.filter((p) => p.ok).length;
  return <>
    <Top title={`Hola, ${user.name.split(" ")[0]}`} actions={<Link className="btn pri" href="/buscar"><Search size={17} />Buscar procesos</Link>}>{cierran.length ? `Próximo cierre: ${date(cierran[0].deadline, true)}` : "No tienes cierres pendientes."}</Top>
    <div className="stack">
      <div className="kpis">
        <Link href="/oportunidades"><b className="num">{num(k.nuevas)}</b><span>Oportunidades nuevas</span></Link>
        <Link href="/postulaciones"><b className="num">{num(k.activas)}</b><span>Postulaciones activas</span></Link>
        <Link href="/postulaciones"><b className="num">{moneyShort(k.valor).replace("Sin valor", "$ 0")}</b><span>Valor en juego</span></Link>
        <Link href="/postulaciones"><b className="num">{k.decididas ? `${Math.round((100 * k.ganadas) / k.decididas)} %` : 0}</b><span>{k.decididas ? `Ganadas: ${k.ganadas} de ${k.decididas}` : "Contratos ganados"}</span></Link>
      </div>
      {listos < 4 && !company.demo && <section className="panel"><div className="between"><h2>Deja todo listo para ofertar</h2><span className="mute small">{listos} de 4 pasos</span></div>
        <div className="bar" style={{ margin: "12px 0 6px" }}><i style={{ width: `${listos * 25}%` }} /></div>
        <div className="two" style={{ gap: "4px 24px" }}>{pasos.filter((p) => !p.ok).map((p) => <Link key={p.h} href={p.h} className="between" style={{ padding: "12px 0", color: "var(--ink)", flexWrap: "nowrap" }}><span><span className="strong">{p.t}</span><br /><span className="small mute">{p.d}</span></span><ArrowRight size={18} /></Link>)}</div></section>}
      <div className="two">
        <section className="panel flush"><div className="between"><h2>Cierran pronto</h2><Link href="/agenda" className="small">Ver agenda</Link></div>
          <div className="list">{cierran.length ? cierran.map((b) => <Link className="li" key={b.id} href={`/postulaciones/${b.id}`} style={{ justifyContent: "flex-start" }}><div style={{ width: 74, flex: "none" }}><Hoja cierre={b.deadline} /></div><div style={{ flex: 1 }}><p className="strong clip">{b.data.descripcion || b.data.nombre}</p><p className="small mute">{b.data.entidad}</p><p className="small num">{b.listos} de {b.total} requisitos listos</p></div></Link>) : <p className="mute">Cuando te postules a un proceso, aquí verás cuánto tiempo te queda.</p>}</div></section>
        <section className="panel flush"><div className="between"><h2>Nuevas para ti</h2><Link href="/oportunidades" className="small">Ver todas</Link></div>
          <div className="list">{nuevas.length ? nuevas.map((h) => <Link className="li" key={h.id} href={`/proceso/${encodeURIComponent(h.data.id)}`}><div><p className="strong clip">{h.data.descripcion || h.data.nombre}</p><p className="small mute">{h.data.entidad}</p></div><div style={{ textAlign: "right", flex: "none" }}><p className="strong num">{moneyShort(h.data.precio)}</p>{h.score != null && <p className="small mute num">Afinidad {h.score} %</p>}</div></Link>) : <p className="mute">Las oportunidades que encuentren tus alertas aparecerán aquí.</p>}</div></section>
      </div>
      {vencen.length > 0 && <section className="panel flush"><div className="between"><h2>Documentos por renovar</h2><Link href="/documentos" className="small">Ver documentos</Link></div>
        <div className="list">{vencen.map((d) => { const n = daysUntil(d.expires_at)!; return <Link className="li" key={d.id} href="/documentos"><span className="strong">{d.name}</span><span className={`tag ${n < 0 ? "hot" : "warm"}`}>{n < 0 ? "Vencido" : n === 0 ? "Vence hoy" : `Vence en ${n} ${n === 1 ? "día" : "días"}`}</span></Link>; })}</div></section>}
    </div></>;
}
