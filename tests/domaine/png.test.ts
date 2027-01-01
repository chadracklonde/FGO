import { crc32, deflateSync } from "node:zlib";
import { expect, test } from "vitest";
import { inscrireResolution } from "../../src/domaine/png";

const bloc = (type: string, donnees: Uint8Array) => {
  const corps = Buffer.concat([Buffer.from(type), donnees]);
  const [taille, somme] = [Buffer.alloc(4), Buffer.alloc(4)];
  taille.writeUInt32BE(donnees.length);
  somme.writeUInt32BE(crc32(corps));
  return Buffer.concat([taille, corps, somme]);
};
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const entete = bloc("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0]));
const suite = [bloc("IDAT", deflateSync(Buffer.from([0, 255]))), bloc("IEND", Buffer.alloc(0))];
const phys = (n: number) => { const d = Buffer.alloc(9); d.writeUInt32BE(n); d.writeUInt32BE(n, 4); d[8] = 1; return bloc("pHYs", d); };

test("la résolution est inscrite une seule fois, avec sa somme de contrôle", () => {
  const attendu = Buffer.concat([signature, entete, phys(20000), ...suite]);
  for (const blocs of [suite, [phys(3780), ...suite]])
    expect(Buffer.concat(inscrireResolution(new Uint8Array(Buffer.concat([signature, entete, ...blocs])), 20000)).equals(attendu)).toBe(true);
});
