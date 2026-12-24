import {labelDrawingSvg} from '../export/labelDrawing.ts';

/** Strengthen fine CAD strokes only in UI thumbnails; preserve the original and output geometry. */
export function displayPreview(svg:string, isDxf:boolean):string {
  let source=svg;
  if(isDxf)try{source=labelDrawingSvg(svg,0,0.65,57,20)}catch{/* retain original if no valid viewBox */}
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
}
