"use client";
import { useBusqueda, useRastro } from "./volver";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Bell, BrainCircuit, Building2, CalendarDays, FileText, FolderOpen, Home, KanbanSquare, LineChart, Menu, Search, Settings, SlidersHorizontal, Sparkles, Upload, Users, X } from "lucide-react";
import { manualEn } from "@/lib/manual";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { registrarDoc, type NuevoDoc, type Res } from "@/lib/actions";

type Accion = (p: Res, f: FormData) => Promise<Res>;

const TABS: [string, string, typeof Home][] = [["/inicio", "Inicio", Home], ["/buscar", "Buscar", Search], ["/oportunidades", "Oportunidades", Sparkles], ["/postulaciones", "Postulaciones", KanbanSquare]];
/** En computador, un menú lateral. En celular, barra inferior y el resto de secciones en «Más». */
export function Sidebar({ brand, foot, nuevas, admin, empresa }: { brand: React.ReactNode; foot: React.ReactNode; nuevas: number; admin: boolean; empresa: string }) {
  const path = usePathname(), [open, setOpen] = useState(false), busqueda = useBusqueda();
  useRastro(empresa);
  // «Buscar» devuelve a la última búsqueda; estando ya en ella, empieza de nuevo.
  const ir = (href: string) => (href === "/buscar" && !path.startsWith("/buscar") ? busqueda : href);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.documentElement.classList.add("quieta"); addEventListener("keydown", f);
    return () => { document.documentElement.classList.remove("quieta"); removeEventListener("keydown", f); };
  }, [open]);
  const items: [string, string, typeof Home][] = [
    ["/inicio", "Inicio", Home], ["/buscar", "Buscar procesos", Search], ["/oportunidades", "Oportunidades", Sparkles], ["/alertas", "Alertas", Bell],
    ["/ia", "Pliegos con IA", BrainCircuit], ["/postulaciones", "Postulaciones", KanbanSquare], ["/agenda", "Agenda", CalendarDays], ["/documentos", "Documentos", FolderOpen],
    ["/generador", "Generar documentos", FileText], ["/mercado", "Mercado", LineChart], ["/empresa", "Mi empresa", Building2], ...(admin ? [["/clientes", "Clientes", Users] as [string, string, typeof Home]] : []), ["/ajustes", "Ajustes", Settings],
  ];
  const en = (href: string) => path.startsWith(href) || (href === "/buscar" && path.startsWith("/proceso")), enTab = TABS.some(([h]) => en(h)), n = nuevas > 0 && <span className="count num">{nuevas > 999 ? "999+" : nuevas}</span>;
  return <>
    <aside className={`side ${open ? "open" : ""}`}>
      <div className="side-h">{brand}<button type="button" className="chip-e" onClick={() => setOpen(!open)} aria-label={`${empresa}: abrir el menú`}>{empresa}</button></div>
      <div className="side-c" id="menu-mas">
        <nav className="nav" aria-label="Principal">
          {items.map(([href, label, I]) => <Link key={href} href={ir(href)} className={TABS.some(([h]) => h === href) ? "en-tab" : undefined} aria-current={en(href) ? "page" : undefined}><I size={18} strokeWidth={1.9} aria-hidden />{label}{href === "/oportunidades" && n}</Link>)}
        </nav>
        <a className="ayuda" href={manualEn(path)} target="_blank" rel="noreferrer"><BookOpen size={18} strokeWidth={1.9} aria-hidden />Manual de usuario</a>
        {foot}
      </div>
      {open && <button type="button" className="velo" aria-label="Cerrar el menú" onClick={() => setOpen(false)} />}
    </aside>
    <nav className="tabs" aria-label="Accesos rápidos">
      {TABS.map(([href, label, I]) => <Link key={href} href={ir(href)} aria-current={en(href) && !open ? "page" : undefined} onClick={() => setOpen(false)}><I size={23} strokeWidth={1.9} aria-hidden /><span>{label}</span>{href === "/oportunidades" && n}</Link>)}
      <button type="button" className="tab-m" aria-expanded={open} aria-controls="menu-mas" data-on={open || !enTab || undefined} onClick={() => setOpen(!open)}>{open ? <X size={23} aria-hidden /> : <Menu size={23} aria-hidden />}<span>Más</span></button>
    </nav></>;
}

