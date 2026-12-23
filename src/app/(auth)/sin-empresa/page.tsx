import { redirect } from "next/navigation";
import { Submit } from "@/components/client";
import { salir } from "@/lib/actions";
import { maybeCtx, session } from "@/lib/auth";
export default async function P() {
  if (!(await session())) redirect("/ingresar");
  if (await maybeCtx()) redirect("/inicio");
  return <form action={salir}><h2>Aún no tienes empresas asignadas</h2><p>Pídele a un administrador que te asigne una empresa en Ajustes.</p><Submit className="btn">Salir</Submit></form>;
}
