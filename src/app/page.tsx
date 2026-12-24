import { ArrowRight, Check, Minus, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BotonDemo } from "@/components/demo";
import { BuscadorVivo, PruebaFirma, Solicitud } from "@/components/landing";
import { Marca } from "@/components/ui";
import { getSetting } from "@/lib/db";
import { COMPARTIR } from "@/lib/compartir";
import { money } from "@/lib/format";
import { PLANES, incluye, type Ventas } from "@/lib/planes";
import "./landing.css";

export const dynamic = "force-dynamic";
const D = "Busca procesos del SECOP y de páginas oficiales, recibe alertas, genera y firma tus documentos y controla cada oferta. Planes mensuales desde $ 85.000.";
export const metadata: Metadata = { title: { absolute: "BIOadjudica: encuentra y prepara licitaciones del SECOP" }, description: D, robots: { index: true, follow: true }, openGraph: { ...COMPARTIR, url: "/" } };

/** Cada plan muestra lo que suma frente al anterior; el primero, también lo que no trae. */
const lista = (i: number) => { const antes = i ? new Set(incluye(PLANES[i - 1]).filter((x) => x.ok).map((x) => x.t)) : new Set<string>(); return incluye(PLANES[i]).filter((x) => !antes.has(x.t)); };
const FAQ: [string, string][] = [
  ["¿Hay permanencia?", "No. Pagas cada mes y, si no renuevas, el acceso se pausa. No hay cláusulas ni cobros por retirarte."],
  ["¿Cómo renuevo cada mes?", "Te enviamos un correo con el enlace de pago antes del vencimiento. No guardamos tu tarjeta ni hacemos cobros automáticos."],
  ["¿De dónde salen los procesos?", "De los datos abiertos del SECOP II, el SECOP I y los planes anuales de adquisiciones, que publica Colombia Compra Eficiente, y de una lista de páginas oficiales de entidades que sigue creciendo. Los datos abiertos pueden ir unos días atrás de la plataforma oficial, así que en procesos de plazo muy corto conviene revisar también el portal."],
  ["¿Encuentra procesos de hospitales públicos, Ecopetrol o EPM?", "Sí, los que cada entidad publica: los de las Empresas Sociales del Estado y EPM en el SECOP II, y las compras que Ecopetrol y los hospitales planean, con su correo de contacto. Las invitaciones cerradas que Ecopetrol envía por su propio sistema solo las ven los proveedores inscritos."],
  ["¿BIOadjudica presenta la oferta por mí?", "Prepara todo, pero la presentación se hace en el SECOP II con el usuario de tu empresa. Descargas el expediente ordenado y lo cargas allá."],
  ["¿Sirve la firma con el dedo para presentar una oferta?", "En Colombia, la Ley 527 de 1999 y el Decreto 2364 de 2012 reconocen la firma electrónica cuando es confiable y apropiada para el documento. Cada pliego define cómo se firma: si exige firma digital certificada o firma a mano, sigue lo que pida."],
  ["¿Qué plan trae la firma con el dedo?", "Profesional y Agencia. En Esencial generas los mismos documentos, los descargas en Word o PDF y los firmas a mano."],
  ["¿Me garantizan ganar?", "No, y desconfía de quien lo prometa. La entidad decide según el pliego. BIOadjudica te ayuda a llegar a más procesos, a tiempo y con los documentos completos."],
  ["¿Sirve si nunca he licitado?", "Sí. Al elegir un proceso, recibes la lista de documentos que suelen pedir en esa modalidad y las plantillas para prepararlos."],
  ["¿Mis documentos los ven otras empresas?", "No. Cada empresa tiene su propio espacio y solo entran las personas asignadas a ella."],
];

