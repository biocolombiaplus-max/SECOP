/** Tamaño de un PNG o JPG leyendo su cabecera. */
export function imageSize(b: Uint8Array): { w: number; h: number; type: "png" | "jpg" } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && v.getUint32(0) === 0x89504e47) return { type: "png", w: v.getUint32(16), h: v.getUint32(20) };
  if (b.length > 4 && v.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: "jpg", h: v.getUint16(i + 5), w: v.getUint16(i + 7) };
      i += 2 + v.getUint16(i + 2);
    }
  }
  return null;
}
