import { renderLabelToCanvas } from '../export/pdfExport.ts';
import { LabelTemplate, Piece, LabelDpi, LabelElement } from '../../types/index.ts';

export function mmToDots(mm: number, dpi: LabelDpi): number {
  switch (dpi) {
    case 203:
      return Math.round(mm * 8.0);
    case 300:
      return Math.round(mm * 11.811);
    case 600:
      return Math.round(mm * 23.622);
    default:
      return Math.round(mm * 8.0);
  }
}

export function dotsToMm(dots: number, dpi: LabelDpi): number {
  switch (dpi) {
    case 203:
      return dots / 8.0;
    case 300:
      return dots / 11.811;
    case 600:
      return dots / 23.622;
    default:
      return dots / 8.0;
  }
}

/**
 * Converts an SVG string or image to ZPL Graphic Field ASCII (^GFA)
 */
export async function convertSvgToZplGfa(
  svgString: string,
  widthDots: number,
  heightDots: number,
  strokeWidth: number = 2,
  invert: boolean = false
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(8, widthDots);
  canvas.height = Math.max(8, heightDots);

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background white
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Render SVG onto canvas
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      // Draw preserving aspect ratio inside box
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height) * 0.94;
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (canvas.width - drawW) / 2;
      const offsetY = (canvas.height - drawH) / 2;

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      URL.revokeObjectURL(url);
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  });

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  const widthBytes = Math.ceil(canvas.width / 8);
  const totalBytes = widthBytes * canvas.height;

  let hexResult = '';

  for (let y = 0; y < canvas.height; y++) {
    for (let byteIdx = 0; byteIdx < widthBytes; byteIdx++) {
      let byteVal = 0;
      for (let bit = 0; bit < 8; bit++) {
        const x = byteIdx * 8 + bit;
        if (x < canvas.width) {
          const pixelIdx = (y * canvas.width + x) * 4;
          // Monochrome threshold
          const r = data[pixelIdx];
          const g = data[pixelIdx + 1];
          const b = data[pixelIdx + 2];
          const gray = 0.299 * r + 0.587 * g + 0.114 * b;

          const isBlack = gray < 160;
          const bitVal = invert ? (isBlack ? 0 : 1) : (isBlack ? 1 : 0);

          if (bitVal === 1) {
            byteVal |= 1 << (7 - bit);
          }
        }
      }
      hexResult += byteVal.toString(16).padStart(2, '0').toUpperCase();
    }
  }

  return `^GFA,${totalBytes},${totalBytes},${widthBytes},${hexResult}`;
}

export interface ZplGenerationOptions {
  copies?: number;
  darkness?: number; // 0-30
  printSpeed?: number; // 2-6
  overridePiece?: Partial<Piece>;
}

export async function generateZpl(
  template: LabelTemplate,
  piece: Piece,
  options: ZplGenerationOptions = {}
): Promise<string> {
  const dpi=template.dpi||203;
  const copies=Math.max(1,Math.min(9999,Math.floor(options.copies||1)));
  const width=mmToDots(template.widthMm,dpi), height=mmToDots(template.heightMm,dpi);
  const render=await renderLabelToCanvas(template,{...piece,...options.overridePiece},(dpi===203?8: dpi/25.4)/3.7795);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo generar la etiqueta.');
  ctx.drawImage(render,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height).data;
  const bytesPerRow=Math.ceil(width/8), total=bytesPerRow*height;
  const rows:string[]=[];
  for(let y=0;y<height;y++){let row='';for(let b=0;b<bytesPerRow;b++){let value=0;for(let bit=0;bit<8;bit++){const x=b*8+bit,i=(y*width+x)*4;if(x<width && (pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114)<160)value|=1<<(7-bit);}row+=value.toString(16).padStart(2,'0').toUpperCase();}rows.push(row);}
  return ['^XA',`^PW${width}`,`^LL${height}`,'^LS0',`~SD${Math.max(0,Math.min(30,options.darkness??20))}`,`^PR${Math.max(2,Math.min(6,options.printSpeed??4))}`,`^FO0,0^GFA,${total},${total},${bytesPerRow},${rows.join('')}^FS`,`^PQ${copies},0,1,N`,'^XZ'].join('\n');
}
