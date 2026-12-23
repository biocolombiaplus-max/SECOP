import Link from "next/link";
import { Form } from "@/components/client";
import { pedirRecuperacion } from "@/lib/actions";
export const metadata = { title: "Recuperar contraseña", robots: { index: false } };
export default function P() {
  return <div className="box-f"><div><h2 style={{ fontSize: 26 }}>Recupera tu contraseña</h2><p className="mute" style={{ marginTop: 6 }}>Te enviamos un enlace para crear una nueva. Sirve una vez, durante 30 minutos.</p></div>
    <Form action={pedirRecuperacion} submit="Enviar enlace" btn="btn pri wide"><label className="field"><span>Correo de tu cuenta</span><input name="email" type="email" autoComplete="username" required /></label></Form>
    <p className="small mute"><Link href="/ingresar">Volver a ingresar</Link></p></div>;
}
