"use client";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { solicitarPlan, type Res } from "@/lib/actions";
import { countdown, moneyShort, num, urgency } from "@/lib/format";
import { Form } from "./client";

interface P { id: string; entidad: string; objeto: string; precio: number | null; cierre: string; depto: string }
type R = { total: number; procesos: P[] };
const IDEAS = ["Salud", "Aseo", "Software", "Transporte", "Publicidad", "Papelería"];
const dia = (c: string) => new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" }).formatToParts(new Date(c)).filter((x) => x.type !== "literal").map((x) => x.value.replace(".", ""));

export function BuscadorVivo() {
  const [q, setQ] = useState(""), [hecha, setHecha] = useState(""), [r, setR] = useState<R | null>(null), [st, setSt] = useState<"carga" | "ok" | "error">("carga"), turno = useRef(0);
  const buscar = async (t: string) => {
    const n = ++turno.current; setSt("carga");
    try {
      const x = await fetch(`/api/demo?q=${encodeURIComponent(t)}`), j = await x.json();
      if (n !== turno.current) return;
      if (!x.ok) throw 0;
      setR(j); setHecha(t); setSt("ok");
    } catch { if (n === turno.current) setSt("error"); }
  };
  useEffect(() => { buscar(""); }, []);
  return <div className="lv" id="buscador">
    <form onSubmit={(e) => { e.preventDefault(); buscar(q.trim()); }}><label htmlFor="lv-q">¿Qué vende tu empresa?</label><div className="lv-in"><Search size={19} aria-hidden /><input id="lv-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder="Laboratorio clínico" autoComplete="off" /><button>Buscar</button></div></form>
    <div className="lv-ideas">{IDEAS.map((i) => <button key={i} aria-pressed={hecha === i} onClick={() => { setQ(i); buscar(i); }}>{i}</button>)}</div>
    <div className="lv-res" aria-live="polite" aria-busy={st === "carga"} data-st={st}>
      {st === "error" ? <p className="lv-msg">El portal del SECOP no respondió. Intenta de nuevo en un momento.</p> : !r ? <><i /><i /><i /></> : <>
        <p className="lv-n"><b>{num(r.total)}</b> {r.total === 1 ? "proceso abierto" : "procesos abiertos"}{hecha ? <> con «{hecha}»</> : " en el SECOP II"}</p>
        {r.procesos.map((p) => { const [d, m] = dia(p.cierre); return <a href="#planes" className="lv-p" key={p.id}><span className={`lv-h ${urgency(p.cierre)}`}><b>{d}</b>{m}</span><span className="lv-t"><small>{p.entidad}</small><b>{p.objeto}</b><small>{moneyShort(p.precio)} · {countdown(p.cierre)}</small></span></a>; })}
        {!r.procesos.length && <p className="lv-msg">Hoy no hay ninguno abierto con esa palabra. Con una alerta te avisamos apenas aparezca.</p>}</>}
    </div>
    <p className="lv-f">Datos abiertos de Colombia Compra Eficiente, consultados en línea.</p>
  </div>;
}

export function Solicitud({ planes, pagos, whatsapp }: { planes: { key: string; nombre: string; precio: string }[]; pagos: Record<string, string>; whatsapp: string }) {
  const [plan, setPlan] = useState("profesional"), [listo, setListo] = useState<string | null>(null);
  useEffect(() => {
    const f = () => { const k = new URLSearchParams(location.search).get("plan"); if (k && planes.some((p) => p.key === k)) setPlan(k); };
    const c = (e: MouseEvent) => { const k = (e.target as HTMLElement).closest<HTMLElement>("[data-plan]")?.dataset.plan; if (k) setPlan(k); };
    f(); document.addEventListener("click", c); return () => document.removeEventListener("click", c);
  }, [planes]);
  const accion = async (p: Res, f: FormData) => { const r = await solicitarPlan(p, f); if (r.ok !== undefined && !r.error) setListo(plan); return r; };
  if (listo) return <div className="lp-ok" role="status"><h3>Recibimos tu solicitud</h3>{pagos[listo] ? <><p>Para activar el plan {planes.find((p) => p.key === listo)!.nombre}, haz el primer pago mensual. Después te enviamos tu acceso al correo.</p><a className="lp-b" href={pagos[listo]}>Pagar {planes.find((p) => p.key === listo)!.precio}</a></> : <p>Te contactaremos para coordinar el pago y activar tu cuenta.</p>}{whatsapp && <a className="lp-b alt" href={`https://wa.me/${whatsapp}`}>Escribir por WhatsApp</a>}</div>;
  return <Form action={accion} submit="Solicitar mi cuenta" btn="lp-b wide" className="lp-form">
    <fieldset><legend>Plan</legend><div className="lp-seg">{planes.map((p) => <label key={p.key}><input type="radio" name="plan" value={p.key} checked={plan === p.key} onChange={() => setPlan(p.key)} /><span><b>{p.nombre}</b>{p.precio}</span></label>)}</div></fieldset>
    <label className="field"><span>Tu nombre</span><input name="name" autoComplete="name" required /></label><label className="field"><span>Empresa</span><input name="company" autoComplete="organization" required /></label>
    <label className="field"><span>Correo</span><input name="email" type="email" autoComplete="email" required /></label><label className="field"><span>Celular</span><input name="phone" type="tel" autoComplete="tel" required /></label>
    <label className="field full"><span>¿Qué vende tu empresa? (opcional)</span><textarea name="message" /></label>
    <label className="sr" aria-hidden>No llenar<input name="sitio" tabIndex={-1} autoComplete="off" /></label>
    <label className="tick full small"><input type="checkbox" name="datos" required /><span>Autorizo el uso de estos datos para contactarme, según la <a href="/privacidad" target="_blank">política de datos</a>.</span></label></Form>;
}
