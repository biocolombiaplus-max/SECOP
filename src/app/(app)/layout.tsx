import { LogOut } from "lucide-react";
import Link from "next/link";
import { AutoSelect, Sidebar, Submit } from "@/components/client";
import { Recorrido } from "@/components/demo";
import { Marca } from "@/components/ui";
import { cambiarEmpresa, salir } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { one } from "@/lib/db";
import { daysUntil } from "@/lib/format";
import { planDe } from "@/lib/planes";

export const dynamic = "force-dynamic";
export default async function L({ children }: { children: React.ReactNode }) {
  const { user, company, companies } = await ctx();
  const n = (await one<{ c: number }>("select count(*)::int c from hits where company_id=$1 and state='nueva'", [company.id]))!.c;
  const quedan = user.role !== "admin" && planDe(company) ? daysUntil(company.paid_until) : null;
  return <div className="shell">
    <Sidebar empresa={company.name} nuevas={n} admin={user.role === "admin"} brand={<Link href="/inicio" className="brand"><Marca /></Link>} foot={
      <div className="who"><div className="co">{company.logo_file ? <img className="co-logo" src={`/api/files/${company.logo_file}`} alt="" /> : <span className="co-ini">{company.name[0]?.toUpperCase()}</span>}
        <div style={{ minWidth: 0 }}><b title={company.name}>{company.name}</b><span className="small mute">{user.name}</span></div></div>
        {companies.length > 1 && <form action={cambiarEmpresa}><AutoSelect name="id" key={company.id} defaultValue={company.id} className="in" aria-label="Cambiar de empresa">{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</AutoSelect></form>}
        <form action={salir}><Submit className="btn sm quiet"><LogOut size={16} />{company.demo ? "Salir del demo" : "Cerrar sesión"}</Submit></form></div>} />
    <main className="main">{company.demo && <><div className="demo-b"><span><b>Estás en el demo.</b> <span className="solo-pc">Los procesos son reales; la empresa, sus documentos y sus ofertas son de ejemplo.</span></span><Link className="btn sm" href="/activar">Quiero mi cuenta</Link></div><Recorrido /></>}{quedan != null && quedan <= 5 && <p className="msg warn between" style={{ marginBottom: 18 }}><span>{quedan < 0 ? "Tu plan venció. Renueva para no perder el acceso." : quedan === 0 ? "Tu plan vence hoy." : `Tu plan vence en ${quedan} ${quedan === 1 ? "día" : "días"}.`}</span><Link href="/ajustes#plan">Renovar</Link></p>}{children}</main></div>;
}
