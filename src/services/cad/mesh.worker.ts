import {parseStl,parseObj,type MeshData} from './meshGeometry.ts';
import type {DetectedFileType} from './types.ts';
self.onmessage=async(e:MessageEvent<{buffer:ArrayBuffer,format:DetectedFileType}>)=>{
 try {
  const {buffer,format}=e.data;let meshes:MeshData[];
  if(format==='stl') meshes=parseStl(buffer);
  else if(format==='obj') meshes=parseObj(new TextDecoder().decode(buffer));
  else {
   const [{default:occtFactory},{default:wasmUrl}]=await Promise.all([import('occt-import-js'),import('occt-import-js/dist/occt-import-js.wasm?url')]);
   const occt=await occtFactory({locateFile:()=>wasmUrl});
   const method=format==='step'?'ReadStepFile':format==='iges'?'ReadIgesFile':'ReadBrepFile';
   const result=occt[method](new Uint8Array(buffer),{linearDeflection:0.001,angularDeflection:0.3});
   if(!result.success||!result.meshes?.length)throw new Error('No se encontró geometría 3D válida en el archivo.');
   meshes=result.meshes.map((m:any)=>({positions:new Float64Array(m.attributes.position.array),indices:new Uint32Array(m.index.array)}));
  }
  const transfers:Transferable[]=[];
  for(const m of meshes){if(ArrayBuffer.isView(m.positions))transfers.push(m.positions.buffer as ArrayBuffer);if(ArrayBuffer.isView(m.indices))transfers.push(m.indices.buffer as ArrayBuffer);}
  self.postMessage({meshes},transfers as any);
 } catch(err){self.postMessage({error:err instanceof Error?err.message:'No se pudo leer el modelo 3D.'});}
};
