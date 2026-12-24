"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { guardarLineas, type Res } from "@/lib/actions";
import { totales, type Linea } from "@/lib/docs/vars";
import { money, parseDecimal, pct } from "@/lib/format";
import { Msg } from "./client";

type L = { descripcion: string; unidad: string; cantidad: string; precio: string; iva: string };
const ROTULO: Record<keyof L, string> = { descripcion: "Descripción", unidad: "Unidad", cantidad: "Cantidad", precio: "Valor unitario", iva: "IVA %" };
const nueva = (): L => ({ descripcion: "", unidad: "Unidad", cantidad: "1", precio: "", iva: "19" });
const txt = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 4, useGrouping: true });
// En Colombia el punto separa miles: 1.500 es mil quinientos.
const n = (s: string) => { const t = s.trim(); return parseDecimal(t.includes(",") ? t : t.replace(/\./g, "")) ?? 0; };
export function Cotizador({ id, lines, presupuesto }: { id: string; lines: Linea[]; presupuesto: number | null }) {
  const [ls, setLs] = useState<L[]>(lines.length ? lines.map((l) => ({ descripcion: l.descripcion, unidad: l.unidad, cantidad: txt(l.cantidad), precio: txt(l.precio), iva: txt(l.iva) })) : [nueva()]);
  const [r, setR] = useState<Res>({}), [p, start] = useTransition();
  const num = ls.map((l) => ({ ...l, cantidad: n(l.cantidad), precio: n(l.precio), iva: n(l.iva) })), t = totales(num);
  const set = (i: number, k: keyof L, v: string) => { setR({}); setLs(ls.map((l, j) => (j === i ? { ...l, [k]: v } : l))); };
  const rel = presupuesto && t.total ? (100 * t.total) / presupuesto : null;
  return <section className="panel flush" id="cotizador"><div className="between"><div><h2>Cotizador</h2><p className="mute small">Estos ítems llenan la propuesta económica.</p></div></div>
    <div className="tw"><table className="t mov cot"><thead><tr><th>Descripción</th><th style={{ width: 86 }}>Unidad</th><th style={{ width: 82 }}>Cantidad</th><th style={{ width: 116 }}>Valor unitario</th><th style={{ width: 58 }}>IVA %</th><th className="r">Subtotal</th><th><span className="sr">Quitar</span></th></tr></thead>
      <tbody>{ls.map((l, i) => <tr key={i}>{(["descripcion", "unidad", "cantidad", "precio", "iva"] as const).map((k) => <td key={k} data-l={ROTULO[k]}><input className="in" aria-label={`${k} del ítem ${i + 1}`} inputMode={k === "descripcion" || k === "unidad" ? "text" : "decimal"} value={l[k]} onChange={(e) => set(i, k, e.target.value)} /></td>)}
        <td data-l="Subtotal" className="r num strong" style={{ paddingTop: 23 }}>{money(Math.round(num[i].cantidad * num[i].precio))}</td><td><button type="button" className="btn quiet icon" aria-label={`Quitar ítem ${i + 1}`} onClick={() => setLs(ls.length > 1 ? ls.filter((_, j) => j !== i) : [nueva()])}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>
    <div style={{ padding: "16px 22px 22px" }} className="stack-s"><div className="between" style={{ alignItems: "flex-start" }}><button type="button" className="btn sm" onClick={() => setLs([...ls, nueva()])}><Plus size={16} />Agregar ítem</button>
      <dl className="dl num" style={{ textAlign: "right" }}><dt>Subtotal</dt><dd>{money(t.subtotal)}</dd><dt>IVA</dt><dd>{money(t.iva)}</dd><dt className="strong" style={{ color: "var(--ink)" }}>Total</dt><dd style={{ font: "660 20px var(--display)" }}>{money(t.total)}</dd></dl></div>
      {rel != null && <p className={`msg ${rel > 100 ? "err" : "info"}`}>{rel > 100 ? `Tu oferta supera el presupuesto oficial en ${money(t.total - presupuesto!)}. La entidad la rechazaría.` : `Tu oferta equivale al ${pct(rel)} del presupuesto oficial.`}</p>}
      <Msg r={r} /><div><button className="btn pri ancho" disabled={p} onClick={() => start(async () => setR(await guardarLineas(id, num)))}>{p ? "Guardando…" : "Guardar cotización"}</button></div></div></section>;
}
