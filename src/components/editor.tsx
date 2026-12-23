"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { guardarGenerado, type Res } from "@/lib/actions";
import { parse, pendientes, type Run } from "@/lib/docs/markup";
import { Msg } from "./client";

const R = ({ r }: { r: Run[] }) => <>{r.map((x, i) => { const t = x.missing ? <mark>{x.text}</mark> : x.text; return x.bold ? <b key={i} style={{ display: "inline", font: "inherit", fontWeight: 700 }}>{t}</b> : <span key={i}>{t}</span>; })}</>;
export function Hoja({ body, empresa, nit, logo }: { body: string; empresa: string; nit: string; logo: string | null }) {
  const bs = useMemo(() => parse(body), [body]);
  return <div className="paper" aria-label="Vista previa"><div className="mem">{logo ? <img src={`/api/files/${logo}`} alt="" /> : <b>{empresa}</b>}{empresa} · NIT {nit}</div>{bs.map((b, i) => b.t === "h1" ? <h1 key={i}><R r={b.runs} /></h1> : b.t === "h2" ? <h2 key={i}><R r={b.runs} /></h2> : b.t === "p" ? <p key={i} className={b.junto ? "jun" : undefined}><R r={b.runs} /></p> : b.t === "li" ? <ul key={i} style={{ marginBottom: 0 }}><li><R r={b.runs} /></li></ul> : b.t === "break" ? <hr key={i} /> : b.t === "sign" ? <div className="sg" key={i}>{b.lines.map((l, j) => <div key={j}><R r={l} /></div>)}</div> : <div className="tw" key={i}><table><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><R r={c} /></td>)}</tr>)}</tbody></table></div>)}</div>;
}
export function Editor({ id, title, body, empresa, nit, logo }: { id: string; title: string; body: string; empresa: string; nit: string; logo: string | null }) {
  const [t, setT] = useState(title), [b, setB] = useState(body), [g, setG] = useState({ t: title, b: body }), [r, setR] = useState<Res>({}), [p, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null), n = pendientes(b), sucio = t !== g.t || b !== g.b;
  useEffect(() => { if (!sucio) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f); }, [sucio]);
  const guardar = async () => { const x = await guardarGenerado(id, t, b); setR(x); if (x.ok) setG({ t, b }); return !!x.ok; };
  const bajar = (f: string) => start(async () => { if (sucio && !(await guardar())) return; location.href = `/api/generado/${id}?f=${f}`; });
  const ir = () => { const m = /\[COMPLETAR:[^\]]*\]/.exec(b), e = ref.current; if (m && e) { e.focus(); e.setSelectionRange(m.index, m.index + m[0].length); e.scrollTop = (b.slice(0, m.index).split("\n").length - 4) * 22; } };
  return <div className="stack-s">
    <div className="between"><input className="in" style={{ flex: "1 1 260px", width: "auto", fontWeight: 600 }} value={t} onChange={(e) => setT(e.target.value)} aria-label="Título" /><div className="row"><button className="btn" disabled={p || !sucio} onClick={() => start(async () => void (await guardar()))}>{p ? "Un momento…" : sucio ? "Guardar cambios" : "Guardado"}</button><button className="btn" disabled={p} onClick={() => bajar("docx")}>Descargar Word</button><button className="btn pri" disabled={p} onClick={() => bajar("pdf")}>Descargar PDF</button></div></div>
    {n > 0 ? <div className="msg warn between"><span>{n === 1 ? "Falta 1 dato" : `Faltan ${n} datos`} por completar, resaltados en amarillo.</span><button className="btn sm" onClick={ir}>Ir al siguiente</button></div> : <p className="msg ok">Sin datos pendientes. Revísalo contra el pliego antes de firmar.</p>}
    <Msg r={r} />
    <div className="editor"><div className="field"><textarea ref={ref} value={b} onChange={(e) => { setB(e.target.value); setR({}); }} aria-label="Contenido" spellCheck /><small># título, ## subtítulo, **negrita**, - lista, | columna | columna |, --- salto de página</small></div><Hoja body={b} empresa={empresa} nit={nit} logo={logo} /></div></div>;
}
