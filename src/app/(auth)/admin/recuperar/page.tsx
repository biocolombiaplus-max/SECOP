import Link from "next/link";
import { Form } from "@/components/client";
import { recuperarAdmin } from "@/lib/actions";
export const metadata = { title: "Recuperar el panel", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function P() {
  const lista = (process.env.SETUP_KEY ?? "").length >= 20;
  return <div className="box-f"><div><h2 style={{ fontSize: 26 }}>Recupera el panel</h2><p className="mute" style={{ marginTop: 6 }}>Solo para el dueño del sistema: necesitas la clave guardada en Vercel.</p></div>
    {lista ? <Form action={recuperarAdmin} submit="Guardar contraseña nueva" btn="btn pri wide">
      <label className="field"><span>Clave de instalación</span><input name="clave" type="password" autoComplete="off" required /><small>Es el valor de SETUP_KEY en Vercel.</small></label>
      <label className="field"><span>Contraseña nueva para el panel</span><input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>Mínimo 10 caracteres.</small></label></Form>
      : <p className="msg warn">Para usar esta página, agrega en Vercel la variable SETUP_KEY con un texto de 20 caracteres o más y vuelve a publicar.</p>}
    <p className="small mute"><Link href="/admin">Volver al panel</Link></p></div>;
}
