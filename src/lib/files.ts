import { one, q } from "./db";
export const CHUNK = 3 * 1024 * 1024;
export const MAX_FILE = 60 * 1024 * 1024;

export interface FileRow { id: string; company_id: string; name: string; mime: string; size: number }
export const fileOf = (id: string, companyId: string) =>
  one<FileRow>("select id,company_id,name,mime,size from files where id=$1 and company_id=$2 and complete", [id, companyId]);

export async function* chunksOf(id: string) {
  for (let i = 0; ; i++) {
    const r = await one<{ data: Uint8Array }>("select data from file_chunks where file_id=$1 and idx=$2", [id, i]);
    if (!r) return;
    yield new Uint8Array(r.data);
  }
}
export async function readFile(id: string) {
  const parts: Uint8Array[] = [];
  for await (const c of chunksOf(id)) parts.push(c);
  return new Uint8Array(Buffer.concat(parts));
}
export async function saveFile(companyId: string, name: string, mime: string, data: Uint8Array) {
  const f = (await one<{ id: string }>("insert into files(company_id,name,mime,size) values($1,$2,$3,$4) returning id", [companyId, name, mime, data.length]))!;
  for (let i = 0; i * CHUNK < data.length; i++)
    await q("insert into file_chunks(file_id,idx,data) values($1,$2,$3)", [f.id, i, Buffer.from(data.subarray(i * CHUNK, (i + 1) * CHUNK))]);
  await q("update files set complete=true where id=$1", [f.id]);
  return f.id;
}
export const safeName = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 110) || "documento";
export const disposition = (name: string, inline = false) =>
  `${inline ? "inline" : "attachment"}; filename="${safeName(name).normalize("NFD").replace(/[^\x20-\x7e]/g, "")}"; filename*=UTF-8''${encodeURIComponent(safeName(name))}`;
