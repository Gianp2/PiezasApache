import React,{useRef,useState,useEffect} from 'react';
import {X,Crop,RotateCcw,Check} from 'lucide-react';
import {useScrollLock} from '../../services/scrollLock.ts';
export type CropRegion={x:number;y:number;width:number;height:number};
const whole:CropRegion={x:0,y:0,width:1,height:1};
export function cropSvg(source:string,region:CropRegion) {
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const el=doc.documentElement;
  const [x,y,w,h]=(el.getAttribute('viewBox')||'0 0 100 100').trim().split(/[ ,]+/).map(Number);
  if(el.localName!=='svg'||![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw new Error('El dibujo no tiene dimensiones válidas.');
  const newW=w*region.width,newH=h*region.height;
  if(newW<=0||newH<=0)throw new Error('Seleccioná una región válida.');
  el.setAttribute('viewBox',`${x+w*region.x} ${y+h*region.y} ${newW} ${newH}`);
  el.removeAttribute('width');el.removeAttribute('height');el.setAttribute('preserveAspectRatio','xMidYMid meet');
  return {svg:new XMLSerializer().serializeToString(el),width:newW,height:newH};
}
export function CropDrawingModal({source,initialRegion,onClose,onApply}:{source:string;initialRegion?:CropRegion;onClose:()=>void;onApply:(svg:string,region:CropRegion,width:number,height:number)=>void}) {
  useScrollLock(true);
  const [region,setRegion]=useState(initialRegion||whole);
  const [start,setStart]=useState<{x:number;y:number}|null>(null);
  const [error,setError]=useState('');
  const view=useRef<HTMLDivElement>(null);
  const full=cropSvg(source,whole),result=cropSvg(source,region);
  const aspect=full.width/full.height;
  const uri=(s:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
  const coords=(e:React.PointerEvent)=>{const r=view.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}};
  const move=(e:React.PointerEvent)=>{if(!start)return;const p=coords(e),width=Math.abs(p.x-start.x),height=Math.abs(p.y-start.y);if(width>.008&&height>.008)setRegion({x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),width,height})};
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopImmediatePropagation();onClose()}};window.addEventListener('keydown',f,true);return()=>window.removeEventListener('keydown',f,true)},[onClose]);
  return <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div role="dialog" aria-modal="true" aria-label="Recortar pieza" className="w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-2xl bg-white dark:bg-neutral-900 shadow-2xl">
      <header className="p-4 sm:p-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"><div><h2 className="font-bold flex gap-2 items-center"><Crop size={19}/> Elegir la vista de la pieza</h2><p className="text-xs text-neutral-500 mt-1">Arrastrá un rectángulo sobre una sola pieza. Se conserva su proporción original.</p></div><button type="button" onClick={onClose} aria-label="Cerrar recorte"><X size={20}/></button></header>
      <div className="p-4 grid md:grid-cols-[1.4fr_1fr] gap-4">
        <div><p className="text-xs font-semibold mb-2">Plano original</p><div className="h-[min(44vh,400px)] bg-neutral-100 dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-center">
          <div ref={view} style={{aspectRatio:aspect,width:`min(100%, ${Math.min(400,Math.round(window.innerHeight*.44))*aspect}px)`}} className="relative max-h-full select-none touch-none cursor-crosshair bg-white overflow-hidden"
            onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);setStart(coords(e));setError('')}} onPointerMove={move} onPointerUp={e=>{move(e);setStart(null);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} onPointerCancel={()=>setStart(null)}>
            <img src={uri(full.svg)} alt="Plano original, arrastrá para seleccionar" className="absolute inset-0 w-full h-full pointer-events-none object-fill" draggable={false}/>
            <div style={{left:region.x*100+'%',top:region.y*100+'%',width:region.width*100+'%',height:region.height*100+'%',boxShadow:'0 0 0 9999px rgba(0,0,0,.3)'}} className="absolute border-2 border-blue-500 pointer-events-none"/>
          </div>
        </div></div>
        <div><p className="text-xs font-semibold mb-2">Resultado</p><div className="h-[min(44vh,400px)] bg-white border border-neutral-200 rounded-xl p-4 flex items-center justify-center"><img src={uri(result.svg)} alt="Vista recortada" className="max-w-full max-h-full object-contain"/></div></div>
      </div>
      {error&&<p className="px-4 text-sm text-red-600" role="alert">{error}</p>}
      <footer className="p-4 flex flex-wrap gap-3 justify-end border-t border-neutral-200 dark:border-neutral-800">
        <button type="button" onClick={()=>{setRegion(whole);setError('')}} className="mr-auto text-sm flex gap-2 items-center"><RotateCcw size={16}/> Restaurar plano</button>
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm">Cancelar</button>
        <button type="button" className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm flex items-center gap-2" onClick={async()=>{
          // Prevent saving a region with no visible geometry.
          try{const img=new Image();img.src=uri(result.svg);await img.decode();const c=document.createElement('canvas');c.width=320;c.height=320;const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,320,320);ctx.drawImage(img,0,0,320,320);const pixels=ctx.getImageData(0,0,320,320).data;if(!pixels.some((v,i)=>i%4!==3&&v<200))throw new Error('No se ve ninguna pieza en el área elegida.');onApply(result.svg,region,result.width,result.height)}catch(e){setError(e instanceof Error?e.message:'No se pudo recortar el plano.')}
        }}><Check size={16}/> Aplicar recorte</button>
      </footer>
    </div>
  </div>;
}
