import Link from "next/link";
import { getSetting } from "@/lib/db";
import type { Ventas } from "@/lib/planes";
export const metadata = { title: "Política de datos" };
export const dynamic = "force-dynamic";
export default async function P() {
  const v = await getSetting<Ventas>("ventas").catch(() => undefined);
  return <main className="main" style={{ maxWidth: 760, margin: "0 auto" }}><Link href="/">Volver a BIOadjudica</Link><h1 style={{ margin: "18px 0" }}>Política de tratamiento de datos</h1><div className="stack">
    <p>El responsable del tratamiento es {v?.empresa || "el operador de BIOadjudica"}{v?.nit && `, NIT ${v.nit}`}. {v?.email && <>Contacto: <a href={`mailto:${v.email}`}>{v.email}</a>.</>}</p>
    <section><h2>Qué datos usamos</h2><p>Del formulario: nombre, empresa, correo, celular y lo que escribas en el mensaje. De los clientes: los datos de su empresa y los documentos que decidan cargar.</p></section>
    <section><h2>Para qué</h2><p>Para responder tu solicitud, activar y cobrar el servicio, enviarte los avisos que configures y generar tus documentos. No vendemos tus datos.</p></section>
    <section><h2>Con quién se comparten</h2><p>Con ePayco, si pagas por ese medio, y con los proveedores que alojan la plataforma, la base de datos y el correo, que pueden estar fuera de Colombia, y con las autoridades cuando la ley lo exija.</p><p>Si conectas tu llave de Google Gemini para leer pliegos con IA, Google recibe los archivos que elijas y un perfil de tu empresa sin nombre, NIT ni contactos. Con la llave gratis, Google puede usar ese contenido para mejorar sus productos. Guardamos la llave cifrada y la puedes borrar cuando quieras.</p></section>
    <section><h2>Tus derechos</h2><p>Según la Ley 1581 de 2012 puedes conocer, actualizar, corregir y pedir que se borren tus datos, revocar tu autorización y presentar quejas ante la Superintendencia de Industria y Comercio. {v?.email ? `Escríbenos a ${v.email}.` : "Escríbenos por el mismo canal en que te contactamos."}</p></section></div></main>;
}
