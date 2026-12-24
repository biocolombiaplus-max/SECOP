"use client";
import { Check, ChevronRight, MapPin, Minus, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { norm } from "@/lib/format";

const REGIONES: [string, string[]][] = [
  ["Caribe", ["Atlántico", "Bolívar", "Cesar", "Córdoba", "La Guajira", "Magdalena", "San Andrés, Providencia y Santa Catalina", "Sucre"]],
  ["Andina", ["Antioquia", "Boyacá", "Caldas", "Cundinamarca", "Distrito Capital de Bogotá", "Huila", "Norte de Santander", "Quindío", "Risaralda", "Santander", "Tolima"]],
  ["Pacífica", ["Cauca", "Chocó", "Nariño", "Valle del Cauca"]],
  ["Orinoquía", ["Arauca", "Casanare", "Meta", "Vichada"]],
  ["Amazonía", ["Amazonas", "Caquetá", "Guainía", "Guaviare", "Putumayo", "Vaupés"]],
];
const corto = (d: string) => (d.startsWith("Distrito") ? "Bogotá D.C." : d.startsWith("San Andrés") ? "San Andrés y Providencia" : d);

/** Sin departamentos guardados significa todo el país: así también entran los procesos que no dicen dónde son. */
export function Departamentos({ todos, valor, titulo = "Departamentos", ayuda }: { todos: string[]; valor: string[]; titulo?: string; ayuda?: string }) {
  const [sel, setSel] = useState(valor.length ? valor : todos), [b, setB] = useState(""), dlg = useRef<HTMLDialogElement>(null), lista = useRef<HTMLDivElement>(null);
  const todo = sel.length === todos.length, tiene = (ds: string[]) => ds.filter((d) => sel.includes(d)).length;
  const resumen = todo || !sel.length ? "Todo el país" : sel.length <= 3 ? sel.map(corto).join(", ") : `${sel.slice(0, 2).map(corto).join(", ")} y ${sel.length - 2} más`;
  const poner = (ds: string[], si: boolean) => setSel(todos.filter((d) => (ds.includes(d) ? si : sel.includes(d))));
  // Con todo el país marcado, tocar una región deja solo esa; después, cada toque suma o quita.
  const region = (ds: string[]) => (todo ? setSel(todos.filter((d) => ds.includes(d))) : poner(ds, tiene(ds) < ds.length));
  const cerrar = () => dlg.current?.close(), vistos = todos.filter((d) => norm(`${d} ${corto(d)}`).includes(norm(b.trim())));
  return <div className="field full"><span>{titulo}</span>
    <button type="button" className="dep-b" aria-haspopup="dialog" onClick={() => { setB(""); dlg.current?.showModal(); lista.current?.scrollTo(0, 0); }}><MapPin size={20} aria-hidden /><span><b>{resumen}</b><small>{todo || !sel.length ? "32 departamentos y Bogotá" : sel.length === 1 ? "1 elegido" : `${sel.length} elegidos`}</small></span><i>Cambiar</i><ChevronRight size={18} aria-hidden /></button>
    {ayuda && <small>{ayuda}</small>}
    {!todo && sel.map((d) => <input key={d} type="hidden" name="depto" value={d} />)}
    <dialog ref={dlg} className="dep" aria-label={titulo} onClose={() => { if (!sel.length) setSel(todos); }} onClick={(e) => { if (e.target === dlg.current) cerrar(); }}>
      <header><div className="between"><h2>{titulo}</h2><button type="button" className="btn quiet icon" aria-label="Cerrar" onClick={cerrar}><X size={19} /></button></div>
        <label className="dep-q"><Search size={18} aria-hidden /><input value={b} onChange={(e) => setB(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Buscar departamento" aria-label="Buscar departamento" autoComplete="off" enterKeyHint="done" /></label></header>
      <div className="dep-l" ref={lista}>
        {!b.trim() && <><button type="button" className="dep-o tot" role="checkbox" aria-checked={todo ? true : sel.length ? "mixed" : false} onClick={() => setSel(todo ? [] : todos)}><i aria-hidden>{todo ? <Check size={17} strokeWidth={3} /> : sel.length > 0 && <Minus size={17} strokeWidth={3} />}</i><span><b>Todo el país</b><small>{todo ? "Toca para quitar todos y elegir uno por uno" : "Toca para marcar todos"}</small></span></button>
          <div className="dep-r" role="group" aria-label="Por región">{REGIONES.map(([r, ds]) => <button type="button" key={r} aria-pressed={!todo && tiene(ds) === ds.length} onClick={() => region(ds)}>{r}{!todo && tiene(ds) > 0 && tiene(ds) < ds.length && <small className="num">{tiene(ds)}</small>}</button>)}</div></>}
        <div className="dep-g">{vistos.map((d) => <button type="button" className="dep-o" role="checkbox" aria-checked={sel.includes(d)} key={d} onClick={() => poner([d], !sel.includes(d))}><i aria-hidden>{sel.includes(d) && <Check size={17} strokeWidth={3} />}</i><span>{corto(d)}</span></button>)}</div>
        {!vistos.length && <p className="mute" style={{ padding: "18px 4px" }}>Ningún departamento se llama así.</p>}
      </div>
      <footer><span className="small mute" aria-live="polite">{todo ? "Todo el país" : sel.length === 1 ? "1 elegido" : sel.length ? `${sel.length} elegidos` : "Elige al menos uno"}</span><button type="button" className="btn pri" disabled={!sel.length} onClick={cerrar}>Listo</button></footer>
    </dialog></div>;
}
