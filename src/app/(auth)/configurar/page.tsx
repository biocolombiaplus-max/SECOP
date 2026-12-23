import { redirect } from "next/navigation";
import { Form } from "@/components/client";
import { configurar } from "@/lib/actions";
import { one } from "@/lib/db";
export const metadata = { title: "Configurar" };
export const dynamic = "force-dynamic";
export default async function P() {
  if (await one("select 1 from users where not demo limit 1")) redirect("/ingresar");
  return <div className="box-f"><div><h2 style={{ fontSize: 26 }}>Crea tu cuenta de administrador</h2><p className="mute" style={{ marginTop: 6 }}>Solo se hace una vez. Después podrás agregar más empresas y personas.</p></div>
    <Form action={configurar} submit="Crear cuenta" btn="btn pri wide">
      <label className="field"><span>Tu nombre</span><input name="nombre" autoComplete="name" required /></label>
      <label className="field"><span>Razón social de la empresa</span><input name="empresa" autoComplete="organization" required /></label>
      <label className="field"><span>NIT</span><input name="nit" placeholder="900.123.456-7" /></label>
      <label className="field"><span>Correo</span><input name="email" type="email" autoComplete="username" required /></label>
      <label className="field"><span>Contraseña</span><input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>Mínimo 10 caracteres.</small></label>
      {process.env.SETUP_KEY && <label className="field"><span>Clave de instalación</span><input name="clave" type="password" required /><small>Es el valor de SETUP_KEY en tu servidor.</small></label>}
    </Form></div>;
}
