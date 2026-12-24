import { toDocx, type Membrete } from "./docs/docx";
import { toPdf } from "./docs/pdf";
import type { Firmas } from "./docs/markup";
import type { CompanyRow } from "./docs/vars";
import { readFile } from "./files";

export async function membrete(c: CompanyRow): Promise<Membrete> {
  const d = c.data;
  return {
    empresa: c.name, nit: c.nit || "sin definir", contacto: [[d.direccion, d.ciudad].filter(Boolean).join(", "), d.telefono, d.email, d.web].filter(Boolean).join(" · "),
    logo: c.logo_file ? await readFile(c.logo_file) : undefined,
  };
}
export async function exportar(c: CompanyRow, g: { title: string; body: string; signatures?: Firmas }, fmt: "pdf" | "docx", m?: Membrete): Promise<Uint8Array> {
  m ??= await membrete(c);
  return fmt === "pdf" ? toPdf(g.body, m, g.title, g.signatures) : new Uint8Array(await toDocx(g.body, m, g.title, g.signatures));
}
