import Link from "next/link";
import { Form } from "@/components/client";
import { nuevaClave } from "@/lib/actions";
import { sha256 } from "@/lib/crypto";
import { one } from "@/lib/db";
export const metadata = { title: "Crear contraseña nueva", robots: { index: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await one("select 1 from password_resets where token_hash=$1 and expires_at>now()", [sha256(token)])))
    return <div className="box-f"><h2 style={{ fontSize: 26 }}>Este enlace ya no sirve</h2><p className="mute">Se usó antes o pasaron más de 30 minutos.</p><Link className="btn pri wide" href="/recuperar">Pedir otro enlace</Link></div>;
  return <div className="box-f"><h2 style={{ fontSize: 26 }}>Crea tu contraseña nueva</h2>
    <Form action={nuevaClave} submit="Guardar y entrar" btn="btn pri wide"><input type="hidden" name="token" value={token} />
      <label className="field"><span>Contraseña nueva</span><input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>Mínimo 10 caracteres.</small></label></Form></div>;
}
