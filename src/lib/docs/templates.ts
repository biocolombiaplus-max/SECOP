export interface Plantilla { key: string; name: string; grupo: string; description: string; body: string; necesitaProceso?: boolean }

const DEST = `{{ciudad}}, {{fecha}}

Señores
**{{entidad}}**
{{entidad_ciudad}}
`;
const REF = `**Referencia:** Proceso {{proceso_numero}}. {{proceso_objeto}}`;
const YO = `{{rep_nombre}}, identificado(a) con {{rep_tipo_doc}} n.º {{rep_doc}} de {{rep_expedicion}}, en calidad de {{rep_cargo}} de **{{empresa}}**, con NIT {{nit}}`;
const FIRMA = `Atentamente,

firma: **{{rep_nombre}}**; {{rep_tipo_doc}} n.º {{rep_doc}}; {{rep_cargo}}; {{empresa}} · NIT {{nit}}`;
const carta = (cuerpo: string, asunto = "") => `${DEST}\n${REF}\n${asunto ? `\n**Asunto:** ${asunto}\n` : ""}\n${cuerpo}\n\n${FIRMA}`;

export const PLANTILLAS: Plantilla[] = [
  { key: "carta_presentacion", grupo: "Oferta", name: "Carta de presentación de la oferta", description: "Abre la oferta y acepta las condiciones del proceso.", necesitaProceso: true, body: `# Carta de presentación de la oferta

${carta(`${YO}, presento oferta para el proceso de la referencia y, en caso de resultar adjudicatario, me comprometo a suscribir y ejecutar el contrato en los términos del pliego de condiciones y de esta oferta.

En consecuencia, declaro que:

- Conozco y acepto el contenido de los documentos del proceso, sus anexos, adendas y respuestas a observaciones, y tuve la oportunidad de pedir aclaraciones.
- Tengo capacidad legal y facultades suficientes para presentar esta oferta y suscribir el contrato.
- La información entregada es veraz y puede ser verificada por la entidad en cualquier momento.
- Ni la empresa que represento ni yo estamos incursos en causales de inhabilidad, incompatibilidad, prohibición o conflicto de interés para contratar con el Estado.
- La empresa está al día con sus obligaciones laborales y con los aportes al Sistema de Seguridad Social Integral y parafiscales.
- El valor de la oferta incluye todos los costos, gastos, impuestos, tasas y contribuciones necesarios para cumplir el objeto del contrato.
- La oferta tiene la vigencia exigida en los documentos del proceso, contada desde la fecha de cierre.

**Valor de la oferta:** {{valor_oferta}} ({{valor_oferta_letras}}).

Autorizo recibir notificaciones y comunicaciones del proceso en los siguientes datos de contacto:

| Dirección | {{direccion}}, {{ciudad}} |
| Teléfono | {{telefono}} |
| Correo electrónico | {{email}} |`)}` },
  { key: "propuesta_economica", grupo: "Oferta", name: "Propuesta económica", description: "Toma los ítems, cantidades e IVA de tu cotizador.", necesitaProceso: true, body: `# Propuesta económica

${carta(`${YO}, presento la siguiente propuesta económica:

{{tabla_economica}}

**Valor total de la oferta:** {{valor_oferta}} ({{valor_oferta_letras}}).

Los precios están expresados en pesos colombianos e incluyen todos los costos directos e indirectos, impuestos, tasas, contribuciones, transporte y demás gastos necesarios para la ejecución del contrato.`)}` },
  { key: "propuesta_tecnica", grupo: "Oferta", name: "Propuesta técnica", description: "Estructura base para servicios: metodología, equipo y cronograma.", necesitaProceso: true, body: `# Propuesta técnica

${REF}

## 1. Entendimiento de la necesidad

{{entidad}} requiere: {{proceso_objeto}}.

[COMPLETAR: contexto de la necesidad y resultado que espera la entidad]

## 2. Quiénes somos

**{{empresa}}** es una {{tamano}} con domicilio en {{ciudad}}. {{objeto_social}}

## 3. Alcance y especificaciones técnicas

| **Requisito de la entidad** | **Cómo lo cumplimos** |
| [COMPLETAR: especificación 1] | [COMPLETAR: respuesta 1] |
| [COMPLETAR: especificación 2] | [COMPLETAR: respuesta 2] |

## 4. Metodología

- **Inicio:** reunión con la supervisión, validación del plan de trabajo y suscripción del acta de inicio.
- **Ejecución:** desarrollo de las actividades contratadas según el cronograma aprobado.
- **Seguimiento:** informes periódicos con avance, evidencias y acciones de mejora.
- **Cierre:** entrega final, informe consolidado y apoyo a la liquidación del contrato.

## 5. Equipo de trabajo

| **Rol** | **Nombre** | **Formación** | **Experiencia** |
| [COMPLETAR: rol] | [COMPLETAR: nombre] | [COMPLETAR: título] | [COMPLETAR: años] |

## 6. Cronograma

| **Actividad** | **Inicio** | **Fin** | **Entregable** |
| [COMPLETAR: actividad] | [COMPLETAR: inicio] | [COMPLETAR: fin] | [COMPLETAR: entregable] |

## 7. Experiencia relacionada

{{tabla_experiencia}}

${FIRMA}` },
  { key: "observaciones", grupo: "Oferta", name: "Observaciones al pliego", description: "Pide aclaraciones o cambios antes del cierre.", necesitaProceso: true, body: carta(`${YO}, en calidad de interesado en el proceso y dentro del término previsto en el cronograma, presento respetuosamente las siguientes observaciones:

**Observación 1**

- **Numeral o documento:** [COMPLETAR: numeral]
- **Observación:** [COMPLETAR: qué se observa]
- **Sustento:** [COMPLETAR: razón técnica, financiera o jurídica]
- **Solicitud:** [COMPLETAR: cambio o aclaración que se pide]

La solicitud busca garantizar la pluralidad de oferentes y la selección objetiva. Agradezco su respuesta motivada por medio del SECOP II.`, "Observaciones a los documentos del proceso") },
  { key: "manifestacion_interes", grupo: "Oferta", name: "Manifestación de interés", description: "Para selección abreviada de menor cuantía.", necesitaProceso: true, body: carta(`${YO}, manifiesto el interés de la empresa en participar en el proceso de la referencia.

Los datos de contacto para todas las comunicaciones son:

| Dirección | {{direccion}}, {{ciudad}} |
| Teléfono | {{telefono}} |
| Correo electrónico | {{email}} |`, "Manifestación de interés en participar") },
  { key: "subsanacion", grupo: "Oferta", name: "Respuesta a solicitud de subsanación", description: "Entrega lo que la entidad pidió corregir.", necesitaProceso: true, body: carta(`${YO}, doy respuesta dentro del término otorgado a la solicitud de subsanación, así:

| **Requerimiento de la entidad** | **Respuesta y documento que se aporta** |
| [COMPLETAR: requerimiento] | [COMPLETAR: respuesta y anexo] |

Con lo anterior solicito que la oferta sea habilitada y evaluada. Los documentos aportados acreditan circunstancias existentes antes del cierre del proceso.`, "Subsanación de la oferta") },
  { key: "parafiscales", grupo: "Certificaciones", name: "Certificación de seguridad social y parafiscales", description: "Artículo 50 de la Ley 789 de 2002.", body: `# Certificación de pago de aportes a seguridad social y parafiscales

{{ciudad}}, {{fecha}}

${YO}, certifico bajo la gravedad de juramento que la empresa ha realizado el pago de los aportes de sus empleados a los sistemas de salud, riesgos laborales, pensiones, y a las cajas de compensación familiar, Instituto Colombiano de Bienestar Familiar y Servicio Nacional de Aprendizaje, cuando ha estado obligada a ello, durante los últimos seis (6) meses anteriores a la fecha de presentación de la oferta.

Lo anterior en cumplimiento de lo dispuesto en el artículo 50 de la Ley 789 de 2002 y las normas que lo modifican o complementan.

[COMPLETAR: si la empresa está obligada a tener revisor fiscal, cambia la firma por la del revisor; si no, borra esta línea]

${FIRMA}` },
  { key: "inhabilidades", grupo: "Certificaciones", name: "Declaración de no inhabilidades", description: "Inhabilidades, incompatibilidades y conflicto de interés.", body: `# Declaración juramentada de no estar incurso en inhabilidades ni incompatibilidades

{{ciudad}}, {{fecha}}

${YO}, declaro bajo la gravedad de juramento que:

- Ni el suscrito, ni la empresa que represento, ni sus socios o administradores, estamos incursos en las causales de inhabilidad e incompatibilidad previstas en la Constitución Política, en los artículos 8 y 9 de la Ley 80 de 1993, en la Ley 1150 de 2007, en la Ley 1474 de 2011 y en las demás normas vigentes.
- No existe conflicto de interés que afecte la participación en el proceso o la ejecución del contrato.
- La empresa no figura en el boletín de responsables fiscales ni tiene sanciones vigentes que le impidan contratar con el Estado.
- Si sobreviene una inhabilidad o incompatibilidad, la informaremos de inmediato a la entidad.

${FIRMA}` },
  { key: "anticorrupcion", grupo: "Certificaciones", name: "Compromiso anticorrupción", description: "Compromiso de transparencia que piden casi todos los pliegos.", necesitaProceso: true, body: `# Compromiso anticorrupción

${carta(`${YO}, manifiesto que:

- Apoyamos la acción del Estado colombiano para fortalecer la transparencia y la rendición de cuentas de la administración pública.
- No estamos en causal de inhabilidad alguna para celebrar el contrato objeto del proceso.
- Nos comprometemos a no ofrecer ni dar dádivas, sobornos o cualquier forma de halago, retribución o prebenda a servidores públicos o asesores de la entidad, directamente o por medio de empleados, contratistas o terceros.
- Nos comprometemos a no efectuar acuerdos o realizar actos o conductas que tengan por objeto o efecto la colusión en el proceso.
- Nos comprometemos a revelar la información que sobre el proceso nos soliciten los organismos de control.
- Nos comprometemos a comunicar a nuestros empleados y asesores el contenido de este compromiso y a exigir su cumplimiento.
- Conocemos las consecuencias derivadas del incumplimiento de este compromiso.`)}` },
  { key: "lavado", grupo: "Certificaciones", name: "Declaración de origen de fondos", description: "Prevención de lavado de activos (SARLAFT o SAGRILAFT).", body: `# Declaración de origen lícito de recursos

{{ciudad}}, {{fecha}}

${YO}, declaro que:

- Los recursos de la empresa y los que se usarán en la ejecución del contrato provienen de actividades lícitas relacionadas con su objeto social.
- Ni la empresa, ni sus socios, administradores o beneficiarios finales, están incluidos en listas restrictivas nacionales o internacionales de lavado de activos o financiación del terrorismo.
- No hemos sido condenados ni estamos vinculados a procesos judiciales por delitos relacionados con lavado de activos, financiación del terrorismo o corrupción.
- Autorizamos a la entidad a verificar esta información y a terminar el contrato si se comprueba que no es cierta.

${FIRMA}` },
  { key: "mipyme", grupo: "Certificaciones", name: "Certificación de Mipyme", description: "Para limitación a Mipymes y criterios de desempate.", body: `# Certificación de tamaño empresarial

{{ciudad}}, {{fecha}}

${YO}, y {{contador_nombre}}, contador(a) público(a) con tarjeta profesional {{contador_tp}}, certificamos bajo la gravedad de juramento que la empresa tiene la condición de **{{tamano}}**, de acuerdo con los criterios de clasificación por ingresos por actividades ordinarias del Decreto 957 de 2019, compilado en el Decreto 1074 de 2015.

La empresa tiene su domicilio principal en {{ciudad}} y su constitución es de por lo menos un (1) año, según consta en su certificado de existencia y representación legal.

Atentamente,

firma: **{{rep_nombre}}**; {{rep_tipo_doc}} n.º {{rep_doc}}; {{rep_cargo}}

firma: **{{contador_nombre}}**; Contador(a) público(a); T.P. {{contador_tp}}` },
  { key: "experiencia", grupo: "Requisitos", name: "Relación de experiencia", description: "Toma los contratos registrados en tu empresa.", body: `# Experiencia del proponente

{{ciudad}}, {{fecha}}

**Proponente:** {{empresa}} · NIT {{nit}}

{{tabla_experiencia}}

Declaro que la información es veraz y que los contratos relacionados cuentan con los soportes que acreditan su ejecución.

${FIRMA}` },
  { key: "capacidad_financiera", grupo: "Requisitos", name: "Capacidad financiera y organizacional", description: "Indicadores del RUP o de tus estados financieros.", body: `# Capacidad financiera y organizacional

{{ciudad}}, {{fecha}}

**Proponente:** {{empresa}} · NIT {{nit}}

{{tabla_indicadores}}

Los suscritos certificamos que los indicadores se calcularon con los estados financieros de la empresa y corresponden a la información reportada en el Registro Único de Proponentes, cuando aplica.

firma: **{{rep_nombre}}**; {{rep_tipo_doc}} n.º {{rep_doc}}; {{rep_cargo}}

firma: **{{contador_nombre}}**; Contador(a) público(a); T.P. {{contador_tp}}` },
  { key: "consorcio", grupo: "Asociación", name: "Conformación de consorcio", description: "Los miembros responden solidariamente por todo.", necesitaProceso: true, body: `# Documento de conformación de consorcio

${REF}

Los suscritos, debidamente facultados para representar a las empresas indicadas, manifestamos que hemos convenido asociarnos en **consorcio** para participar en el proceso de la referencia ante {{entidad}}, en los siguientes términos:

**1. Integrantes y participación**

| **Integrante** | **NIT** | **Participación (%)** |
| {{empresa}} | {{nit}} | [COMPLETAR: %] |
| [COMPLETAR: integrante 2] | [COMPLETAR: NIT] | [COMPLETAR: %] |

**2. Denominación.** El consorcio se denomina CONSORCIO [COMPLETAR: nombre].

**3. Duración.** La duración del consorcio será igual al plazo de ejecución y liquidación del contrato y un (1) año más.

**4. Responsabilidad.** Los integrantes responden solidariamente por todas las obligaciones derivadas de la oferta y del contrato, según el artículo 7 de la Ley 80 de 1993.

**5. Representante.** Se designa como representante del consorcio a [COMPLETAR: nombre], identificado(a) con [COMPLETAR: documento], con facultades para presentar la oferta, suscribir el contrato, ejecutarlo y liquidarlo. Su suplente es [COMPLETAR: nombre del suplente].

**6. Domicilio y notificaciones.** {{direccion}}, {{ciudad}}. Correo electrónico: {{email}}.

Para constancia se firma en {{ciudad}}, el {{fecha}}.

firma: **{{rep_nombre}}**; {{rep_tipo_doc}} n.º {{rep_doc}}; {{empresa}}

firma: [COMPLETAR: representante del integrante 2]; [COMPLETAR: documento]; [COMPLETAR: empresa]` },
  { key: "union_temporal", grupo: "Asociación", name: "Conformación de unión temporal", description: "Las sanciones se reparten según la participación.", necesitaProceso: true, body: `# Documento de conformación de unión temporal

${REF}

Los suscritos, debidamente facultados para representar a las empresas indicadas, manifestamos que hemos convenido asociarnos en **unión temporal** para participar en el proceso de la referencia ante {{entidad}}, en los siguientes términos:

**1. Integrantes, participación y actividades**

| **Integrante** | **NIT** | **Participación (%)** | **Actividades a cargo** |
| {{empresa}} | {{nit}} | [COMPLETAR: %] | [COMPLETAR: actividades] |
| [COMPLETAR: integrante 2] | [COMPLETAR: NIT] | [COMPLETAR: %] | [COMPLETAR: actividades] |

**2. Denominación.** La unión temporal se denomina UNIÓN TEMPORAL [COMPLETAR: nombre].

**3. Duración.** La duración será igual al plazo de ejecución y liquidación del contrato y un (1) año más.

**4. Responsabilidad.** Los integrantes responden solidariamente por el cumplimiento total de la oferta y del contrato. Las sanciones por incumplimiento se imponen según la participación de cada integrante en la ejecución, conforme al artículo 7 de la Ley 80 de 1993.

**5. Representante.** Se designa como representante a [COMPLETAR: nombre], identificado(a) con [COMPLETAR: documento], con facultades para presentar la oferta, suscribir el contrato, ejecutarlo y liquidarlo. Su suplente es [COMPLETAR: nombre del suplente].

**6. Domicilio y notificaciones.** {{direccion}}, {{ciudad}}. Correo electrónico: {{email}}.

Para constancia se firma en {{ciudad}}, el {{fecha}}.

firma: **{{rep_nombre}}**; {{rep_tipo_doc}} n.º {{rep_doc}}; {{empresa}}

firma: [COMPLETAR: representante del integrante 2]; [COMPLETAR: documento]; [COMPLETAR: empresa]` },
  { key: "poder", grupo: "Otros", name: "Poder para presentar oferta", description: "Autoriza a otra persona a actuar en el proceso.", necesitaProceso: true, body: `# Poder especial

${carta(`${YO}, otorgo poder especial, amplio y suficiente a [COMPLETAR: nombre del apoderado], identificado(a) con [COMPLETAR: documento del apoderado], para que en nombre de la empresa presente la oferta, asista a las audiencias, formule observaciones, responda requerimientos y suscriba los documentos necesarios dentro del proceso de la referencia.

El apoderado queda facultado para recibir, subsanar, aclarar, desistir y ejercer las demás facultades propias de este mandato.

Acepto: ____________________ [COMPLETAR: nombre del apoderado]`)}` },
  { key: "datos_personales", grupo: "Otros", name: "Autorización de tratamiento de datos", description: "Ley 1581 de 2012.", body: `# Autorización para el tratamiento de datos personales

{{ciudad}}, {{fecha}}

${YO}, autorizo de manera previa, expresa e informada a {{entidad}} para recolectar, almacenar, usar y verificar los datos personales contenidos en la oferta, con la finalidad de adelantar el proceso de selección, la contratación, la ejecución y el control del contrato, conforme a la Ley 1581 de 2012 y sus normas reglamentarias.

Declaro que conozco los derechos a conocer, actualizar, rectificar y suprimir los datos, y a revocar esta autorización cuando sea procedente.

${FIRMA}` },
  { key: "cotizacion", grupo: "Otros", name: "Cotización para estudio de mercado", description: "Responde solicitudes de información y sondeos.", necesitaProceso: true, body: `# Cotización

${carta(`En respuesta a su solicitud, **{{empresa}}** presenta la siguiente cotización para fines del estudio de mercado:

{{tabla_economica}}

**Valor total:** {{valor_oferta}} ({{valor_oferta_letras}}).

- **Validez de la cotización:** treinta (30) días calendario.
- **Forma de pago sugerida:** [COMPLETAR: forma de pago]
- **Tiempo de entrega o ejecución:** [COMPLETAR: plazo]
- **Contacto:** {{telefono}} · {{email}}

Esta cotización es informativa y no constituye una oferta comercial obligatoria.`)}` },
  { key: "cuenta_cobro", grupo: "Otros", name: "Solicitud de pago", description: "Acompaña la factura durante la ejecución.", necesitaProceso: true, body: carta(`${YO}, solicito el pago correspondiente al contrato derivado del proceso de la referencia, por valor de [COMPLETAR: valor a cobrar].

| Banco | {{banco}} |
| Tipo de cuenta | {{cuenta_tipo}} |
| Número de cuenta | {{cuenta_numero}} |
| Titular | {{empresa}} · NIT {{nit}} |

Anexo factura electrónica, informe de actividades, certificación de aportes a seguridad social y los demás soportes exigidos en el contrato.`, "Solicitud de pago") },
];

