import nodemailer from "nodemailer";
import { getSetting } from "./db";
import { decrypt } from "./crypto";

export interface Smtp { host: string; port: number; user: string; pass: string; from: string }
export async function smtp(): Promise<Smtp | null> {
  const s = await getSetting<Smtp>("smtp");
  if (s?.host) return { ...s, pass: s.pass ? decrypt(s.pass) : "" };
  const e = process.env;
  if (e.SMTP_HOST) return { host: e.SMTP_HOST, port: Number(e.SMTP_PORT || 465), user: e.SMTP_USER || "", pass: e.SMTP_PASS || "", from: e.SMTP_FROM || e.SMTP_USER || "" };
  return null;
}
export async function sendMail(to: string[], subject: string, html: string) {
  const c = await smtp();
  if (!c) throw new Error("El correo no está configurado. Hazlo en Ajustes, sección Correo de alertas.");
  if (!to.length) throw new Error("No hay destinatarios para el correo.");
  const t = nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.port === 465, auth: c.user ? { user: c.user, pass: c.pass } : undefined,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  });
  await t.sendMail({ from: { name: "BIOadjudica", address: c.from || c.user }, to, subject, html });
}
export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function appUrl() {
  const u = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return u.replace(/\/$/, "");
}
export function layout(title: string, intro: string, body: string, cta?: { href: string; label: string }) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f1f3f9;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#11162b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" style="max-width:600px;width:100%" cellpadding="0" cellspacing="0">
<tr><td style="background:#fff;padding:20px 28px 16px;border-radius:14px 14px 0 0;border-bottom:3px solid #ff8a00;font-size:20px;font-weight:800;color:#0b1f4d"><img src="${esc(appUrl())}/web/logo-correo.png" width="220" alt="BIOadjudica" style="display:block;border:0;width:220px;height:auto"></td></tr>
<tr><td style="background:#fff;padding:28px;border-radius:0 0 14px 14px">
<h1 style="font-size:22px;line-height:1.3;margin:0 0 8px">${esc(title)}</h1><p style="margin:0 0 20px;color:#545b75;line-height:1.5">${esc(intro)}</p>
${body}${cta ? `<p style="margin:24px 0 0"><a href="${esc(cta.href)}" style="background:#2f45f5;color:#fff;text-decoration:none;padding:12px 20px;border-radius:9px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>` : ""}
</td></tr><tr><td style="padding:16px 28px;color:#6b7290;font-size:12px;line-height:1.5">Información tomada de los datos abiertos del SECOP II. Confirma siempre fechas y requisitos en el proceso oficial antes de ofertar.</td></tr>
</table></td></tr></table></body></html>`;
}
