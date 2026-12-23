import { createServer } from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";

const iso = (d: number, h = 10) => new Date(Date.now() - 5 * 36e5 + d * 864e5).toISOString().slice(0, 11) + `${String(h).padStart(2, "0")}:00:00.000`;
export function fila(i: number, x: Record<string, unknown> = {}) {
  return { entidad: "ESE HOSPITAL DE PRUEBA", nit_entidad: "800000001", departamento_entidad: "Antioquia", ciudad_entidad: "Medellín", id_del_proceso: `CO1.REQ.${i}`, referencia_del_proceso: `MC-${i}-2026`, id_del_portafolio: `CO1.BDOS.${i}`, nombre_del_procedimiento: "Laboratorio", descripci_n_del_procedimiento: "Prestación de servicios de laboratorio clínico", fase: "Presentación de oferta", estado_del_procedimiento: "Publicado", estado_de_apertura_del_proceso: "Abierto", modalidad_de_contratacion: "Mínima cuantía", tipo_de_contrato: "Prestación de servicios", precio_base: "45000000", duracion: "6", unidad_de_duracion: "Mes(es)", fecha_de_publicacion_del: iso(-2), fecha_de_ultima_publicaci: iso(-1), fecha_de_recepcion_de: iso(5), codigo_principal_de_categoria: "V1.85121800", adjudicado: "No", urlproceso: { url: "https://community.secop.gov.co/x" }, ...x };
}
export { iso };
/** SECOP simulado: devuelve las filas de cada conjunto y guarda las consultas recibidas. */
export async function sodaMock(datos: Record<string, (p: URLSearchParams) => unknown[]>) {
  const pedidos: string[] = [], estado = { falla: false };
  const s = createServer((q, r) => {
    const u = new URL(q.url!, "http://x"), ds = u.pathname.split("/").pop()!.replace(".json", "");
    pedidos.push(u.searchParams.get("$where") ?? "");
    r.writeHead(estado.falla ? 400 : 200, { "content-type": "application/json" }); r.end(JSON.stringify(estado.falla ? { error: true } : (datos[ds]?.(u.searchParams) ?? [])));
  });
  await new Promise<void>((k) => s.listen(0, k));
  return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, pedidos, estado, cerrar: () => s.close() };
}
/** Servidor SMTP mínimo para comprobar que los correos salen. */
export async function smtpMock() {
  const correos: string[] = [];
  const s = net.createServer((c) => {
    let data = false, buf = "", msg = "";
    c.write("220 x\r\n"); c.on("error", () => {});
    c.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\r\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
      if (data) { if (l === ".") { data = false; correos.push(msg); msg = ""; c.write("250 ok\r\n"); } else msg += l + "\n"; }
      else if (/^DATA/i.test(l)) { data = true; c.write("354 go\r\n"); } else if (/^QUIT/i.test(l)) c.end("221 bye\r\n"); else c.write("250 ok\r\n"); } });
  });
  await new Promise<void>((k) => s.listen(0, k));
  return { port: (s.address() as AddressInfo).port, correos, cerrar: () => s.close() };
}
