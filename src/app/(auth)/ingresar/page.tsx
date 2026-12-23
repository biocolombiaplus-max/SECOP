import Link from "next/link";
import { redirect } from "next/navigation";
import { Form } from "@/components/client";
import { ingresar } from "@/lib/actions";
import { session } from "@/lib/auth";
import { one } from "@/lib/db";
export const metadata = { title: "Ingresar" };
export default async function P() {
  const s = await session();
  if (s && !s.demo) redirect("/inicio");
  if (!(await one("select 1 from users where not demo limit 1"))) redirect("/configurar");
  return <div className="box-f"><h2 style={{ fontSize: 26 }}>Ingresa a tu cuenta</h2><Form action={ingresar} submit="Ingresar" btn="btn pri wide">
    <label className="field"><span>Correo</span><input name="email" type="email" autoComplete="username" required /></label>
    <label className="field"><span>Contraseña</span><input name="password" type="password" autoComplete="current-password" required /></label></Form><p className="small mute"><Link href="/recuperar">Olvidé mi contraseña</Link></p></div>;
}
