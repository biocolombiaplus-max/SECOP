import { date, today } from "./format";
import { evaluar, type Historial, type Lectura, type MiDoc, type Resultado } from "./ia";
import type { Proceso } from "./secop";

/** Análisis de muestra para el demo: entidad y proceso inventados. La probabilidad sí se calcula con las reglas reales. */
export function ejemplo(base: Proceso, docs: MiDoc[], mios: Record<string, number | null>): { process: Proceso; result: Resultado; chat: { q: string; a: string }[] } {
  const d = (n: number) => today(new Date(Date.now() + n * 864e5)), f = (n: number, h: string) => `${date(d(n))}, ${h}`, cierre = `${d(12)}T10:00:00-05:00`;
  const process: Proceso = { ...base, id: "EJEMPLO-IA", ref: "SA-EJEMPLO-014", nombre: "Suministro de reactivos de ejemplo", descripcion: "Suministro de reactivos e insumos para laboratorio clínico con equipos en apoyo tecnológico", entidad: "Hospital de Ejemplo E.S.E.", nit: "", depto: "Cundinamarca", ciudad: "Municipio de Ejemplo", modalidad: "Selección Abreviada de Menor Cuantía", precio: 480e6, cierre, url: "", portafolio: "", abierto: true, adjudicado: false, proveedor: "", valorAdjudicado: null, respuestas: 0, fuente: undefined };
  const l: Lectura = {
    resumen: "El hospital compra reactivos e insumos de laboratorio clínico por 480 millones de pesos, para ocho meses. El contratista debe instalar equipos en apoyo tecnológico para química, hematología e inmunología. La oferta técnica pesa más que el precio: 60 de los 100 puntos dependen del tiempo de entrega, el soporte y la calidad.",
    plazo: "8 meses desde el acta de inicio", lugar: "Almacén del hospital, con entregas cada 15 días", pago: "Mensual, a 60 días de radicada la factura con el recibo a satisfacción",
    metodo_precio: "El precio da hasta 40 puntos por media geométrica: gana más quien quede cerca del promedio, no quien ofrezca lo más barato. Un descuento muy grande te aleja de los puntos.",
    fechas: [{ que: "Observaciones al pliego", cuando: f(3, "5:00 p. m."), pagina: 6 }, { que: "Respuesta y adendas", cuando: f(7, "6:00 p. m."), pagina: 6 }, { que: "Cierre", cuando: f(12, "10:00 a. m."), pagina: 6 }, { que: "Informe de evaluación", cuando: f(17, "5:00 p. m."), pagina: 7 }],
    requisitos: [
      { tipo: "juridico", titulo: "Certificado de existencia y representación", detalle: "Expedido máximo 30 días antes del cierre.", categoria: "camara", estado: "revisar", por_que: "", arreglo: "", solucionable: true, pagina: 14 },
      { tipo: "juridico", titulo: "Registro Único de Proponentes vigente", detalle: "Con la información financiera del último año en firme.", categoria: "rup", estado: "revisar", por_que: "", arreglo: "", solucionable: true, pagina: 15 },
      { tipo: "juridico", titulo: "Garantía de seriedad de la oferta", detalle: "Por el 10 % del presupuesto, vigente 90 días.", categoria: "polizas", estado: "falta", por_que: "Se compra para cada proceso.", arreglo: "Pídela a tu aseguradora esta semana: suele tardar de uno a tres días.", solucionable: true, pagina: 17 },
      { tipo: "juridico", titulo: "Pago de seguridad social y parafiscales", detalle: "Certificación de los últimos seis meses.", categoria: "seguridad_social", estado: "revisar", por_que: "", arreglo: "Genera la certificación con la plantilla y fírmala.", solucionable: true, pagina: 16 },
      { tipo: "experiencia", titulo: "Tres contratos de reactivos o insumos de laboratorio", detalle: "Ejecutados en los últimos cinco años.", categoria: "experiencia", estado: "cumple", por_que: "Tienes tres contratos relacionados, terminados en 2024 y 2025.", arreglo: "", solucionable: true, pagina: 21 },
      { tipo: "tecnico", titulo: "Registro INVIMA de cada reactivo", detalle: "Vigente durante todo el contrato.", categoria: "habilitacion", estado: "revisar", por_que: "Tienes registros guardados, pero hay que cotejarlos con la lista del anexo.", arreglo: "Compara los 64 reactivos del anexo 2 con tus registros.", solucionable: true, pagina: 28 },
      { tipo: "tecnico", titulo: "Equipos con máximo cinco años de uso", detalle: "Tres analizadores con sus manuales y hojas de vida.", categoria: "calidad", estado: "falta", por_que: "No vimos las hojas de vida de los equipos.", arreglo: "Solicita al fabricante las hojas de vida y una carta de respaldo.", solucionable: true, pagina: 30 },
    ],
    puntaje: [
      { criterio: "Precio", maximo: 40, hoy: 28, posible: 34, como: "Ubica tu oferta cerca del valor típico de adjudicación.", pagina: 36 }, { criterio: "Tiempo de entrega", maximo: 25, hoy: 15, posible: 25, como: "Ofrece entrega en 24 horas: da el máximo. Hoy ofreces 72.", pagina: 37 },
      { criterio: "Soporte técnico", maximo: 15, hoy: 8, posible: 15, como: "Compromete un ingeniero disponible los siete días.", pagina: 38 }, { criterio: "Apoyo a la industria nacional", maximo: 20, hoy: 10, posible: 20, como: "Adjunta la declaración de origen nacional de los insumos.", pagina: 39 },
    ],
    indicadores: { liquidez: 1.5, endeudamiento: 65, cobertura: 3, roe: 5, roa: 3, capital: 200e6, experiencia: 600 }, mis_indicadores: {},
    riesgos: [{ titulo: "Multa por entregas tarde", detalle: "1 % del contrato por cada día de retraso, hasta el 10 %.", grave: true, pagina: 44 }, { titulo: "Pago a 60 días", detalle: "Debes financiar unos dos meses de suministro, cerca de 120 millones de pesos.", grave: false, pagina: 42 }],
    rechazo: ["No llegar a la garantía de seriedad con la oferta", "Superar el presupuesto oficial en cualquier ítem", "Cambiar las cantidades del formato económico"],
    plan: [
      { accion: "Busca un socio que sume experiencia.", efecto: "Te falta poco para los 600 SMMLV. El pliego permite consorcio y suma la experiencia de ambos." }, { accion: "Ofrece entrega en 24 horas.", efecto: "Sumas 10 puntos, el cambio que más pesa después de los requisitos." },
      { accion: "Adjunta la declaración de origen nacional.", efecto: "Sumas 10 puntos con un solo documento." }, { accion: "Pon el precio cerca del 94 % del presupuesto.", efecto: "Es la zona donde se han adjudicado procesos parecidos." }, { accion: "Pide hoy la garantía de seriedad.", efecto: "Sin ella rechazan la oferta." },
    ],
    observaciones: [{ numeral: "Numeral 4.3, antigüedad de los equipos", observacion: "Exigir equipos con máximo cinco años de uso limita la participación y no aparece el sustento técnico.", solicitud: "Permitir equipos de hasta ocho años con mantenimiento certificado por el fabricante." }],
  };
  const h: Historial = { ambito: "la entidad de ejemplo", casos: 24, total: 24, mediana: 94, bajo: 90, alto: 97, ofertas: 3, proveedores: [{ nombre: "Proveedor de Ejemplo S.A.S.", veces: 7 }] };
  return { process, result: evaluar(l, docs, mios, h, cierre), chat: [{ q: "¿Se permite presentarse en consorcio?", a: "Sí. Puedes presentarte en consorcio o unión temporal. La experiencia se suma entre los integrantes, y cada uno debe aportar al menos el 30 % (página 12)." }] };
}
