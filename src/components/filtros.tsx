import { MasFiltros } from "./client";
import { DEPARTAMENTOS, MODALIDADES, type Filtros } from "@/lib/secop";

export function CamposFiltro({ f, alerta, fuente = "" }: { f: Filtros; alerta?: boolean; fuente?: string }) {
  const mod = (of: boolean) => MODALIDADES.filter((m) => m.ofertable === of).map((m) => <label className="tick" key={m.key}><input type="checkbox" name="modalidad" value={m.key} defaultChecked={f.modalidades.includes(m.key)} /><span>{m.label}<br /><small className="mute">{m.ayuda}</small></span></label>);
  const activos = [f.excluir, f.unspsc.length, f.entidad, f.min, f.max, f.publicadoDias, f.modalidades.length, f.departamentos.length].filter(Boolean).length;
  const mas = <>
    <label className="field"><span>Excluir palabras</span><input name="excluir" defaultValue={f.excluir} placeholder="veterinario, obra civil" /></label>
    <label className="field"><span>Códigos UNSPSC</span><input name="unspsc" defaultValue={f.unspsc.join(", ")} placeholder="85121800, 41116000" /><small>85000000 incluye todo el segmento salud.</small></label>
    <label className="field"><span>Entidad</span><input name="entidad" defaultValue={f.entidad} placeholder="Hospital, alcaldía, universidad" /></label>
    <label className="field"><span>Valor mínimo</span><input name="min" inputMode="numeric" defaultValue={f.min?.toLocaleString("es-CO")} placeholder="$ 0" /></label>
    <label className="field"><span>Valor máximo</span><input name="max" inputMode="numeric" defaultValue={f.max?.toLocaleString("es-CO")} placeholder="Sin límite" /></label>
    {!alerta && !fuente && <label className="field"><span>Publicado</span><select name="dias" defaultValue={f.publicadoDias ?? ""}><option value="">Sin elegir</option><option value="3">Últimos 3 días</option><option value="7">Última semana</option><option value="30">Último mes</option><option value="365">Último año</option></select><small>Al incluir cerrados, si no eliges, buscamos en los últimos 6 meses.</small></label>}
    {(!fuente || fuente === "secop1") && <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><legend className="lab" style={{ marginBottom: 6 }}>Modalidades{f.modalidades.length ? ` (${f.modalidades.length})` : ""}</legend><div className="scroll-list">{mod(true)}{!alerta && mod(false)}</div><small>Sin marcar ninguna, verás todas las que reciben ofertas.</small></fieldset>}
    {fuente !== "plan" && <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}><legend className="lab" style={{ marginBottom: 6 }}>Departamentos{f.departamentos.length ? ` (${f.departamentos.length})` : ""}</legend><div className="scroll-list">{DEPARTAMENTOS.map((d) => <label className="tick" key={d}><input type="checkbox" name="depto" value={d} defaultChecked={f.departamentos.includes(d)} />{d}</label>)}</div></fieldset>}
  </>;
  return <>
    <label className="field full"><span>Palabras clave</span><textarea name="q" defaultValue={f.q} style={{ minHeight: 64 }} placeholder="laboratorio clínico, reactivos, toma de muestras" /><small>Separa con comas. Trae los procesos que contengan cualquiera de ellas.</small></label>
    {alerta ? mas : <MasFiltros activos={activos}>{mas}</MasFiltros>}
  </>;
}
