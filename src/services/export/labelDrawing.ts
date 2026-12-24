import type { LabelElement } from '../../types/index.ts';
/** Rotate around the physical viewBox so rotated artwork remains fully visible. */
export function labelDrawingSvg(source: string, rotation = 0, strokeWidthMm?: number, physicalWidthMm?: number, physicalHeightMm?: number) {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg') throw new Error('Dibujo SVG inválido.');
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const [x,y,w,h] = (svg.getAttribute('viewBox') || '0 0 100 100').split(/[ ,]+/).map(Number);
  if (![x,y,w,h].every(Number.isFinite) || w <= 0 || h <= 0) throw new Error('Dibujo sin dimensiones válidas.');
  const r = ((rotation % 360)+360)%360;
  const rotated = r===90 || r===270;
  const rw=rotated?h:w, rh=rotated?w:h;
  if (strokeWidthMm && physicalWidthMm && physicalHeightMm && svg.querySelector('path') && !svg.querySelector('image')) {
    const factor = Math.min(physicalWidthMm/rw,physicalHeightMm/rh);
    if (factor > 0 && svg.getAttribute('fill')==='none') svg.setAttribute('stroke-width',String(strokeWidthMm/factor));
  }
  for(const a of ['width','height']) svg.removeAttribute(a);
  svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  if(r) {
    const group=doc.createElementNS('http://www.w3.org/2000/svg','g');
    group.setAttribute('transform',`rotate(${r} ${x+w/2} ${y+h/2})`);
    while(svg.firstChild)group.appendChild(svg.firstChild);
    svg.appendChild(group);
    svg.setAttribute('viewBox',`${x+(w-rw)/2} ${y+(h-rh)/2} ${rw} ${rh}`);
  }
  return new XMLSerializer().serializeToString(svg);
}
export async function barcodeCanvas(el:LabelElement, code:string) {
  const bwip=await import('bwip-js/browser');
  const canvas=document.createElement('canvas');
  const bcid=el.type==='qrcode'?'qrcode':({CODE128:'code128',CODE39:'code39',EAN13:'ean13'}[el.barcodeFormat||'CODE128']);
  bwip.toCanvas(canvas,{bcid,text:code,scale:3,height:12,includetext:el.type==='barcode'&&el.includeTextUnderBarcode!==false,
    textxalign:'center',padding:el.type==='qrcode'?12:10,backgroundcolor:'FFFFFF',...(el.type==='qrcode'?{eclevel:el.qrErrorCorrection||'M'}:{})});
  return canvas;
}