export function Submit({ children, className = "btn pri", ...r }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return <button {...r} type="submit" className={className} disabled={pending || r.disabled} aria-busy={pending}>{pending ? "Un momento…" : children}</button>;
}
export function Msg({ r }: { r: Res }) {
  return <div aria-live="polite" style={{ display: "contents" }}>{r.error ? <p className="msg err">{r.error}</p> : r.ok ? <p className="msg ok">{r.ok}</p> : null}</div>;
}
/** Formulario con estado: conserva lo escrito si algo falla y muestra el resultado. */
export function Form({ action, children, submit, className = "stack-s", reset, btn, foot }: { action: Accion; children?: React.ReactNode; submit: React.ReactNode; className?: string; reset?: boolean; btn?: string; foot?: React.ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  const [r, run, pending] = useActionState(action, {} as Res);
  const [, start] = useTransition();
  useEffect(() => { if (r.ok && reset) ref.current?.reset(); }, [r, reset]);
  return (
    <form ref={ref} className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(() => run(f)); }}>
      {children}
      <div className="stack-s full"><Msg r={r} /><div className="row"><button className={btn ?? "btn pri"} disabled={pending} aria-busy={pending}>{pending ? "Un momento…" : submit}</button>{foot}</div></div>
    </form>
  );
}
export function Confirm({ action, id, children, ask, className = "btn sm quiet bad", label }: { action: (f: FormData) => Promise<void>; id: string; children: React.ReactNode; ask: string; className?: string; label?: string }) {
  return <form action={action} onSubmit={(e) => { if (!confirm(ask)) e.preventDefault(); }} style={{ display: "inline" }}><input type="hidden" name="id" value={id} /><Submit className={className} aria-label={label} title={label}>{children}</Submit></form>;
}
export function Dialog({ label, title, children, className = "btn" }: { label: React.ReactNode; title: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false);
  return <><button type="button" className={className} onClick={() => { setOpen(true); ref.current?.showModal(); }}>{label}</button>
    <dialog ref={ref} aria-label={title} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="between" style={{ marginBottom: 18 }}><h2>{title}</h2><button type="button" className="btn quiet icon" aria-label="Cerrar" onClick={() => ref.current?.close()}><X size={19} /></button></div>{open && children}
    </dialog></>;
}

