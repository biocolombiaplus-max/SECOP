"use client";
import { FileDown, PenLine, Printer } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { firmarGenerado, guardarGenerado, quitarFirma, type Res } from "@/lib/actions";
import { espacios, parse, pendientes, plain, type FirmaDoc, type Firmas, type Run } from "@/lib/docs/markup";
import { date } from "@/lib/format";
import { Msg } from "./client";
import { abrirArchivo } from "./visor";
import { alSalir } from "./volver";
import { Firma, type Lienzo } from "./firma";

const R = ({ r }: { r: Run[] }) => <>{r.map((x, i) => { const t = x.missing ? <mark>{x.text}</mark> : x.text; return x.bold ? <b key={i} style={{ display: "inline", font: "inherit", fontWeight: 700 }}>{t}</b> : <span key={i}>{t}</span>; })}</>;
interface Sello { firmas: Firmas; firmar: (i: number) => void; quitar: (i: number) => void; quieto: boolean; activa: boolean }
function Hoja({ body, empresa, nit, logo, sello }: { body: string; empresa: string; nit: string; logo: string | null; sello: Sello }) {
  const bs = useMemo(() => parse(body), [body]);
  let ns = 0;
  return <div className="paper" aria-label="Vista previa"><div className="mem">{logo ? <img src={`/api/files/${logo}`} alt="" /> : <b>{empresa}</b>}{empresa} · NIT {nit}</div>{bs.map((b, i) => {
    if (b.t === "h1") return <h1 key={i}><R r={b.runs} /></h1>;
    if (b.t === "h2") return <h2 key={i}><R r={b.runs} /></h2>;
    if (b.t === "p") return <p key={i} className={b.junto ? "jun" : undefined}><R r={b.runs} /></p>;
    if (b.t === "li") return <ul key={i} style={{ marginBottom: 0 }}><li><R r={b.runs} /></li></ul>;
    if (b.t === "break") return <hr key={i} />;
    if (b.t === "table") return <div className="tw" key={i}><table><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><R r={c} /></td>)}</tr>)}</tbody></table></div>;
    const n = ns++, f = sello.firmas[n], nombre = plain(b.lines[0] ?? []);
    return <div className="sgw" key={i}>{f ? <img src={`data:image/png;base64,${f.img}`} alt={`Firma de ${nombre}`} /> : !sello.activa ? <div style={{ height: 54 }} /> : <button type="button" className="sg-b" disabled={sello.quieto} onClick={() => sello.firmar(n)}><PenLine size={17} aria-hidden />Firmar aquí<span className="sr">: {nombre}</span></button>}
      <div className="sg">{b.lines.map((l, j) => <div key={j}><R r={l} /></div>)}</div>
      {f && <p className="sg-i">Firma puesta por {f.by}, {date(f.at, true)} {sello.activa && <button type="button" disabled={sello.quieto} onClick={() => sello.firmar(n)}>Cambiar</button>} <button type="button" disabled={sello.quieto} onClick={() => sello.quitar(n)}>Quitar</button></p>}</div>;
  })}</div>;
}
const TINTAS = [["#12309c", "Azul"], ["#11131c", "Negra"]] as const;
export function Editor({ id, title, body, empresa, nit, logo, firmas, firmante, conFirma }: { conFirma: boolean; id: string; title: string; body: string; empresa: string; nit: string; logo: string | null; firmas: Firmas; firmante: string }) {
  const [t, setT] = useState(title), [b, setB] = useState(body), [g, setG] = useState({ t: title, b: body }), [r, setR] = useState<Res>({}), [p, start] = useTransition();
  const [fs, setFs] = useState(firmas), [cual, setCual] = useState<number | null>(null), [tinta, setTinta] = useState<string>(TINTAS[0][0]), [lista, setLista] = useState(false), [ef, setEf] = useState<Res>({});
  const [ver, setVer] = useState<"hoja" | "texto">("hoja");
  const ref = useRef<HTMLTextAreaElement>(null), dlg = useRef<HTMLDialogElement>(null), lienzo = useRef<Lienzo>(null), n = pendientes(b), sucio = t !== g.t || b !== g.b, cambio = b !== g.b;
  const hay = Object.keys(fs).length, lugares = useMemo(() => espacios(b), [b]), falta = lugares.findIndex((_, i) => cambio || !fs[i]), nombre = cual === null ? "" : plain(lugares[cual]?.[0] ?? []);
  useEffect(() => { if (!sucio) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f); }, [sucio]);
  const guardar = async () => {
    if (cambio && hay && !confirm("El documento ya está firmado. Si guardas estos cambios, la firma se quita y tendrás que firmar de nuevo. ¿Guardar?")) return false;
    const x = await guardarGenerado(id, t, b); setR(x); if (x.ok) { if (cambio) setFs({}); setG({ t, b }); } return !!x.ok;
  };
  useEffect(() => { alSalir(sucio ? guardar : null); return () => alSalir(null); });
  const bajar = (f: string) => start(async () => { if (sucio && !(await guardar())) return; const url = `/api/generado/${id}?f=${f}`; if (!abrirArchivo(url)) location.href = url; });
  const imprimir = () => {
    if (matchMedia("(pointer: coarse)").matches) return bajar("pdf"); // En el celular se imprime desde «Enviar».
    const url = `/api/generado/${id}?imprimir`, w = window.open(sucio ? "" : url, "_blank");
    if (sucio) start(async () => { if (!(await guardar())) return void w?.close(); if (w) w.location.href = url; else location.href = url; });
    else if (!w) location.href = url;
  };
  const ir = () => { flushSync(() => setVer("texto")); const m = /\[COMPLETAR:[^\]]*\]/.exec(b), e = ref.current; if (m && e) { e.focus(); e.setSelectionRange(m.index, m.index + m[0].length); e.scrollTop = (b.slice(0, m.index).split("\n").length - 4) * 22; } };
  const firmar = (i: number) => {
    if (n) { setR({ error: n === 1 ? "Completa el dato en amarillo antes de firmar." : `Completa los ${n} datos en amarillo antes de firmar.` }); return ir(); }
    start(async () => { if (sucio && !(await guardar())) return; setR({}); setEf({}); setLista(false); setCual(i); dlg.current?.showModal(); });
  };
  const listo = () => start(async () => {
    const png = lienzo.current?.png(); if (!png || cual === null) return;
    const x: Res & { firma?: FirmaDoc } = await firmarGenerado(id, cual, g.b, png).catch(() => ({ error: "No hay conexión. Tu firma sigue aquí: intenta de nuevo." }));
    if (!x.firma) return setEf(x);
    const y: Firmas = { ...fs, [cual]: x.firma }; setFs(y); dlg.current?.close();
    setR({ ok: lugares.every((_, i) => y[i]) ? "Documento firmado. Ya puedes descargarlo o imprimirlo." : "Firma guardada. Falta otra firma en este documento." });
  });
  const quitar = (i: number) => { if (confirm("¿Quitar esta firma del documento?")) start(async () => { const x = await quitarFirma(id, i); setR(x); if (x.ok) setFs(({ [i]: _, ...o }) => o); }); };
  return <div className="stack-s">
    <div className="between"><input className="in" style={{ flex: "1 1 260px", width: "auto", fontWeight: 600 }} value={t} onChange={(e) => setT(e.target.value)} aria-label="Título" /><div className="row ed-b"><button className="btn" disabled={p || !sucio} onClick={() => start(async () => void (await guardar()))}>{p ? "Un momento…" : sucio ? "Guardar cambios" : "Guardado"}</button><button className="btn" disabled={p} onClick={() => bajar("docx")}>Descargar Word</button><button className="btn" disabled={p} onClick={imprimir}><Printer size={17} aria-hidden />Imprimir</button><span className="fija dos"><button className={`btn ${falta < 0 || !conFirma ? "pri" : ""}`} disabled={p} onClick={() => bajar("pdf")}><FileDown size={17} aria-hidden />Descargar PDF</button>{falta >= 0 && conFirma && <button className="btn firmar" disabled={p} onClick={() => firmar(falta)}><PenLine size={18} aria-hidden />Firmar con el dedo</button>}</span></div></div>
    {n > 0 ? <div className="msg warn between"><span>{n === 1 ? "Falta 1 dato" : `Faltan ${n} datos`} por completar, resaltados en amarillo.</span><button className="btn sm" onClick={ir}>Ir al siguiente</button></div>
      : cambio && hay ? <p className="msg warn">Cambiaste el texto de un documento firmado. Al guardar, la firma se quita y debes firmar de nuevo.</p>
      : !conFirma && !hay ? <p className="msg info">Sin datos pendientes. Revísalo contra el pliego, imprímelo y fírmalo a mano. La firma con el dedo viene en los planes Profesional y Agencia. <Link href="/ajustes#plan">Ver planes</Link></p>
      : !lugares.length ? <div className="msg warn between"><span>Este documento no tiene espacio para la firma.</span><button className="btn sm" onClick={() => setB(`${b.trimEnd()}\n\nfirma: ${firmante}`)}>Agregar espacio</button></div>
      : !hay && <p className="msg ok">Sin datos pendientes. Revísalo contra el pliego y fírmalo.</p>}
    <Msg r={r} />
    <div className="seg" role="group" aria-label="Qué ver"><button type="button" aria-pressed={ver === "hoja"} onClick={() => setVer("hoja")}>Ver documento</button><button type="button" aria-pressed={ver === "texto"} onClick={() => setVer("texto")}>Editar texto</button></div>
    <div className={`editor v-${ver}`}><div className="field"><textarea ref={ref} value={b} onChange={(e) => { setB(e.target.value); setR({}); }} aria-label="Contenido" spellCheck /><small># título, ## subtítulo, **negrita**, - lista, | columna | columna |, --- salto de página, firma: nombre; documento; cargo</small></div><Hoja body={b} empresa={empresa} nit={nit} logo={logo} sello={{ firmas: cambio ? {} : fs, firmar, quitar, quieto: p, activa: conFirma }} /></div>
    <dialog ref={dlg} className="fm-d" aria-label="Firmar el documento" onClose={() => setCual(null)}>{cual !== null && <div className="stack-s">
      <div className="between"><h2>Firma de {nombre}</h2><div className="tintas" role="radiogroup" aria-label="Color de la tinta">{TINTAS.map(([c, x]) => <label key={c}><input type="radio" name="tinta" checked={tinta === c} onChange={() => setTinta(c)} /><i style={{ background: c }} />{x}</label>)}</div></div>
      <Firma ref={lienzo} color={tinta} onCambio={setLista} nombre={nombre} /><Msg r={ef} />
      <p className="small mute">Al firmar, confirmas que eres esta persona o que tienes su autorización. Si el pliego exige firma digital certificada o firma a mano, sigue lo que pida.</p>
      <div className="row fm-f"><button type="button" className="btn" onClick={() => dlg.current?.close()}>Cancelar</button><button type="button" className="btn firmar" disabled={!lista || p} onClick={listo}>{p ? "Firmando…" : "Poner mi firma"}</button></div></div>}</dialog></div>;
}
