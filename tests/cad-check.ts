import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { detectFileFormat } from '../src/services/cad/universalDetector.ts';
import { parseDxfContent } from '../src/services/cad/dxfParser.ts';
const dxf = '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nCONTORNO\n10\n0\n20\n0\n11\n70\n21\n0\n0\nCIRCLE\n8\nCONTORNO\n10\n35\n20\n15\n40\n10\n0\nLINE\n8\nCOTA\n10\n0\n20\n-15\n11\n70\n21\n-15\n0\nENDSEC\n0\nEOF\n';
async function main() {
const parsed = parseDxfContent(dxf);
assert.equal(parsed.entityCount,2);
assert.equal(parseDxfContent(dxf,{COTA:true}).entityCount,3);
assert.throws(()=>parseDxfContent('invalid'));
assert.equal((await detectFileFormat(new Blob([dxf]),'x.txt')).detectedFormat,'dxf');
assert.equal((await detectFileFormat(new Blob(['ACTEST']),'x.txt')).detectedFormat,'unknown');
assert.equal((await detectFileFormat(new Blob(['RIFFxxxxWEBP']),'x.jpg')).detectedFormat,'webp');
assert.equal((await detectFileFormat(new Blob(['GIF89a']),'x.gif')).detectedFormat,'gif');
assert.equal((await detectFileFormat(new Blob(['garbage']),'x.sldprt')).confidence,0.3); // Native validator makes final decision.
assert.equal((await detectFileFormat(new Blob([Uint8Array.of(0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1)]),'x.SLDASM')).detectedFormat,'sldasm');
if(process.argv[2]) {
 const real = await readFile(process.argv[2]);
 const det = await detectFileFormat(new Blob([real]),'171188500 (1).dwg');
 assert.equal(det.detectedFormat,'dwg');
 console.log('DWG real: firma reconocida:',det.autocadVersion);
}
console.log('Pruebas CAD: OK (capas, detecciones, archivo corrupto y extensión incorrecta)');
}
main().catch(e=>{console.error(e);process.exitCode=1});

import { parseStl, parseObj, projectMesh, chooseMeshView } from '../src/services/cad/meshGeometry.ts';
const obj=parseObj('v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3');
assert.equal(projectMesh(obj,'top').total,1);
assert.equal(chooseMeshView(obj),'top');
assert.equal(projectMesh(obj,'top').maxX,10);
assert.throws(()=>parseObj('v 0 0 0\nf 1 2 3'));
const ascii='solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 5 0 0\nvertex 0 5 0\nendloop\nendfacet\nendsolid a';
assert.equal(projectMesh(parseStl(new TextEncoder().encode(ascii).buffer),'top').total,1);
