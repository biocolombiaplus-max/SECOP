import { LogOut } from "lucide-react";
import Link from "next/link";
import { AutoSelect, Sidebar, Submit } from "@/components/client";
import { Marca } from "@/components/ui";
import { cambiarEmpresa, salir } from "@/lib/actions";
import { ctx } from "@/lib/auth";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function L({ children }: { children: React.ReactNode }) {
  const { user, company, companies } = await ctx();
  const n = (await one<{ c: number }>("select count(*)::int c from hits where company_id=$1 and state='nueva'", [company.id]))!.c;
  return <div className="shell">
    <Sidebar nuevas={n} admin={user.role === "admin"} brand={<Link href="/inicio" className="brand"><Marca /></Link>} foot={
      <div className="who"><div className="co">{company.logo_file ? <img className="co-logo" src={`/api/files/${company.logo_file}`} alt="" /> : <span className="co-ini">{company.name[0]?.toUpperCase()}</span>}
        <div style={{ minWidth: 0 }}><b title={company.name}>{company.name}</b><span className="small mute">{user.name}</span></div></div>
        {companies.length > 1 && <form action={cambiarEmpresa}><AutoSelect name="id" key={company.id} defaultValue={company.id} className="in" aria-label="Cambiar de empresa">{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</AutoSelect></form>}
        <form action={salir}><Submit className="btn sm quiet"><LogOut size={16} />Cerrar sesión</Submit></form></div>} />
    <main className="main">{children}</main></div>;
}
