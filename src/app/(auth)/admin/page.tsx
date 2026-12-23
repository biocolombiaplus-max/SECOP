import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Form } from "@/components/client";
import { ingresar } from "@/lib/actions";
import { session } from "@/lib/auth";
import { one } from "@/lib/db";
export const metadata = { title: "Panel administrativo", robots: { index: false } };
export default async function P() {
  const s = await session();
  if (s && !s.demo) redirect(s.role === "admin" ? "/clientes" : "/inicio");
  if (!(await one("select 1 from users where not demo limit 1"))) redirect("/configurar");
  return <div className="box-f"><span className="adm-ico"><ShieldCheck size={28} aria-hidden /></span>
    <div><h2 style={{ fontSize: 26 }}>Panel administrativo</h2><p className="mute" style={{ marginTop: 6 }}>Clientes, pagos, planes y configuración de BIOadjudica.</p></div>
    <Form action={ingresar} submit="Entrar al panel" btn="btn pri wide"><input type="hidden" name="panel" value="1" />
      <label className="field"><span>Correo</span><input name="email" type="email" autoComplete="username" required /></label>
      <label className="field"><span>Contraseña</span><input name="password" type="password" autoComplete="current-password" required /></label></Form>
    <p className="small mute"><Link href="/recuperar">Olvidé mi contraseña</Link> · <Link href="/admin/recuperar">No recuerdo mi correo</Link></p><p className="small mute">¿Eres cliente? <Link href="/ingresar">Ingresa a tu cuenta</Link></p></div>;
}
