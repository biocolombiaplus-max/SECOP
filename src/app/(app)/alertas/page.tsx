import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { BotonAccion, Confirm, Form, Submit } from "@/components/client";
import { Top } from "@/components/ui";
import { borrarAlerta, correrAlerta, correrTodas, pausarAlerta } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { q } from "@/lib/db";
import { date, moneyShort } from "@/lib/format";
import { SECTORES } from "@/lib/etapas";
import { smtp } from "@/lib/mail";
import { MODALIDADES, type Filtros } from "@/lib/secop";

export const metadata = { title: "Alertas" };
const resumen = (f: Filtros) => [f.q, f.unspsc.length && `UNSPSC ${f.unspsc.join(", ")}`, f.entidad && `Entidad: ${f.entidad}`, f.departamentos.length && f.departamentos.join(", "), f.modalidades.length && MODALIDADES.filter((m) => f.modalidades.includes(m.key)).map((m) => m.label).join(", "), (f.min != null || f.max != null) && `${f.min != null ? `desde ${moneyShort(f.min)}` : ""} ${f.max != null ? `hasta ${moneyShort(f.max)}` : ""}`.trim()].filter(Boolean).join(" · ");
export default async function P() {
  const { company, user } = await ctx(), mail = await smtp();
  const ss = await q<any>("select s.*,(select count(*)::int from hits h where h.search_id=s.id) total from searches s where company_id=$1 order by created_at", [company.id]);
  return <><Top title="Alertas" actions={<Link className="btn pri" href="/alertas/editar"><Plus size={17} />Nueva alerta</Link>}>Vigilan el SECOP II, el SECOP I y las páginas oficiales por ti y te escriben cuando aparece un proceso con tus condiciones.</Top>
    <div className="stack">
      {!mail && !company.demo && <p className="msg warn">El correo aún no está conectado. Las oportunidades se guardan aquí, pero no llegarán a tu bandeja. {user.role === "admin" ? <Link href="/ajustes">Conectar correo</Link> : "Pídele a un administrador que lo configure."}</p>}
      {ss.map((s) => <section className="panel" key={s.id}><div className="between" style={{ alignItems: "flex-start", flexWrap: "wrap" }}><div style={{ flex: "1 1 340px" }}><div className="row"><h2>{s.name}</h2>{s.frequency === "pausada" && <span className="tag">Pausada</span>}</div><p className="mute" style={{ margin: "6px 0 10px" }}>{resumen(s.filters)}</p>
        <p className="small mute">{s.last_run_at ? `Última revisión: ${date(s.last_run_at, true)}` : "Aún no se ha ejecutado"} · {s.total} encontradas · {s.frequency === "diaria" ? "Un correo al día" : s.frequency === "siempre" ? "Correo en cada revisión con novedades" : "Sin correos"}</p>{s.last_error && <p className="msg err" style={{ marginTop: 10 }}>{s.last_error}</p>}</div>
        <div className="row"><Link className="btn sm quiet" href={`/alertas/editar?id=${s.id}`}><Pencil size={15} />Editar</Link><form action={pausarAlerta}><input type="hidden" name="id" value={s.id} /><Submit className="btn sm quiet">{s.frequency === "pausada" ? <><Play size={15} />Activar</> : <><Pause size={15} />Pausar</>}</Submit></form><Confirm action={borrarAlerta} id={s.id} ask={`¿Borrar la alerta «${s.name}»? Las oportunidades encontradas se conservan.`} label="Borrar alerta"><Trash2 size={15} /></Confirm></div></div>
        <div style={{ marginTop: 14 }}><Form action={correrAlerta} submit="Revisar ahora" btn="btn sm"><input type="hidden" name="id" value={s.id} /></Form></div></section>)}
      <section className="panel"><h2>{ss.length ? "Agregar otra por sector" : "Empieza por tu sector"}</h2><p>Trae las palabras clave listas. Puedes ajustarlas antes de guardar.</p><div className="tpl">{SECTORES.map((s) => <Link key={s.key} className="tplc" style={{ color: "var(--ink)" }} href={`/alertas/editar?${new URLSearchParams({ name: s.label, q: s.q, unspsc: s.unspsc })}`}><span className="strong">{s.label}</span><span className="small mute">{s.q}</span></Link>)}</div></section>
      {user.role === "admin" && ss.length > 0 && <section className="panel"><h2>Revisión completa</h2><p>Se ejecuta sola según tu servidor. Úsala si quieres revisar ya todas las alertas, los cambios en tus procesos y los vencimientos.</p><BotonAccion run={correrTodas}>Revisar todo ahora</BotonAccion></section>}
    </div></>;
}
