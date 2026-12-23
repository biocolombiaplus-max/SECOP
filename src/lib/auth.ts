import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { newToken, sha256 } from "./crypto";
import { one, q } from "./db";
import type { CompanyRow } from "./docs/vars";
import { vencido } from "./planes";

export interface User { id: string; name: string; email: string; role: "admin" | "miembro" }
export interface Ctx { user: User; company: CompanyRow; companies: { id: string; name: string }[] }
const COOKIE = "adjudica";
const DIAS = 30;

export async function startSession(userId: string) {
  const t = newToken();
  await q("insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '30 days')", [sha256(t), userId]);
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: DIAS * 86400 });
}
export async function endSession() {
  const c = await cookies(), t = c.get(COOKIE)?.value;
  if (t) await q("delete from sessions where token_hash=$1", [sha256(t)]);
  c.delete(COOKIE);
}
export const session = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  return (await one<User & { company_id: string | null; token_hash: string }>(
    `select u.id,u.name,u.email,u.role,s.company_id,s.token_hash from sessions s join users u on u.id=s.user_id
     where s.token_hash=$1 and s.expires_at>now() and u.active`, [sha256(t)])) ?? null;
});
export async function companiesOf(u: User) {
  return u.role === "admin"
    ? q<{ id: string; name: string }>("select id,name from companies order by created_at")
    : q<{ id: string; name: string }>("select c.id,c.name from companies c join company_members m on m.company_id=c.id where m.user_id=$1 order by c.created_at", [u.id]);
}
/** Usuario y empresa activos, o null. Toda consulta debe filtrar por ctx.company.id. */
export const maybeCtx = cache(async (): Promise<Ctx | null> => {
  const s = await session();
  if (!s) return null;
  const companies = await companiesOf(s);
  const id = companies.find((c) => c.id === s.company_id)?.id ?? companies[0]?.id;
  if (!id) return null;
  const company = (await one<CompanyRow>("select * from companies where id=$1", [id]))!;
  return { user: { id: s.id, name: s.name, email: s.email, role: s.role }, company, companies };
});
export async function ctx(): Promise<Ctx> {
  const c = await maybeCtx();
  if (!c) redirect((await session()) ? "/sin-empresa" : "/ingresar");
  if (c.user.role !== "admin" && vencido(c.company)) redirect("/plan-vencido");
  return c;
}
export async function adminCtx(): Promise<Ctx> {
  const c = await ctx();
  if (c.user.role !== "admin") redirect("/inicio");
  return c;
}