export const CATEGORIAS: { key: string; label: string; dias?: number }[] = [
  { key: "camara", label: "Certificado de existencia y representación", dias: 30 },
  { key: "rut", label: "RUT" }, { key: "rup", label: "RUP" }, { key: "cedula", label: "Cédula del representante legal" },
  { key: "financieros", label: "Estados financieros" }, { key: "contador", label: "Documentos del contador o revisor" },
  { key: "seguridad_social", label: "Seguridad social y parafiscales", dias: 30 },
  { key: "fiscales", label: "Antecedentes fiscales (Contraloría)", dias: 90 }, { key: "disciplinarios", label: "Antecedentes disciplinarios (Procuraduría)", dias: 90 },
  { key: "judiciales", label: "Antecedentes judiciales y medidas correctivas", dias: 90 }, { key: "redam", label: "REDAM (deudores alimentarios)", dias: 90 },
  { key: "bancaria", label: "Certificación bancaria", dias: 90 }, { key: "experiencia", label: "Certificaciones de experiencia" },
  { key: "habilitacion", label: "Habilitación en salud (REPS) y registros INVIMA" }, { key: "calidad", label: "SG-SST y certificados de calidad" },
  { key: "personal", label: "Hojas de vida del equipo" }, { key: "polizas", label: "Garantía de seriedad y pólizas" },
  { key: "pliegos", label: "Pliegos y documentos del proceso" }, { key: "contratos", label: "Contratos y actas" }, { key: "otros", label: "Otros" },
];
export const categoria = (k: string | null) => CATEGORIAS.find((c) => c.key === k)?.label ?? "Otros";