const PARTE = 3 * 1024 * 1024;
export async function subir(file: File, progreso?: (p: number) => void): Promise<string> {
  const leer = async (r: Response) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "La subida falló. Revisa tu conexión e intenta de nuevo."); return j; };
  const { id } = await leer(await fetch("/api/files", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: file.name, mime: file.type, size: file.size }) }));
  const n = Math.ceil(file.size / PARTE);
  for (let i = 0; i < n; i++) {
    await leer(await fetch(`/api/files/${id}?i=${i}`, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: file.slice(i * PARTE, (i + 1) * PARTE) }));
    progreso?.(Math.round((100 * (i + 1)) / n));
  }
  return id;
}
export function Subir({ categorias, category, itemId, bidId, onDone }: { categorias: { key: string; label: string; dias?: number }[]; category?: string; itemId?: string; bidId?: string; onDone?: () => void }) {
  const [files, setFiles] = useState<{ f: File; n: string }[]>([]), [r, setR] = useState<Res>({}), [p, setP] = useState<{ i: number; x: number } | null>(null), [cat, setCat] = useState(category || "otros");
  const [issued, setIssued] = useState(""), [expires, setExpires] = useState(""), [over, setOver] = useState(false);
  const router = useRouter(), dias = categorias.find((c) => c.key === cat)?.dias;
  const sugerir = (fecha: string, d?: number) => { if (fecha && d) { const x = new Date(`${fecha}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); setExpires(x.toISOString().slice(0, 10)); } };
  // Lo nuevo se suma a lo ya elegido. En el celular todas las fotos se llaman igual: se comparan también por peso y fecha.
  const agregar = (l: FileList | null) => { const xs = [...(l ?? [])]; setR({}); setFiles((a) => [...a, ...xs.filter((x) => !a.some(({ f }) => f.name === x.name && f.size === x.size && f.lastModified === x.lastModified)).map((f) => ({ f, n: f.name.replace(/\.[^.]+$/, "") }))].slice(0, 20)); };
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!files.length) return setR({ error: "Elige un archivo." });
    let hechos = 0; setR({});
    try {
      for (const { f, n } of files) {
        const i = hechos + 1; setP({ i, x: 0 });
        const d: NuevoDoc = { fileId: await subir(f, (x) => setP({ i, x })), name: n || f.name.replace(/\.[^.]+$/, ""), category: cat, issued, expires, bidId, itemId, suma: hechos > 0 };
        const x = await registrarDoc(d);
        if (x.error) throw new Error(x.error);
        hechos++;
      }
      setFiles([]); setR({ ok: files.length === 1 ? "Documento guardado" : `${files.length} documentos guardados` }); router.refresh(); onDone?.();
    } catch (x) {
      // Los que ya subieron no se repiten al intentar de nuevo.
      setFiles((a) => a.slice(hechos)); if (hechos) router.refresh();
      setR({ error: `${hechos ? `${hechos === 1 ? "Se guardó 1 documento" : `Se guardaron ${hechos} documentos`}. Falta el resto: ` : ""}${x instanceof Error ? x.message : "La subida falló."}` });
    } finally { setP(null); }
  }
  return (
    <form className="stack-s" onSubmit={enviar}>
      <label className={`drop ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); agregar(e.dataTransfer.files); }}>
        <Upload size={22} style={{ margin: "0 auto 4px" }} /><span className="strong">{files.length ? "Agregar otro archivo" : "Elige uno o varios archivos"}</span><span className="help">PDF, Word, Excel, imágenes o ZIP de hasta 60 MB</span>
        <input type="file" multiple aria-label="Archivo" disabled={p != null} onChange={(e) => { agregar(e.target.files); e.target.value = ""; }} />
      </label>
      {files.length > 0 && <ul className="subs" aria-label="Archivos elegidos">{files.map(({ f, n }, i) => <li key={`${f.name}${f.size}${f.lastModified}`}><input className="in" value={n} aria-label={`Nombre del documento ${i + 1}`} onChange={(e) => setFiles((a) => a.map((x) => (x.f === f ? { f, n: e.target.value } : x)))} /><button type="button" className="btn quiet icon" disabled={p != null} aria-label={`Quitar ${n || f.name}`} onClick={() => setFiles((a) => a.filter((x) => x.f !== f))}><X size={18} aria-hidden /></button></li>)}</ul>}
      <div className="grid-f">
        <label className="field full"><span>Categoría</span><select value={cat} onChange={(e) => { setCat(e.target.value); sugerir(issued, categorias.find((c) => c.key === e.target.value)?.dias); }}>{categorias.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
        <label className="field"><span>Fecha de expedición</span><input type="date" value={issued} onChange={(e) => { setIssued(e.target.value); sugerir(e.target.value, dias); }} /></label>
        <label className="field"><span>Vence</span><input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /><small>{dias ? `Sugerimos ${dias} días. Ajusta según el pliego.` : "Te avisamos por correo antes de esta fecha."}</small></label>
      </div>
      {p != null && <div className="bar" role="progressbar" aria-valuenow={p.x} aria-label="Progreso de la subida"><i style={{ width: `${p.x}%` }} /></div>}
      <Msg r={r} /><div><button className="btn pri" disabled={p != null}>{p != null ? `Subiendo ${files.length > 1 ? `${p.i} de ${files.length}, ` : ""}${p.x} %` : files.length > 1 ? `Guardar ${files.length} documentos` : "Guardar documento"}</button></div>
    </form>
  );
}
export function LogoUp({ save }: { save: (id: string) => Promise<Res> }) {
  const [r, setR] = useState<Res>({}), [busy, setBusy] = useState(false), router = useRouter();
  return <div className="stack-s"><label className="btn" style={{ position: "relative", justifySelf: "start" }}><Upload size={16} />{busy ? "Subiendo…" : "Subir logo"}
    <input type="file" accept="image/png,image/jpeg" disabled={busy} aria-label="Subir logo" style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} onChange={async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      if (!/^image\/(png|jpeg)$/.test(f.type)) return setR({ error: "El logo debe ser PNG o JPG." });
      if (f.size > 3e6) return setR({ error: "El logo debe pesar menos de 3 MB." });
      setBusy(true); try { setR(await save(await subir(f))); router.refresh(); } catch (x) { setR({ error: (x as Error).message }); } finally { setBusy(false); }
    }} /></label><Msg r={r} /></div>;
}
export function BotonAccion({ run, children, className = "btn" }: { run: () => Promise<Res>; children: React.ReactNode; className?: string }) {
  const [r, setR] = useState<Res>({}), [p, start] = useTransition();
  return <div className="stack-s"><div><button className={className} disabled={p} onClick={() => start(async () => setR(await run()))}>{p ? "Un momento…" : children}</button></div><Msg r={r} /></div>;
}
export function AutoSelect(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

/** En celular los filtros van plegados; igual se envían con la búsqueda. */
export function MasFiltros({ activos, children }: { activos: number; children: React.ReactNode }) {
  const [ver, setVer] = useState(false);
  return <><button type="button" className="btn mas-b" aria-expanded={ver} onClick={() => setVer(!ver)}><SlidersHorizontal size={17} aria-hidden />{ver ? "Ocultar filtros" : `Más filtros${activos ? ` (${activos})` : ""}`}</button><div className={`mas ${ver ? "ver" : ""}`}>{children}</div></>;
}
