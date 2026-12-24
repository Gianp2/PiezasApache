import React, {useEffect, useState} from 'react';
import {X, Check, RotateCcw} from 'lucide-react';
import {Piece} from '../../types/index.ts';
import {processImageFile, ProcessedImageResult} from '../../services/cad/imageProcessor.ts';
import {useScrollLock} from '../../services/scrollLock.ts';

export const ImageAdjustModal = ({isOpen,onClose,piece,onSavePiece}: {isOpen:boolean;onClose:()=>void;piece:Piece;onSavePiece:(p:Piece)=>void}) => {
  useScrollLock(isOpen);
  const [threshold,setThreshold]=useState(150), [contrast,setContrast]=useState(0), [invert,setInvert]=useState(false);
  const [trim,setTrim]=useState(true), [margins,setMargins]=useState([0,0,0,0]);
  const [result,setResult]=useState<ProcessedImageResult|null>(null), [error,setError]=useState(''), [busy,setBusy]=useState(true);
  const source=piece.sourceImageDataUrl || 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(piece.rawSvg);
  useEffect(()=>{if(!isOpen)return; let cancelled=false; setBusy(true); setError('');
    const timer=setTimeout(async()=>{try {
      const blob=await (await fetch(source)).blob();
      const [left,top,right,bottom]=margins.map(v=>v/100);
      const r=await processImageFile(blob,{contrast,threshold,invert,removeMargins:trim,cropRect:{x:left,y:top,width:1-left-right,height:1-top-bottom}});
      if(!cancelled){setResult(r);setBusy(false);}
    }catch(e){if(!cancelled){setError(e instanceof Error?e.message:'No se pudo procesar la imagen');setBusy(false);}}},150);
    return()=>{cancelled=true;clearTimeout(timer)};
  },[isOpen,source,threshold,contrast,invert,trim,margins]);
  useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener)},[onClose]);
  if(!isOpen)return null;
  return <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <section role="dialog" aria-modal="true" aria-label="Ajustar dibujo" className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-neutral-900 rounded-2xl shadow-xl">
      <header className="p-5 flex justify-between border-b border-neutral-200 dark:border-neutral-800"><div><h2 className="text-lg font-semibold">Ajustar dibujo</h2><p className="text-xs text-neutral-500">Recortá la vista de la pieza y ajustá la nitidez.</p></div><button onClick={onClose} aria-label="Cerrar"><X size={22}/></button></header>
      <div className="grid sm:grid-cols-2 gap-4 p-5">
        <div><label className="text-xs font-semibold">Original</label><div className="mt-2 h-52 flex justify-center items-center bg-white border rounded-lg overflow-hidden"><div className="relative max-w-full max-h-full"><img src={source} className="max-h-52 max-w-full object-contain" alt="Original"/><div className="absolute border-2 border-blue-500 pointer-events-none" style={{left:margins[0]+'%',top:margins[1]+'%',right:margins[2]+'%',bottom:margins[3]+'%'}}/></div></div></div>
        <div><label className="text-xs font-semibold">Resultado para impresión {busy?'· procesando…':''}</label><div className="mt-2 h-52 bg-white border rounded-lg flex items-center justify-center">{result&&<img src={result.dataUrl} alt="Resultado térmico" className="max-w-full max-h-full object-contain"/>}</div></div>
        <div className="space-y-3"><h3 className="text-sm font-semibold">Recortar vista</h3>{['Izquierda','Superior','Derecha','Inferior'].map((label,i)=><label className="block text-xs" key={label}>{label} · {margins[i]}%<input aria-label={label} type="range" min="0" max={Math.min(90,95-margins[(i+2)%4])} value={margins[i]} onChange={e=>setMargins(old=>old.map((v,j)=>i===j?Number(e.target.value):v))} className="w-full accent-blue-600"/></label>)}</div>
        <div className="space-y-4"><h3 className="text-sm font-semibold">Blanco y negro</h3>
          <label className="block text-xs">Umbral · {threshold}<input type="range" min="30" max="240" value={threshold} onChange={e=>setThreshold(+e.target.value)} className="w-full accent-blue-600"/></label>
          <label className="block text-xs">Contraste · {contrast}<input type="range" min="-50" max="100" value={contrast} onChange={e=>setContrast(+e.target.value)} className="w-full accent-blue-600"/></label>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={invert} onChange={e=>setInvert(e.target.checked)}/>Invertir colores</label>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={trim} onChange={e=>setTrim(e.target.checked)}/>Quitar márgenes blancos</label>
          <button className="text-xs flex gap-2 items-center text-blue-600" onClick={()=>{setMargins([0,0,0,0]);setThreshold(150);setContrast(0);setInvert(false);setTrim(true)}}><RotateCcw size={14}/> Restablecer</button>
        </div>
      </div>
      {error&&<p role="alert" className="px-5 text-sm text-red-600">{error}</p>}
      <footer className="flex gap-3 justify-end p-5 border-t border-neutral-200 dark:border-neutral-800"><button onClick={onClose} className="px-4 py-2 text-sm">Cancelar</button><button disabled={busy||!!error||!result} className="bg-blue-600 disabled:opacity-40 text-white rounded-lg px-5 py-2 text-sm flex items-center gap-2" onClick={()=>{if(!result)return;onSavePiece({...piece,rawSvg:result.svg,sourceSvg:undefined,cropRegion:undefined,previewDataUrl:result.dataUrl,sourceImageDataUrl:piece.sourceImageDataUrl||source,bounds:{minX:0,minY:0,maxX:result.width,maxY:result.height,width:result.width,height:result.height}});onClose()}}><Check size={16}/> Aplicar</button></footer>
    </section>
  </div>;
};
