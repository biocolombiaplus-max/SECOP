"use client";
import { useState, useTransition } from "react";
import { generar } from "@/lib/actions";
export function Galeria({ plantillas, bids }: { plantillas: { key: string; name: string; description: string; grupo: string; necesitaProceso?: boolean }[]; bids: { id: string; e: string; r: string }[] }) {
  const [bid, setBid] = useState(bids[0]?.id ?? ""), [err, setErr] = useState(""), [p, start] = useTransition();
  const grupos = [...new Set(plantillas.map((x) => x.grupo))];
  const crear = (key: string) => start(async () => { const f = new FormData(); f.set("template", key); f.set("bid_id", bid); setErr((await generar({}, f))?.error ?? ""); });
  return <section className="panel stack"><label className="field" style={{ maxWidth: 560 }}><span>¿Para qué postulación?</span><select value={bid} onChange={(e) => setBid(e.target.value)}><option value="">Ninguna, documento general</option>{bids.map((b) => <option key={b.id} value={b.id}>{b.r} · {b.e}</option>)}</select><small>Con ella llenamos entidad, objeto, número y valor.</small></label>{err && <p className="msg err" role="alert">{err}</p>}
    {grupos.map((g) => <div key={g}><h3 style={{ marginBottom: 10 }}>{g}</h3><div className="tpl">{plantillas.filter((x) => x.grupo === g).map((x) => <button key={x.key} disabled={p} onClick={() => crear(x.key)}><span className="strong">{x.name}</span><span className="small mute">{x.description}</span></button>)}</div></div>)}</section>;
}
