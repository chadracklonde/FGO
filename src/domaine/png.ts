/** Somme de contrôle CRC-32 d'un bloc PNG. */
function crc32(octets: Uint8Array): number {
  let c = ~0;
  for (const o of octets) {
    c ^= o;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

/** Inscrit la résolution (bloc pHYs, juste après l'en-tête) : un logiciel d'impression ouvre alors l'image à sa taille réelle. */
export function inscrireResolution(png: Uint8Array<ArrayBuffer>, pixelsParMetre: number): Uint8Array<ArrayBuffer>[] {
  const vue = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const phys = new Uint8Array(21);
  const v = new DataView(phys.buffer);
  v.setUint32(0, 9);
  phys.set([0x70, 0x48, 0x59, 0x73], 4);
  v.setUint32(8, pixelsParMetre);
  v.setUint32(12, pixelsParMetre);
  phys[16] = 1;
  v.setUint32(17, crc32(phys.subarray(4, 17)));
  // Signature (8 octets), puis en-tête IHDR (25 octets).
  const morceaux = [png.subarray(0, 33), phys];
  for (let i = 33; i < png.length;) {
    const fin = i + 12 + vue.getUint32(i);
    // Le navigateur peut avoir écrit sa propre résolution : elle est remplacée.
    if (String.fromCharCode(...png.subarray(i + 4, i + 8)) !== "pHYs") morceaux.push(png.subarray(i, fin));
    i = fin;
  }
  return morceaux;
}
