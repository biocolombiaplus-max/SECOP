import Link from "next/link";
import { countdown, date, moneyShort, urgency } from "@/lib/format";
import { afinidad, nivel, type Criterios } from "@/lib/match";
import { esOfertable, type Proceso } from "@/lib/secop";

export const Marca = () => (
  <><span className="marca-i"><img src="/web/marca.webp" width={30} height={21} alt="" /></span><span className="marca-t">BIO<i>adjudica</i></span></>
);
export function Top({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return <header className="top"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{actions && <div className="row">{actions}</div>}</header>;
}
export function Empty({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <div className="panel empty"><h2>{title}</h2><p>{children}</p>{action}</div>;
}
export function Hoja({ cierre }: { cierre: string | Date | null }) {
  const u = urgency(cierre);
  if (!cierre) return <div className="hoja none"><b>¿?</b><span>Sin fecha</span></div>;
  const [d, m] = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" }).formatToParts(new Date(cierre)).filter((x) => x.type !== "literal").map((x) => x.value);
  return <div className={`hoja ${u}`} title={date(cierre, true)}><b className="num">{d}</b><i>{m.replace(".", "")}</i><span>{countdown(cierre).replace("Cierra ", "").replace(/^./, (c) => c.toUpperCase())}</span></div>;
}
export function Ficha({ p, c, extra, tag }: { p: Proceso; c: Criterios; extra?: React.ReactNode; tag?: React.ReactNode }) {
  const a = afinidad(p, c);
  return (
    <article className="ficha">
      <Hoja cierre={p.cierre} />
      <div>
        <p className="ent">{p.entidad}{p.depto && ` · ${p.depto}`}</p>
        <h3><Link href={`/proceso/${encodeURIComponent(p.id)}`}>{p.descripcion || p.nombre || p.ref}</Link></h3>
        <div className="meta">
          {tag}
          <span className="tag">{p.modalidad || "Modalidad sin definir"}</span>
          {/observaciones/i.test(p.fase) && p.abierto && <span className="tag brand">Pliego en borrador</span>}
          {p.fuente && <span className="tag brand">{p.fuente === "SECOP I" ? p.fuente : "Página oficial"}</span>}
          {!p.fuente && !esOfertable(p.modalidad) && <span className="tag warm">No recibe ofertas</span>}
          {!p.abierto && <span className="tag">{p.adjudicado ? "Adjudicado" : /^publicado/i.test(p.estado) ? "Cerrado" : p.estado || "Cerrado"}</span>}
          {a.score != null && <span className={`tag ${nivel(a.score)}`} title={a.razones.map((r) => r.texto).join("\n")}>Afinidad {a.score} %</span>}
        </div>
      </div>
      <div className="val"><b className="num">{moneyShort(p.precio)}</b><div className="over">{extra}</div></div>
    </article>
  );
}
export function Rank({ rows }: { rows: { nombre: string; nota: string; valor: number }[] }) {
  const max = Math.max(...rows.map((r) => r.valor), 1);
  return <div className="rank">{rows.map((r, i) => (
    <div key={i}><div className="between"><span className="strong clip">{r.nombre}</span><span className="num strong">{moneyShort(r.valor)}</span></div>
      <div className="bar" aria-hidden><i style={{ width: `${Math.max(1.5, (100 * r.valor) / max)}%` }} /></div><p className="small mute">{r.nota}</p></div>
  ))}</div>;
}
