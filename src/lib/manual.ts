import paginas from "./manual-paginas.json";

/** El PDF se crea con los programas de la carpeta manual/, que también escriben manual-paginas.json. */
export const MANUAL = "/manual-bioadjudica.pdf";
const RUTAS = Object.entries(paginas).sort((a, b) => b[0].length - a[0].length);
/** Abre el manual en la página que explica la pantalla actual. */
export function manualEn(ruta: string) {
  if (/^\/postulaciones\/.+/.test(ruta)) return `${MANUAL}#page=${paginas["/postulaciones/id"]}`;
  if (/^\/generador\/.+/.test(ruta)) return `${MANUAL}#page=${paginas["/generador/id"]}`;
  const p = RUTAS.find(([r]) => ruta.startsWith(r));
  return p ? `${MANUAL}#page=${p[1]}` : MANUAL;
}
export const textoManual = (url: string) => `Hola 👋 Te comparto el manual de BIOadjudica. Explica paso a paso, con pantallas, cómo encontrar contratos con el Estado y preparar la oferta:\n${url}/manual\n\nPuedes practicar en el demo, gratis y sin registrarte:\n${url}/demo`;
