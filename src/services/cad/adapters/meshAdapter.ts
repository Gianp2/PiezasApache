import type {AdapterOptions, DetectedFileType, DetectionResult, FormatAdapter,NormalizedDrawing} from '../types.ts';
import {projectMesh,chooseMeshView,type MeshData} from '../meshGeometry.ts';
import {processImageFile} from '../imageProcessor.ts';

const cached = new WeakMap<Blob,Promise<MeshData[]>>();
function loadMeshes(file:Blob,format:DetectedFileType) {
 let promise=cached.get(file);
 if(!promise){
   promise=(async()=>{
    const buffer=await file.arrayBuffer();
    return new Promise<MeshData[]>((resolve,reject)=>{
      const worker=new Worker(new URL('../mesh.worker.ts',import.meta.url),{type:'module'});
      const finish=()=>{clearTimeout(timer);worker.terminate()};
      const timer=setTimeout(()=>{finish();reject(new Error('El modelo 3D demoró demasiado. Probá exportar una malla simplificada.'));},60000);
      worker.onmessage=e=>{finish();e.data.error?reject(new Error(e.data.error)):resolve(e.data.meshes)};
      worker.onerror=()=>{finish();reject(new Error('No se pudo iniciar el lector CAD 3D.'));};
      worker.postMessage({buffer,format},[buffer]);
    });
   })();
   cached.set(file,promise);promise.catch(()=>cached.delete(file));
 }
 return promise;
}
export class MeshAdapter implements FormatAdapter {
 id='mesh-adapter';supportedFormats:DetectedFileType[]=['stl','obj','step','iges','brep'];
 supports(d:DetectionResult){return this.supportedFormats.includes(d.detectedFormat);}
 async process(file:File|Blob,fileName:string,options?:AdapterOptions):Promise<NormalizedDrawing>{
   const ext=fileName.split('.').pop()?.toLowerCase();
   const format=(ext==='stp'?'step':ext==='igs'?'iges':ext) as DetectedFileType;
   return this.processFormat(file,fileName,format,options);
 }
 async processFormat(file:File|Blob,fileName:string,format:DetectedFileType,options?:AdapterOptions):Promise<NormalizedDrawing>{
   const models=await loadMeshes(file,format);
   const view=options?.meshView||chooseMeshView(models);
   const {projected,minX,minY,maxX,maxY,total}=projectMesh(models,view);
   const scale=1000/Math.max(maxX-minX,maxY-minY),pad=8;
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil((maxX-minX)*scale)+pad*2;canvas.height=Math.ceil((maxY-minY)*scale)+pad*2;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('No se pudo proyectar el modelo.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
   // Projection of the actual mesh; union of the triangles in the selected view.
   for(const mesh of projected)for(let i=0;i<mesh.count;i++){
     ctx.beginPath();
     for(let k=0;k<3;k++){
       const idx=mesh.indices?mesh.indices[i*3+k]:i*3+k;
       if(idx*2+1>=mesh.xy.length)throw new Error('Índice de cara inválido.');
       const x=(mesh.xy[idx*2]-minX)*scale+pad,y=(mesh.xy[idx*2+1]-minY)*scale+pad;
       if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
     }
     ctx.closePath();ctx.fill();
   }
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo crear la vista del modelo.')),'image/png'));
   const result=await processImageFile(blob,{threshold:210,contrast:0,invert:false,removeMargins:true});
   return {format,rawSvg:result.svg,previewDataUrl:result.dataUrl,sourceImageDataUrl:result.sourceDataUrl,bounds:{minX:0,minY:0,maxX:result.width,maxY:result.height,width:result.width,height:result.height},
       autoCode:fileName.replace(/\.[^.]+$/,'').toUpperCase(),autoName:fileName.replace(/\.[^.]+$/,''),originalFileName:fileName,fileSizeBytes:file.size,entityCount:total,meshView:view,
       warnings:['Silueta 2D proyectada del modelo real. Las características ocultas en esta orientación no se ven; elegí la vista más representativa.']};
 }
}
