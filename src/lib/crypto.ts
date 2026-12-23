import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export async function hashPassword(p: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(p, salt, 64)).toString("hex")}`;
}
export async function checkPassword(p: string, stored: string) {
  const [s, h] = stored.split(":");
  const expected = Buffer.from(h, "hex");
  return timingSafeEqual(expected, await derive(p, Buffer.from(s, "hex"), 64));
}
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export function safeEqual(a: string, b: string) {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

function key() {
  const s = process.env.APP_SECRET;
  if (!s && process.env.NODE_ENV === "production")
    throw new Error("Falta la variable APP_SECRET: se necesita para guardar la clave del correo de forma cifrada.");
  return createHash("sha256").update(s || "solo-desarrollo").digest();
}
export function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(data: string) {
  const b = Buffer.from(data, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
