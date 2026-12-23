"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moverEtapa } from "@/lib/actions";
import { ETAPAS } from "@/lib/etapas";
import { countdown, moneyShort, urgency } from "@/lib/format";

export interface Tarjeta { id: string; stage: string; titulo: string; entidad: string; cierre: string | null; valor: number | null; listos: number; total: number; resp: string | null }
export function Tablero({ cards }: { cards: Tarjeta[] }) {
  const [cs, opt] = useOptimistic(cards, (s, m: { id: string; stage: string }) => s.map((c) => (c.id === m.id ? { ...c, stage: m.stage } : c)));
  const [, start] = useTransition(), [over, setOver] = useState(""), [err, setErr] = useState("");
  const mover = (id: string, stage: string) => start(async () => { opt({ id, stage }); setErr((await moverEtapa(id, stage)).error ?? ""); });
  return <>{err && <p className="msg err" role="alert">{err}</p>}<div className="board">{ETAPAS.map((e) => { const l = cs.filter((c) => c.stage === e.key); return (
    <section key={e.key} aria-label={e.label} className={`col ${over === e.key ? "over" : ""}`} onDragOver={(x) => { x.preventDefault(); setOver(e.key); }} onDragLeave={(x) => { if (!x.currentTarget.contains(x.relatedTarget as Node)) setOver(""); }} onDrop={(x) => { x.preventDefault(); setOver(""); const id = x.dataTransfer.getData("text/plain"); if (cards.some((c) => c.id === id)) mover(id, e.key); }}>
      <header><span>{e.label}</span><span className="mute num">{l.length}</span></header>
      {l.map((c) => { const activo = c.stage === "analisis" || c.stage === "preparando"; return <article key={c.id} className="card" draggable onDragStart={(x) => x.dataTransfer.setData("text/plain", c.id)}>
        <p className="small mute">{c.entidad}</p><Link href={`/postulaciones/${c.id}`} className="clip" draggable={false}>{c.titulo}</Link>
        <div className="between"><span className="strong num">{moneyShort(c.valor)}</span>{activo && <span className={`tag ${urgency(c.cierre)}`}>{countdown(c.cierre)}</span>}</div>
        {activo && c.total > 0 && <div><div className={`bar ${c.listos === c.total ? "done" : ""}`}><i style={{ width: `${(100 * c.listos) / c.total}%` }} /></div><p className="small mute num" style={{ marginTop: 4 }}>{c.listos} de {c.total} requisitos{c.resp && ` · ${c.resp}`}</p></div>}
        <select aria-label="Cambiar etapa" value={c.stage} onChange={(x) => mover(c.id, x.target.value)}>{ETAPAS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select></article>; })}
    </section>); })}</div></>;
}
export function Etapa({ id, stage }: { id: string; stage: string }) {
  const [p, start] = useTransition();
  return <select className="in" style={{ width: "auto", fontWeight: 560 }} aria-label="Etapa" disabled={p} value={stage} onChange={(e) => { const v = e.target.value; start(async () => { await moverEtapa(id, v); }); }}>{ETAPAS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select>;
}
