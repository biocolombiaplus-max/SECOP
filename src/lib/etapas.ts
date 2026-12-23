export const ETAPAS = [
  { key: "analisis", label: "En análisis" },
  { key: "preparando", label: "Preparando oferta" },
  { key: "presentada", label: "Presentada" },
  { key: "evaluacion", label: "En evaluación" },
  { key: "ganada", label: "Adjudicada" },
  { key: "perdida", label: "No adjudicada" },
  { key: "descartada", label: "Descartada" },
] as const;
export const etapa = (k: string) => ETAPAS.find((e) => e.key === k)?.label ?? k;

/** Puntos de partida para crear alertas por sector. */
export const SECTORES = [
  { key: "laboratorio", label: "Laboratorio clínico", q: "laboratorio clínico, reactivos, toma de muestras, exámenes de laboratorio", unspsc: "85121800, 41116000" },
  { key: "auditoria", label: "Auditoría médica", q: "auditoría médica, auditoría de cuentas médicas, auditoría en salud, auditoría concurrente", unspsc: "" },
  { key: "personal", label: "Personal de salud", q: "talento humano en salud, servicios de enfermería, servicios médicos, personal asistencial", unspsc: "85101600" },
  { key: "marketing", label: "Marketing y publicidad", q: "publicidad, marketing, comunicaciones estratégicas, plan de medios, redes sociales", unspsc: "82101600, 80141600" },
  { key: "medicos", label: "Equipos e insumos médicos", q: "dispositivos médicos, insumos médicos, equipos biomédicos, material médico quirúrgico", unspsc: "42000000" },
  { key: "software", label: "Software y tecnología", q: "software, desarrollo de aplicaciones, licenciamiento, historia clínica electrónica", unspsc: "81111500, 43230000" },
];
