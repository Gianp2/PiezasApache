import type { FormatAdapter, DetectionResult, NormalizedDrawing, AdapterOptions } from '../types.ts';
import { inspectDwgFile } from '../dwgHelper.ts';
import { DxfAdapter } from './dxfAdapter.ts';
import { requestDxfConversion } from '../nativeConverter.ts';
export class DwgAdapter implements FormatAdapter {
 id='dwg-adapter';supportedFormats=['dwg' as const];
 supports(detection:DetectionResult){return detection.detectedFormat==='dwg'}
 async process(file:File|Blob,fileName:string,options?:AdapterOptions):Promise<NormalizedDrawing>{
   const inspection=await inspectDwgFile(new File([file],fileName));
   if(!inspection.isDwg)throw new Error('No se pudo validar la cabecera DWG.');
   const text=await requestDxfConversion(file,'dwg');
   const dxf=new File([text],fileName.replace(/\.[^.]+$/,'.dxf'));
   const drawing=await new DxfAdapter().process(dxf,dxf.name,options);
   return {...drawing,format:'dwg',originalFileName:fileName,fileSizeBytes:file.size,dwgDetails:inspection,warnings:[...drawing.warnings,'DWG convertido localmente a DXF. Revisá la vista y sus contornos.']};
 }
}
