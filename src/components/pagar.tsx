"use client";
import { ArrowRight, Check, Copy, CreditCard, Lock, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { iniciarEpayco, reportarLlave } from "@/lib/actions";
import { Form } from "./client";

declare global { interface Window { ePayco?: any } }
let carga: Promise<void> | undefined;
const libreria = () => (carga ??= new Promise<void>((ok, mal) => {
  if (window.ePayco) return ok();
  const s = document.createElement("script");
  s.src = "https://checkout.epayco.co/checkout-v2.js"; s.onload = () => ok(); s.onerror = () => { carga = undefined; s.remove(); mal(new Error("carga")); };
  document.head.append(s);
}));

/** Consulta de nuevo mientras el pago está en proceso; se detiene a los 15 minutos. */
export function Esperar({ cada = 5 }: { cada?: number }) {
  const r = useRouter();
  useEffect(() => { let n = 0; const t = setInterval(() => { if (++n * cada > 900) clearInterval(t); else if (!document.hidden) r.refresh(); }, cada * 1000); return () => clearInterval(t); }, [r, cada]);
  return null;
}
function Copiar({ texto, nombre, visible }: { texto: string; nombre: string; visible: string }) {
  const [ok, setOk] = useState(false);
  return <div className="pg-copia"><span><small>{nombre}</small><b>{visible}</b></span><button type="button" className="btn" onClick={async () => {
    try { await navigator.clipboard.writeText(texto); } catch { const a = document.createElement("textarea"); a.value = texto; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
    setOk(true); setTimeout(() => setOk(false), 2200);
  }}>{ok ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}<span aria-live="polite">{ok ? "Copiado" : "Copiar"}</span><span className="sr"> {nombre.toLowerCase()}</span></button></div>;
}
export function Metodos({ id, codigo, precio, monto, llave, titular, conEpayco }: { id: string; codigo: string; precio: string; monto: number; llave: string; titular: string; conEpayco: boolean }) {
  const [m, setM] = useState(conEpayco ? "epayco" : "llave"), [error, setError] = useState(""), [abierto, setAbierto] = useState(false), [cargando, start] = useTransition(), r = useRouter();
  const pagar = () => start(async () => {
    setError("");
    try {
      const [s] = await Promise.all([iniciarEpayco(id), libreria()]);
      if (s.error || !s.sessionId) return setError(s.error ?? "No pudimos abrir ePayco. Intenta de nuevo.");
      const c = window.ePayco.checkout.configure({ sessionId: s.sessionId, type: "onpage", test: s.test });
      c.setHooks?.({ onResponse: () => { setAbierto(true); r.refresh(); }, onClosed: () => { setAbierto(true); r.refresh(); }, onErrors: () => setError("ePayco no pudo procesar el pago. Intenta de nuevo o paga con llave.") });
      setAbierto(true);
      // open() devuelve una promesa: sin este catch, si la ventana no abre la persona no vería nada.
      Promise.resolve(c.open()).catch(() => setError("No pudimos abrir ePayco. Revisa tu conexión o paga con llave."));
    } catch { setError("No pudimos abrir ePayco. Revisa tu conexión o paga con llave."); }
  });
  return <div className="pg-met">{abierto && <Esperar />}
    {conEpayco && <div className="pg-tabs" role="radiogroup" aria-label="Forma de pago">{([["epayco", CreditCard, "Tarjeta, PSE o efectivo", "Activación al confirmarse", ["Visa", "Mastercard", "PSE", "Efecty"]], ["llave", Smartphone, "Nequi o llave", "Desde la app de tu banco", ["Nequi", "Bre-B"]]] as const).map(([k, I, t, d, m2]) =>
      <label key={k} className={k}><input type="radio" name="metodo" checked={m === k} onChange={() => setM(k)} /><span><span className="pg-ico"><I size={24} aria-hidden /></span><i className="pg-tick" aria-hidden><Check size={16} strokeWidth={3} /></i><b>{t}</b><small>{d}</small><span className="pg-marcas">{m2.map((x) => <em key={x}>{x}</em>)}</span></span></label>)}</div>}
    {m === "epayco" ? <div className="pg-cuerpo"><h2>Paga en línea con ePayco</h2><p>Se abre una ventana segura de ePayco. Eliges tu medio de pago y, cuando se confirme, creas tu contraseña aquí mismo.</p>
      {error && <p className="msg err" role="alert">{error}</p>}<button className="pg-pagar" onClick={pagar} disabled={cargando}><Lock size={21} aria-hidden /><span>{cargando ? "Abriendo ePayco…" : `Pagar ${precio}`}</span><ArrowRight size={23} aria-hidden /></button><p className="help">Adjudica no ve ni guarda los datos de tu tarjeta o tu banco.</p></div>
      : <div className="pg-cuerpo llave"><h2>Paga con Nequi o desde tu banco</h2><ol><li>Abre Nequi o la app de tu banco y elige enviar dinero a una llave (Bre-B).</li><li>Pega la llave y revisa que aparezca <b>{titular}</b>.</li><li>Envía el valor exacto y vuelve aquí a reportarlo.</li></ol>
        <div className="pg-datos"><Copiar nombre="Llave" texto={llave} visible={llave} /><Copiar nombre="Valor" texto={String(monto)} visible={precio} /><Copiar nombre="Mensaje, si tu app lo permite" texto={codigo} visible={codigo} /></div>
        <Form action={reportarLlave} submit={<><Check size={22} aria-hidden /><span>Ya hice el pago</span><ArrowRight size={23} aria-hidden /></>} btn="pg-pagar" className="grid-f"><input type="hidden" name="id" value={id} /><label className="field"><span>¿A nombre de quién salió el pago?</span><input name="payer" autoComplete="name" required maxLength={120} /></label><label className="field"><span>Número del comprobante</span><input name="note" required maxLength={80} autoComplete="off" /></label></Form>
        <p className="help">Verificamos que el dinero haya llegado y activamos tu plan. Te avisamos por correo.</p></div>}
  </div>;
}
