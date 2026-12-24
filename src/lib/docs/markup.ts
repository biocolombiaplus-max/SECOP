export interface Run { text: string; bold?: boolean; missing?: boolean }
export type Block =
  | { t: "h1"; runs: Run[] } | { t: "h2"; runs: Run[] } | { t: "p"; runs: Run[]; junto?: boolean } | { t: "li"; runs: Run[] }
  | { t: "table"; rows: Run[][][] }
  | { t: "sign"; lines: Run[][] }
  | { t: "break" };

/** **negrita** y [COMPLETAR: algo] dentro de una línea. */
export function runs(s: string): Run[] {
  const out: Run[] = [];
  let bold = false;
  for (const part of s.split(/(\*\*|\[COMPLETAR:[^\]]*\])/)) {
    if (part === "**") bold = !bold;
    else if (part) out.push({ text: part, ...(bold ? { bold } : {}), ...(part.startsWith("[COMPLETAR:") ? { missing: true } : {}) });
  }
  return out;
}

export function parse(src: string): Block[] {
  const out: Block[] = [];
  const lines = src.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    if (l === "---") out.push({ t: "break" });
    else if (l.startsWith("## ")) out.push({ t: "h2", runs: runs(l.slice(3)) });
    else if (l.startsWith("# ")) out.push({ t: "h1", runs: runs(l.slice(2)) });
    else if (l.startsWith("- ")) out.push({ t: "li", runs: runs(l.slice(2)) });
    else if (l.startsWith("|")) {
      const rows: Run[][][] = [];
      for (; i < lines.length && lines[i].trim().startsWith("|"); i++)
        rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => runs(c.trim())));
      i--;
      const w = Math.max(...rows.map((r) => r.length));
      rows.forEach((r) => { while (r.length < w) r.push([]); });
      out.push({ t: "table", rows });
    } else if (/^firma:/i.test(l)) {
      out.push({ t: "sign", lines: l.slice(6).split(";").map((x) => runs(x.trim())).filter((x) => x.length) });
    } else {
      // Renglones seguidos, sin línea en blanco entre ellos, van juntos (destinatario, dirección).
      const sig = (lines[i + 1] ?? "").trim();
      out.push({ t: "p", runs: runs(l), ...(sig && !/^(#|- |\||---|firma:)/i.test(sig) ? { junto: true } : {}) });
    }
  }
  return out;
}
export const pendientes = (s: string) => (s.match(/\[COMPLETAR:[^\]]*\]/g) || []).length;
export const plain = (r: Run[]) => r.map((x) => x.text).join("");

/** Firmas dibujadas: la clave es el número del espacio de firma dentro del documento. */
export interface FirmaDoc { img: string; by: string; at: string }
export type Firmas = Record<string, FirmaDoc>;
export const espacios = (s: string) => parse(s).flatMap((b) => (b.t === "sign" ? [b.lines] : []));
/** "" sin firmas, "parcial" si falta alguna, "firmado" si están todas. */
export const estadoFirma = (body: string, hechas: number) => (!hechas ? "" : hechas >= espacios(body).length ? "firmado" : "parcial");
