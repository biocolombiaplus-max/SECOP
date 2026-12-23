/** En un servidor propio (Docker), revisa las alertas cada hora sin depender de un cron externo. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.ENABLE_SCHEDULER !== "1") return;
  const { correrTodo } = await import("./lib/alerts");
  const min = Math.max(15, Number(process.env.SCHEDULER_MINUTES) || 60);
  const run = () => correrTodo().then((r) => console.log("[alertas]", JSON.stringify({ ...r, errores: r.errores.length }))).catch((e) => console.error("[alertas]", e));
  setTimeout(run, 30_000);
  setInterval(run, min * 60_000);
}
