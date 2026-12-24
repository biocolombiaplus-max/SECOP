"use client";
import { Eraser, Undo2 } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

/** Cada punto va en proporción al ancho del recuadro: así la firma se conserva si el celular gira. */
type Punto = [x: number, y: number, grosor: number];
export interface Lienzo { png: () => string | null }
const FINO = 0.0042, GRUESO = 0.0105;

function pintar(g: CanvasRenderingContext2D, trazos: Punto[][], ancho: number, color: string, dx = 0, dy = 0) {
  g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = "round";
  for (const t of trazos) {
    const p = t.map(([x, y, w]) => [x * ancho - dx, y * ancho - dy, w * ancho]);
    if (p.length < 3) { g.beginPath(); g.arc(p[0][0], p[0][1], p[0][2] * 0.7, 0, 7); g.fill(); }
    // Curvas entre los puntos medios: el trazo sale continuo, sin esquinas.
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], z = p[i - 2] ?? a;
      g.lineWidth = b[2]; g.beginPath(); g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      if (i === p.length - 1) g.lineTo(b[0], b[1]);
      g.stroke();
    }
  }
}

export function Firma({ color, onCambio, nombre, ref }: { color: string; onCambio?: (lista: boolean) => void; nombre?: string; ref?: React.Ref<Lienzo> }) {
  const cv = useRef<HTMLCanvasElement>(null), trazos = useRef<Punto[][]>([]), dedo = useRef<number | null>(null), ult = useRef({ x: 0, y: 0, t: 0, w: GRUESO }), [n, setN] = useState(0);
  const redibuja = useCallback(() => {
    const c = cv.current; if (!c) return;
    const r = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3);
    if (!r.width) return;
    // Al girar el celular el recuadro cambia de forma: la firma se ajusta para que se siga viendo completa.
    const alto = r.height / r.width, fondo = Math.max(0, ...trazos.current.flat().map((q) => q[1]));
    if (fondo > alto) { const f = (alto * 0.94) / fondo; trazos.current = trazos.current.map((t) => t.map(([x, y, w]) => [x * f, y * f, w * f])); }
    c.width = Math.round(r.width * k); c.height = Math.round(r.height * k);
    pintar(c.getContext("2d")!, trazos.current, c.width, color);
  }, [color]);
  useEffect(() => { redibuja(); const o = new ResizeObserver(redibuja); o.observe(cv.current!); return () => o.disconnect(); }, [redibuja]);
  const caja = () => { const p = trazos.current.flat(); return p.length ? { x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), y1: Math.max(...p.map((q) => q[1])) } : null; };
  // Un toque por accidente no cuenta como firma.
  const avisa = () => { const b = caja(); setN(trazos.current.length); onCambio?.(!!b && b.x1 - b.x0 + b.y1 - b.y0 > 0.12); };
  useImperativeHandle(ref, () => ({ png: () => {
    const b = caja(); if (!b) return null;
    const m = 0.012, ancho = Math.min(1400, 700 / Math.max(b.x1 - b.x0 + 2 * m, (b.y1 - b.y0 + 2 * m) * 2)), c = document.createElement("canvas");
    c.width = Math.ceil((b.x1 - b.x0 + 2 * m) * ancho); c.height = Math.ceil((b.y1 - b.y0 + 2 * m) * ancho);
    pintar(c.getContext("2d")!, trazos.current, ancho, color, (b.x0 - m) * ancho, (b.y0 - m) * ancho);
    return c.toDataURL("image/png");
  } }));
  const agrega = (e: { clientX: number; clientY: number; timeStamp: number }, r: DOMRect, nuevo = false) => {
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(r.height / r.width, Math.max(0, (e.clientY - r.top) / r.width)), u = ult.current;
    if (nuevo) { trazos.current.push([[x, y, GRUESO * 0.8]]); ult.current = { x, y, t: e.timeStamp, w: GRUESO * 0.8 }; return; }
    const d = Math.hypot(x - u.x, y - u.y); if (d < 0.003) return;
    // Rápido, trazo fino; despacio, trazo grueso: como un esfero.
    const w = u.w * 0.72 + Math.max(FINO, GRUESO - (d / Math.max(1, e.timeStamp - u.t)) * 2.6) * 0.28;
    trazos.current[trazos.current.length - 1].push([x, y, w]); ult.current = { x, y, t: e.timeStamp, w };
  };
  const fin = (e: React.PointerEvent) => { if (dedo.current !== e.pointerId) return; dedo.current = null; avisa(); };
  return <div className="fm"><div className="fm-c">
    <canvas ref={cv} role="img" aria-label={nombre ? `Recuadro para la firma de ${nombre}` : "Recuadro para firmar"}
      onPointerDown={(e) => { if (dedo.current !== null || e.button > 0) return; e.preventDefault(); dedo.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); agrega(e, e.currentTarget.getBoundingClientRect(), true); setN(trazos.current.length); redibuja(); }}
      onPointerMove={(e) => { if (dedo.current !== e.pointerId) return; const r = e.currentTarget.getBoundingClientRect(), ev = e.nativeEvent.getCoalescedEvents?.() ?? []; (ev.length ? ev : [e.nativeEvent]).forEach((x) => agrega(x, r)); redibuja(); }}
      onPointerUp={fin} onPointerCancel={fin} />
    {n === 0 && <p className="fm-p" aria-hidden>Firma aquí con el dedo</p>}<span className="fm-l" aria-hidden /></div>
    <div className="fm-b"><button type="button" className="btn sm" disabled={!n} onClick={() => { trazos.current.pop(); redibuja(); avisa(); }}><Undo2 size={15} aria-hidden />Deshacer</button><button type="button" className="btn sm" disabled={!n} onClick={() => { trazos.current = []; redibuja(); avisa(); }}><Eraser size={15} aria-hidden />Borrar</button></div>
  </div>;
}
