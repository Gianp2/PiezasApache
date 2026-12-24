// Local-only CAD conversion: files are never sent to remote conversion services.
const cache = new WeakMap<Blob,Promise<string>>();
export function requestDxfConversion(file:Blob, format:'dwg'|'dxf'):Promise<string>{
 let task=cache.get(file);
 if(!task){
   task=(async()=>{
    const body=new FormData();body.append('file',file,'plano.'+format);
    let response:Response;
    try {response=await fetch('http://127.0.0.1:5187/convert-dwg',{method:'POST',body,signal:AbortSignal.timeout(120000)})}
    catch {throw new Error('Este archivo CAD binario necesita el conector Windows y ODA File Converter. Abrí el conector y verificá su configuración.')}
    if(!response.ok){const detail=await response.json().catch(()=>null);throw new Error(detail?.message||`El conector CAD respondió ${response.status}.`)}
    const text=await response.text();
    if(!text.includes('SECTION')||!text.includes('ENTITIES')||text.startsWith('AutoCAD Binary DXF'))throw new Error('El conversor no devolvió un DXF ASCII con entidades.');
    return text;
   })();
   cache.set(file,task);task.catch(()=>cache.delete(file));
 }
 return task;
}