export interface Requisito { title: string; hint: string; category?: string; template?: string }
const BASE: Requisito[] = [
  { title: "Leer el pliego, los anexos y las adendas", hint: "Confirma cronograma, requisitos y causales de rechazo.", category: "pliegos" },
  { title: "Carta de presentación de la oferta", hint: "Firmada por el representante legal.", template: "carta_presentacion" },
  { title: "Certificado de existencia y representación legal", hint: "Suele exigirse con máximo 30 días de expedido.", category: "camara" },
  { title: "RUT actualizado", hint: "Con la actividad económica relacionada con el objeto.", category: "rut" },
  { title: "Cédula del representante legal", hint: "Copia legible por ambas caras.", category: "cedula" },
  { title: "Certificación de seguridad social y parafiscales", hint: "La firma el revisor fiscal si la empresa está obligada a tenerlo.", template: "parafiscales" },
  { title: "Antecedentes fiscales", hint: "Contraloría: empresa y representante.", category: "fiscales" },
  { title: "Antecedentes disciplinarios", hint: "Procuraduría: empresa y representante.", category: "disciplinarios" },
  { title: "Antecedentes judiciales y medidas correctivas", hint: "Policía Nacional: representante legal.", category: "judiciales" },
  { title: "Declaración de no inhabilidades", hint: "Se genera con tus datos.", template: "inhabilidades" },
  { title: "Experiencia del proponente", hint: "Relación de contratos con sus certificaciones.", template: "experiencia", category: "experiencia" },
  { title: "Propuesta económica", hint: "Completa primero el cotizador de esta postulación.", template: "propuesta_economica" },
];
const RUP: Requisito[] = [
  { title: "RUP vigente y en firme", hint: "La inscripción debe estar en firme según los plazos del pliego.", category: "rup" },
  { title: "Garantía de seriedad de la oferta", hint: "Normalmente el 10 % del valor de la oferta. Pídela con anticipación.", category: "polizas" },
  { title: "Compromiso anticorrupción", hint: "Se genera con tus datos.", template: "anticorrupcion" },
];
export function requisitos(modalidad: string): Requisito[] {
  const m = modalidad.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (m.includes("solicitud de informacion"))
    return [{ title: "Leer la solicitud y sus anexos", hint: "Identifica qué quiere cotizar la entidad.", category: "pliegos" }, { title: "Cotización para estudio de mercado", hint: "Completa primero el cotizador.", template: "cotizacion" }];
  const r = [...BASE];
  if (/licitacion|abreviada|meritos/.test(m)) r.splice(5, 0, ...RUP);
  if (m.includes("menor cuantia") && !m.includes("sin manifestacion")) r.splice(1, 0, { title: "Manifestar interés en participar", hint: "Tiene un plazo corto tras la apertura. Hazlo también en SECOP II.", template: "manifestacion_interes" });
  if (/licitacion|meritos|menor cuantia|regimen especial/.test(m)) r.push({ title: "Propuesta técnica", hint: "Metodología, equipo y cronograma.", template: "propuesta_tecnica" });
  if (/regimen especial|directa/.test(m)) r.push({ title: "Certificación bancaria", hint: "Con máximo 90 días de expedida.", category: "bancaria" });
  r.push({ title: "Presentar la oferta en SECOP II", hint: "Hazlo con horas de margen y guarda la constancia de presentación." });
  return r;
}
