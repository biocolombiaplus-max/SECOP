"use client";
import { Check, FileText, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Msg, subir } from "./client";
import { analizarPliego, registrarDoc, type Res } from "@/lib/actions";

interface Doc { file: string; name: string }
const LEGIBLE = /\.(pdf|docx|txt|png|jpe?g)$/i;
export function PliegoForm({ pid, bidId, pliegos, mias }: { pid: string; bidId?: string; pliegos: Doc[]; mias: (Doc & { tipo: string })[] }) {
  const [files, setFiles] = useState<File[]>([]), [sel, setSel] = useState<string[]>(pliegos.slice(0, 1).map((d) => d.file)), [yo, setYo] = useState<string[]>([]), [r, setR] = useState<Res>({}), [p, setP] = useState(""), [over, setOver] = useState(false);
  const alternar = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const elegir = (l: FileList | null) => {
    const f = [...(l ?? [])], malo = f.find((x) => !LEGIBLE.test(x.name));
    setR(malo ? { error: `No podemos leer «${malo.name}». Usa PDF, Word (.docx) o fotos; si es un ZIP, descomprímelo primero.` } : {});
    setFiles(f.filter((x) => LEGIBLE.test(x.name)).slice(0, 5));
  };
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length && !sel.length) return setR({ error: "Sube el pliego primero." });
    setR({}); const nuevos: string[] = [];
    try {
      for (const f of files) {
        setP(`Subiendo ${f.name}`);
        const id = await subir(f, (x) => setP(`Subiendo ${x} %`)), d = await registrarDoc({ fileId: id, name: f.name.replace(/\.[^.]+$/, ""), category: "pliegos", issued: "", expires: "", bidId });
        if (d.error) throw new Error(d.error);
        nuevos.push(id);
      }
      setFiles([]); setSel((s) => [...s, ...nuevos]); setP("Empezando la lectura…");
      const x = await analizarPliego(pid, [...sel, ...nuevos], yo);
      if (x?.error) throw new Error(x.error);
    } catch (x) {
      if (String((x as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) throw x;
      setR({ error: x instanceof Error ? x.message : "Algo falló. Intenta de nuevo." }); setP("");
    }
  }
  return <form className="stack-s" onSubmit={enviar}>
    <label className={`drop ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); elegir(e.dataTransfer.files); }}>
      <Upload size={24} style={{ margin: "0 auto 4px" }} aria-hidden /><span className="strong">{files.length ? files.map((f) => f.name).join(", ") : "Sube el pliego de condiciones"}</span><span className="help">PDF o Word. Hasta 5 archivos: pliego, anexo técnico y adendas.</span>
      <input type="file" multiple accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" aria-label="Pliego de condiciones" onChange={(e) => elegir(e.target.files)} /></label>
    {pliegos.length > 0 && <fieldset className="ia-op"><legend>O usa los que ya subiste</legend>{pliegos.map((d) => <label key={d.file}><input type="checkbox" checked={sel.includes(d.file)} onChange={() => setSel(alternar(sel, d.file))} /><span>{d.name}</span></label>)}</fieldset>}
    {mias.length > 0 && <fieldset className="ia-op"><legend>Que lea también tus documentos (opcional)</legend>{mias.map((d) => <label key={d.file}><input type="checkbox" checked={yo.includes(d.file)} onChange={() => setYo(alternar(yo, d.file))} /><span>{d.name} <small className="mute">{d.tipo}</small></span></label>)}<p className="small mute">Con la llave gratis, Google puede usar lo que envías para mejorar sus productos y una persona podría revisarlo. Si no los marcas, usamos los datos que ya tienes en Mi empresa.</p></fieldset>}
    <Msg r={r} /><div className={files.length || sel.length ? "fija" : ""}><button className="btn pri wide" disabled={!!p} aria-busy={!!p}>{p || "Analizar el pliego"}</button></div>
  </form>;
}
const PASOS = ["Enviando el pliego a Gemini", "Leyendo cada página", "Calculando tus posibilidades"];
/** Consulta el avance hasta que el análisis termina. */
export function Leyendo({ paso }: { paso: string }) {
  const router = useRouter(), en = Math.max(0, PASOS.indexOf(paso));
  useEffect(() => { const i = setInterval(() => router.refresh(), 4000); return () => clearInterval(i); }, [router]);
  return <section className="panel ia-l" role="status"><FileText size={34} aria-hidden /><h2>Estamos leyendo el pliego por ti</h2><p>Suele tardar entre uno y cuatro minutos. Puedes salir de esta página: el análisis sigue y lo encuentras en «Pliegos con IA».</p>
    <ol>{PASOS.map((x, i) => <li key={x} data-e={i < en ? "ok" : i === en ? "en" : undefined}>{i < en ? <Check size={18} aria-hidden /> : <i aria-hidden />}{x}</li>)}</ol></section>;
}