export default async function Landing() {
  // La página de ventas debe abrir aunque la base de datos no responda.
  const [v, ep] = await Promise.all([getSetting<Ventas>("ventas"), getSetting("epayco")]).catch(() => []);
  const wa = v?.whatsapp ?? "";
  return <div className="lp">
    <header className="lp-hero"><nav className="lp-nav" aria-label="Principal"><Link href="/" className="brand"><Marca /></Link><div className="lp-links"><a href="#demo">Demo</a><a href="#como">Cómo funciona</a><a href="#planes">Planes</a><a href="#preguntas">Preguntas</a></div><Link className="lp-in" href="/ingresar">Ingresar</Link></nav>
      <div className="lp-w lp-h"><div><h1>Tu próximo contrato con el Estado ya está publicado</h1><p>BIOadjudica lo encuentra en el SECOP y en páginas oficiales, te avisa al correo y te ayuda a preparar la oferta completa antes del cierre.</p><div className="lp-ctas"><BotonDemo>Probar el demo gratis<ArrowRight size={21} aria-hidden /></BotonDemo><a className="lp-b alt" href="#planes">Ver planes</a></div><p className="lp-sin">Desde {money(PLANES[0].precio)} al mes, sin permanencia. El demo no pide registro.</p></div><BuscadorVivo /></div></header>
    <main>
      <section className="lp-demo" id="demo"><div className="lp-w"><div className="lp-dt"><h2>No te lo imagines: entra y úsala</h2><div><p>Es la plataforma completa, no un video. Te prestamos una empresa de ejemplo con procesos reales de hoy para que busques, te postules y descargues tu primera carta.</p><BotonDemo>Entrar al demo<ArrowRight size={21} aria-hidden /></BotonDemo><p className="lp-sin">Sin registro ni tarjeta. Dura 2 horas y es solo tuyo. <Link href="/manual">Ver el manual de usuario</Link></p></div></div>
        <img src="/web/demo.webp" width={1366} height={860} alt="La plataforma abierta con una empresa de ejemplo y procesos reales" loading="lazy" /></div></section>
      <section className="lp-w lp-como" id="como"><h2>Del aviso a la oferta presentada, en un solo lugar</h2>
        <div className="lp-paso"><div><h3>Te enteras de lo que sí te sirve</h3><p>Dinos qué vendes, dónde trabajas y qué valores manejas. Cada proceso llega con un puntaje de afinidad y la razón de ese puntaje.</p><ul><li>Correo cuando aparece un proceso o cambia una fecha</li><li>Recordatorios 7, 3 y 1 día antes del cierre</li><li>SECOP II, SECOP I y páginas oficiales en una sola búsqueda</li><li>Próximas compras, antes de que abran el proceso</li></ul></div><img src="/web/inicio.webp" width={1366} height={860} alt="Pantalla de inicio con cierres próximos y oportunidades nuevas" loading="lazy" /></div>
        <div className="lp-paso inv"><div><h3>Sabes si vale la pena competir</h3><p>Antes de invertir horas en una oferta, mira a qué precio se adjudican procesos parecidos y quiénes los ganan.</p><ul><li>Valor típico adjudicado frente al presupuesto</li><li>Número de ofertas que suele recibir la entidad</li><li>Tus indicadores comparados con los del pliego</li></ul></div><img src="/web/proceso.webp" width={1366} height={860} alt="Detalle de un proceso con el historial de precios y ganadores" loading="lazy" /></div>
        <div className="lp-paso"><div><h3>Armas la oferta sin empezar de cero</h3><p>Tu logo, tus datos y los del proceso se escriben solos en cada documento. Lo que tengas vigente se enlaza a la lista de requisitos.</p><ul><li>Carta, certificaciones, consorcio, propuesta y más</li><li>Firma con el dedo antes de descargar o imprimir</li><li>Cotizador con IVA y valor en letras</li><li>Todo numerado en un ZIP para subir al SECOP II</li></ul></div><img src="/web/postulacion.webp" width={1366} height={860} alt="Lista de requisitos de una postulación" loading="lazy" /></div>
        <div className="lp-paso inv"><div><h3>Llegas antes que tu competencia</h3><p>Mira qué contratos parecidos a lo que vendes están por terminar y quién los tiene hoy. Si la entidad vuelve a comprar, ya estarás preparado.</p><ul><li>Fecha de terminación, valor y proveedor actual</li><li>Una alerta para la entidad que te interesa</li><li>Correo cuando un competidor firma un contrato nuevo</li></ul><p className="lp-en">En los planes Profesional y Agencia</p></div><img src="/web/vencen.webp" width={1366} height={860} alt="Lista de contratos del Estado que están por terminar" loading="lazy" /></div>
        <p className="lp-nota">Las pantallas muestran datos de ejemplo.</p></section>
      <section className="lp-firma" id="firma"><div className="lp-w"><div><h2>Firma con el dedo, sin imprimir ni escanear</h2><p>Genera la carta, fírmala en la pantalla de tu celular y descárgala lista en PDF o Word. La firma queda en su lugar, sobre el nombre del representante.</p><p>Si alguien cambia el texto después, la firma se quita sola: lo que firmaste es lo que se entrega.</p><p className="lp-en">En los planes Profesional y Agencia</p></div><PruebaFirma /></div></section>
      <section className="lp-movil"><div className="lp-w"><img src="/web/movil.webp" width={390} height={780} alt="BIOadjudica en un celular" loading="lazy" /><div><h2>Llévala como app en el celular</h2><p>Ábrela en el navegador, elige «Agregar a pantalla de inicio» y queda instalada con su ícono, en Android o iPhone. Revisa un cierre en una reunión o marca un requisito desde la calle: tu equipo lo ve al instante en el computador.</p></div></div></section>
      <section className="lp-w lp-planes" id="planes"><h2>Un precio mensual que se paga fácil</h2><p>Sin contrato anual ni cobro por instalación. Precio final en pesos colombianos. Paga con {ep ? "tarjeta, PSE, efectivo, " : ""}Nequi o desde tu banco con llave Bre-B.</p>
        <div className="lp-pl">{PLANES.map((p, i) => <article key={p.key} className={p.destacado ? "des" : ""}><h3>{p.nombre}{p.destacado && <span>Recomendado</span>}</h3><p className="para">{p.para}</p><p className="pre"><b>{money(p.precio)}</b> al mes</p><a className="lp-b" data-plan={p.key} href="#cuenta">Elegir {p.nombre}<ArrowRight size={20} aria-hidden /></a>{i > 0 && <p className="suma">Todo lo de {PLANES[i - 1].nombre}, y además:</p>}<ul>{lista(i).map(({ ok, t }) => <li key={t} className={ok ? "" : "no"}>{ok ? <Check size={18} aria-hidden /> : <Minus size={18} aria-hidden />}<span>{!ok && <span className="sr">No incluye: </span>}{t}</span></li>)}</ul></article>)}</div></section>
      <section className="lp-w lp-faq" id="preguntas"><h2>Preguntas frecuentes</h2><div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
      <section className="lp-cta" id="cuenta"><div className="lp-w"><div><h2>Empieza este mes</h2><p>Deja tus datos, elige cómo pagar y crea tu cuenta.</p>{wa && <a className="lp-b alt" href={`https://wa.me/${wa}?text=${encodeURIComponent("Hola, quiero información de BIOadjudica")}`}>Prefiero WhatsApp</a>}</div><Solicitud planes={PLANES.map((p) => ({ key: p.key, nombre: p.nombre, precio: money(p.precio) }))} /></div></section>
    </main>
    <footer className="lp-w lp-foot"><span className="brand"><Marca /></span><p>BIOadjudica es un servicio privado e independiente. No tiene vínculo con Colombia Compra Eficiente ni con el SECOP.</p><nav aria-label="Legal"><Link href="/manual">Manual de usuario</Link><Link href="/privacidad">Política de datos</Link>{v?.email && <a href={`mailto:${v.email}`}>{v.email}</a>}<Link href="/ingresar">Ingresar</Link></nav><Link href="/admin" prefetch={false} className="lp-adm"><span><ShieldCheck size={22} aria-hidden /></span><b>Panel administrativo<small>Solo personal autorizado</small></b><ArrowRight size={19} aria-hidden /></Link></footer>
  </div>;
}
