"use client";
import { ChevronLeft, Download, FileArchive, FileText, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const RUTA = /^(\/api\/(files|generado|expediente|analisis)\/|\/manual-bioadjudica\.pdf)/;
/** En el celular y en la app instalada, un archivo abierto directamente ocupa toda la pantalla y no deja volver. */
const enCelular = () => matchMedia("(pointer: coarse)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const esApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Abre el archivo en el visor. Devuelve false si el equipo lo maneja mejor por su cuenta. */
export function abrirArchivo(url: string): boolean {
  if (!enCelular()) return false;
  dispatchEvent(new CustomEvent("visor", { detail: url }));
  return true;
}
const nombreDe = (r: Response, url: string) => {
  const h = r.headers.get("content-disposition") ?? "", m = /filename\*=UTF-8''([^;]+)/i.exec(h);
  try { if (m) return decodeURIComponent(m[1]); } catch { /* nombre dañado */ }
  return /filename="([^"]+)"/.exec(h)?.[1] ?? (url.startsWith("/manual") ? "Manual de BIOadjudica.pdf" : "documento");
};
const peso = (n: number) => (n > 1e6 ? `${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export function Visor() {
  const [url, setUrl] = useState<string | null>(null), [f, setF] = useState<File | null>(null), [error, setError] = useState(""), [aviso, setAviso] = useState("");
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const abrir = (e: Event) => { setF(null); setError(""); setAviso(""); setUrl((e as CustomEvent<string>).detail); };
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || a.origin !== location.origin || !RUTA.test(a.pathname)) return;
      if (abrirArchivo(a.pathname + a.search + a.hash)) e.preventDefault();
    };
    addEventListener("visor", abrir); document.addEventListener("click", clic);
    return () => { removeEventListener("visor", abrir); document.removeEventListener("click", clic); };
  }, []);
  useEffect(() => {
    if (!url) return;
    const c = new AbortController();
    // El botón «atrás» del teléfono cierra el visor en vez de salir de la página.
    history.pushState({ ...history.state, visor: true }, "");
    const atras = () => setUrl(null);
    addEventListener("popstate", atras); dlg.current?.showModal();
    fetch(url.split("#")[0], { signal: c.signal }).then(async (r) => {
      if (!r.ok) throw new Error(r.status === 404 ? "No encontramos este archivo. Puede que tu sesión haya terminado." : "No pudimos preparar el archivo. Intenta de nuevo.");
      const b = await r.blob(); setF(new File([b], nombreDe(r, url), { type: (r.headers.get("content-type") ?? b.type).split(";")[0] }));
    }).catch((e) => { if (!c.signal.aborted) setError(e instanceof TypeError ? "No hay conexión. Cierra e intenta de nuevo." : (e as Error).message); });
    return () => { c.abort(); removeEventListener("popstate", atras); };
  }, [url]);
  if (!url) return null;
  const cerrar = () => { setUrl(null); if (history.state?.visor) history.back(); };
  const puede = !!f && !!navigator.canShare?.({ files: [f] }), apple = esApple(), pdf = f?.type === "application/pdf";
  const enviar = async () => { try { await navigator.share({ files: [f!] }); } catch (e) { if ((e as Error).name !== "AbortError") setAviso("Tu teléfono no pudo abrir las opciones para enviar. Intenta de nuevo."); } };
  const guardar = () => { const u = URL.createObjectURL(f!), a = document.createElement("a"); a.href = u; a.download = f!.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); setAviso("Descargando. Lo encuentras en las descargas de tu teléfono."); };
  return <dialog ref={dlg} className="vis" aria-label={f?.name ?? "Documento"} onCancel={(e) => { e.preventDefault(); cerrar(); }}>
    <header><button type="button" className="vis-c" onClick={cerrar}><ChevronLeft size={24} aria-hidden />Cerrar</button><div><b>{f?.name ?? "Documento"}</b>{f && <small>{peso(f.size)}</small>}</div></header>
    <div className="vis-m">{error ? <div className="vis-i" role="alert"><FileText size={44} aria-hidden /><p>{error}</p></div>
      : !f ? <div className="vis-i" role="status"><i className="vis-g" aria-hidden /><p>Preparando tu documento…</p></div>
      : pdf ? <Paginas f={f} ir={Number(/#page=(\d+)/.exec(url)?.[1] ?? 1)} />
      : f.type.startsWith("image/") ? <Foto f={f} />
      : <div className="vis-i">{/\.(zip|rar|7z)$/i.test(f.name) ? <FileArchive size={52} aria-hidden /> : <FileText size={52} aria-hidden />}<b>{f.name}</b><p>Tu archivo está listo. {apple || puede ? "Envíalo o guárdalo" : "Guárdalo"} con el botón de abajo.</p></div>}</div>
    {f && <footer>{aviso && <p role="status">{aviso}</p>}<div>{puede && <button type="button" className="btn pri" onClick={enviar}><Share size={19} aria-hidden />{apple ? "Enviar o guardar" : "Enviar"}</button>}{(!puede || !apple) && <button type="button" className={`btn ${puede ? "" : "pri"}`} onClick={guardar}><Download size={19} aria-hidden />Guardar</button>}</div>{puede && apple && <small>WhatsApp, correo, imprimir o Guardar en Archivos</small>}</footer>}
  </dialog>;
}
function Foto({ f }: { f: File }) {
  const [u, setU] = useState("");
  useEffect(() => { const x = URL.createObjectURL(f); setU(x); return () => URL.revokeObjectURL(x); }, [f]);
  return u ? <img className="vis-f" src={u} alt={f.name} /> : null;
}
/** Dibuja solo las páginas cercanas a la pantalla, para que un pliego largo no agote la memoria del teléfono. */
function Paginas({ f, ir }: { f: File; ir: number }) {
  const caja = useRef<HTMLDivElement>(null), [error, setError] = useState(false), [n, setN] = useState(0), [en, setEn] = useState(1);
  useEffect(() => {
    let vivo = true, limpiar = () => {};
    (async () => {
      const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
      lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      const tarea = lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) });
      limpiar = () => void tarea.destroy();
      const doc = await tarea.promise, el = caja.current;
      if (!vivo || !el) return limpiar();
      const v1 = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (!vivo) return;
      const hojas = Array.from({ length: doc.numPages }, (_, i) => { const d = document.createElement("div"); d.className = "vis-p"; d.dataset.n = String(i + 1); d.style.aspectRatio = `${v1.width}/${v1.height}`; d.setAttribute("role", "img"); d.setAttribute("aria-label", `Página ${i + 1} de ${doc.numPages}`); return d; });
      el.replaceChildren(...hojas); setN(doc.numPages);
      const listas = new Map<Element, { cancel: () => void }>();
      const ver = new IntersectionObserver((xs) => xs.forEach(async (x) => {
        const d = x.target as HTMLDivElement;
        if (!x.isIntersecting) { listas.get(d)?.cancel(); listas.delete(d); d.replaceChildren(); return; }
        if (listas.has(d)) return;
        const t = { cancel: () => {} }; listas.set(d, t);
        const pag = await doc.getPage(Number(d.dataset.n)).catch(() => null);
        if (!pag || listas.get(d) !== t) return;
        const v = pag.getViewport({ scale: 1 }), k = (d.clientWidth * Math.min(3, Math.max(2, devicePixelRatio))) / v.width, w = pag.getViewport({ scale: k }), c = document.createElement("canvas");
        c.width = w.width; c.height = w.height; d.style.aspectRatio = `${v.width}/${v.height}`;
        const r = pag.render({ canvas: c, viewport: w }); t.cancel = () => r.cancel();
        await r.promise.then(() => { if (listas.get(d) === t) d.replaceChildren(c); }, () => {});
      }), { root: el.parentElement, rootMargin: "120% 0px" });
      const cual = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) setEn(Number((x.target as HTMLElement).dataset.n)); }), { root: el.parentElement, rootMargin: "-45% 0px -54% 0px" });
      if (ir > 1) hojas[Math.min(ir, hojas.length) - 1].scrollIntoView();
      hojas.forEach((h) => { ver.observe(h); cual.observe(h); });
      limpiar = () => { ver.disconnect(); cual.disconnect(); listas.forEach((t) => t.cancel()); void tarea.destroy(); };
    })().catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; limpiar(); };
  }, [f, ir]);
  if (error) return <div className="vis-i"><FileText size={52} aria-hidden /><b>{f.name}</b><p>Tu documento está listo, pero no pudimos mostrarlo aquí. Puedes enviarlo o guardarlo.</p></div>;
  return <>{!n && <div className="vis-i" role="status"><i className="vis-g" aria-hidden /><p>Abriendo…</p></div>}<div ref={caja} className="vis-h" />{n > 1 && <span className="vis-n num" aria-hidden>{en} de {n}</span>}</>;
}
