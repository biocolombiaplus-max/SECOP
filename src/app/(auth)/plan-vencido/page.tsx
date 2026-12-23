import { redirect } from "next/navigation";
import { Submit } from "@/components/client";
import { renovarPlan, salir } from "@/lib/actions";
import { maybeCtx } from "@/lib/auth";
import { getSetting } from "@/lib/db";
import { date, money } from "@/lib/format";
import { planDe, vencido, type Ventas } from "@/lib/planes";
export const metadata = { title: "Renovar plan" };
export default async function P() {
  const c = await maybeCtx();
  if (!c) redirect("/ingresar");
  if (c.user.role === "admin" || !vencido(c.company)) redirect("/inicio");
  const p = planDe(c.company)!, v = await getSetting<Ventas>("ventas");
  return <div className="box-f"><h2 style={{ fontSize: 26 }}>Renueva tu plan para continuar</h2><p>El plan {p.nombre} de {c.company.name} estuvo pago hasta el {date(c.company.paid_until)}. Tus documentos y postulaciones siguen guardados.</p>
    <form action={renovarPlan}><input type="hidden" name="plan" value={p.key} /><Submit>Pagar {money(p.precio)}</Submit></form>{v?.whatsapp && <a className="btn" href={`https://wa.me/${v.whatsapp}`}>Escribir por WhatsApp</a>}
    <form action={salir}><Submit className="btn quiet">Cerrar sesión</Submit></form></div>;
}
