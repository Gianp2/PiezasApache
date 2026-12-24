export const CONNECTOR_URL = "http://127.0.0.1:5187";
export const NATIVE_MAX_BYTES = 100 * 1024 * 1024;
export const isSolidWorksFile = (name:string) => /\.sld(prt|asm|drw)$/i.test(name);

interface ConnectorResponse {
  success?: boolean;
  code?: string;
  message?: string;
  mimeType?: string;
  imageBase64?: string;
  fileBase64?: string;
  warnings?: string[];
}
export interface NativeStatus {
  online: boolean;
  version?: string;
  solidWorksInstalled?: boolean;
  odaInstalled?: boolean;
}
export async function getNativeStatus():Promise<NativeStatus>{
  try {
    const response=await fetch(CONNECTOR_URL+'/health',{signal:AbortSignal.timeout(4000),cache:'no-store'});
    if(!response.ok)return {online:false};
    const data=await response.json();
    return {online:data.status==='online',version:data.version,solidWorksInstalled:data.solidWorksInstalled,odaInstalled:data.odaInstalled};
  }catch{return {online:false}}
}
export interface SolidWorksConversion {file:File; format:'step'|'pdf'|'png'; warnings:string[]}
const conversionCache=new WeakMap<File,Map<boolean,{refs:readonly File[];task:Promise<SolidWorksConversion>}>>();
export function requestSolidWorksConversion(file:File, references:readonly File[]=[], preferRaster=false):Promise<SolidWorksConversion>{
  let variants=conversionCache.get(file);
  if(!variants){variants=new Map();conversionCache.set(file,variants);}
  const cached=variants.get(preferRaster);
  if(cached&&cached.refs.length===references.length&&cached.refs.every((f,i)=>f===references[i]))return cached.task;
  const task=convert(file,references,preferRaster);
  variants.set(preferRaster,{refs:[...references],task});
  task.catch(()=>{if(variants.get(preferRaster)?.task===task)variants.delete(preferRaster)});
  return task;
}
async function convert(file:File,references:readonly File[],preferRaster:boolean):Promise<SolidWorksConversion>{
  if(!isSolidWorksFile(file.name))throw new Error("Seleccioná una pieza, ensamblaje o dibujo de SolidWorks.");
  if(file.size+references.reduce((sum,f)=>sum+f.size,0)>NATIVE_MAX_BYTES)throw new Error("La pieza y sus referencias superan 100 MB. Usá una exportación STEP o PDF simplificada.");
  const body=new FormData();
  body.append("file",file,file.name);
  if(preferRaster)body.append("mode","raster");
  for(const ref of references)body.append("references",ref,ref.name);
  let response:Response;
  try {
    response=await fetch(CONNECTOR_URL+"/convert",{method:"POST",body,signal:AbortSignal.timeout(210000)});
  }catch(error){
    if(error instanceof Error&&error.name==="TimeoutError")throw new Error("SolidWorks no respondió a tiempo. Revisá si hay un cuadro de diálogo abierto y volvé a intentar.");
    throw new Error("No se pudo conectar con Windows. Ejecutá INICIAR_CONECTOR_WINDOWS.cmd y permití el acceso a la red local en Chrome.");
  }
  let result:ConnectorResponse;
  try{result=await response.json()}catch{throw new Error("Respuesta del conector inválida. Actualizá el conector Windows desde GitHub.");}
  const encoded=result.fileBase64||result.imageBase64;
  if(!response.ok||!result.success||!encoded)throw new Error(result.message||`No se pudo convertir la pieza (HTTP ${response.status}).`);
  const format=result.mimeType==='application/step'?'step':result.mimeType==='application/pdf'?'pdf':result.mimeType==='image/png'?'png':null;
  if(!format)throw new Error("El conector devolvió un formato inesperado. Actualizá el conector Windows.");
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(!bytes.length||bytes.length>NATIVE_MAX_BYTES)throw new Error("La exportación está vacía o supera 100 MB.");
  return {file:new File([bytes],file.name.replace(/\.[^.]+$/,'.'+format),{type:result.mimeType}),format,warnings:result.warnings||[]};
}
