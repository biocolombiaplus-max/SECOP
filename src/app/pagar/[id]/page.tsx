import { CircleCheck, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Form } from "@/components/client";
import { Esperar, Metodos } from "@/components/pagar";
import { Marca } from "@/components/ui";
import { crearClave } from "@/lib/actions";
import { getSetting } from "@/lib/db";
import { date, money } from "@/lib/format";
import { datosLlave, pago } from "@/lib/pagos";
import { PLANES, type Ventas } from "@/lib/planes";
import "../../landing.css";
import "./pagar.css";

export const dynamic = "force-dynamic";
// El enlace identifica el pago: no debe aparecer en buscadores. A otros sitios solo viaja el dominio (next.config.ts).
export const metadata: Metadata = { title: "Pagar mi plan", robots: { index: false } };
export default async function P({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ volvio?: string; otra?: string }> }) {
  const p = await pago((await params).id), sp = await searchParams;
  if (!p) notFound();
  const [v, ep] = await Promise.all([getSetting<Ventas>("ventas"), getSetting("epayco")]), plan = PLANES.find((x) => x.key === p.plan)!, precio = money(p.amount), { llave, titular } = datosLlave(v);
  const wa = v?.whatsapp ? `https://wa.me/${v.whatsapp}?text=${encodeURIComponent(`Hola, es sobre mi pago ${p.code} de Adjudica.`)}` : "";
  const espera = p.state === "reportado" || (p.state === "pendiente" && !sp.otra);
  return <div className="pg"><header><Link href="/" className="brand"><Marca /></Link>{wa && <a href={wa}>¿Necesitas ayuda?</a>}</header>
    <main><section className="pg-res"><p>Plan {plan.nombre}</p><h1>{precio}</h1><p>por un mes, sin renovación automática</p><dl><div><dt>Empresa</dt><dd>{p.company}</dd></div><div><dt>Correo</dt><dd>{p.email}</dd></div><div><dt>Referencia</dt><dd>{p.code}</dd></div></dl>{!p.company_id && ["abierto", "rechazado"].includes(p.state) && <Link href={`/?plan=${p.plan}#planes`}>Cambiar de plan</Link>}</section>
      <section className="pg-panel">{p.state === "aprobado" ? <div className="pg-cuerpo"><CircleCheck size={42} className="pg-ok" aria-hidden /><h2>Recibimos tu pago</h2>
        {p.pending_user ? <><p>Tu plan está activo hasta el {date(p.until)}. Crea tu contraseña para entrar con {p.email}.</p><Form action={crearClave} submit="Crear contraseña y entrar" btn="lp-b wide"><input type="hidden" name="id" value={p.id} /><label className="field"><span>Contraseña</span><input type="password" name="password" minLength={10} autoComplete="new-password" required /><small>Mínimo 10 caracteres.</small></label></Form></>
          : p.until ? <><p>Tu plan está activo hasta el {date(p.until)}.</p><Link className="lp-b" href="/inicio">Entrar a Adjudica</Link></> : <p>Estamos activando tu plan. Te escribiremos a {p.email} apenas esté listo.</p>}</div>
        : espera ? <div className="pg-cuerpo"><Esperar cada={p.state === "reportado" ? 20 : 5} /><Clock size={42} className="pg-es" aria-hidden /><h2>{p.state === "reportado" ? "Estamos verificando tu pago" : "Tu pago está en proceso"}</h2><p>{p.state === "reportado" ? `Recibimos tu reporte. Apenas confirmemos los ${precio}, te enviamos un correo a ${p.email} para que entres.` : "Tu banco todavía no lo confirma. PSE puede tardar unos 20 minutos; en efectivo se confirma después de pagar en el punto."}</p><p>Puedes cerrar esta página.</p><div className="row">{wa && <a className="btn" href={wa}>Enviar el comprobante por WhatsApp</a>}{p.state === "pendiente" && <Link className="btn quiet" href={`/pagar/${p.id}?otra=1`}>Pagar de otra forma</Link>}</div></div>
          : <>{p.state === "rechazado" && <p className="msg err pg-av" role="alert">{p.method === "llave" ? "No encontramos el pago que reportaste. Revisa los datos y repórtalo de nuevo." : "El pago no fue aprobado. Intenta de nuevo o usa otra forma de pago."}</p>}{sp.volvio && p.state === "abierto" && <><Esperar /><p className="msg info pg-av">Si terminaste el pago, esta página se actualizará al confirmarse.</p></>}
            <Metodos id={p.id} codigo={p.code} precio={precio} monto={p.amount} llave={llave} titular={titular} conEpayco={!!ep} /></>}</section></main></div>;
}
