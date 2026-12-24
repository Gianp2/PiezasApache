import { labelDrawingSvg, barcodeCanvas } from './labelDrawing.ts';
import { jsPDF } from 'jspdf';
import { LabelTemplate, Piece, LabelElement } from '../../types/index.ts';

/**
 * Generates an offscreen Canvas representing the label at high DPI for PDF or PNG export
 */
export async function renderLabelToCanvas(
  template: LabelTemplate,
  piece: Piece,
  scaleFactor: number = 3.5 // high resolution for crisp print
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const widthPx = Math.round(template.widthMm * 3.7795 * scaleFactor);
  const heightPx = Math.round(template.heightMm * 3.7795 * scaleFactor);

  canvas.width = widthPx;
  canvas.height = heightPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Background white
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Conversion helper: mm to canvas pixels
  const mmToPx = (mm: number) => mm * 3.7795 * scaleFactor;

  // Render elements sorted by zIndex
  const sortedElements = [...template.elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  for (const el of sortedElements) {
    if (el.visible === false) continue;

    const x = mmToPx(el.xMm);
    const y = mmToPx(el.yMm);
    const w = mmToPx(el.widthMm);
    const h = mmToPx(el.heightMm);

    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.textAlign=el.textAlign||"left";
    const tx=el.textAlign==="center"?x+w/2:el.textAlign==="right"?x+w:x;

    switch (el.type) {
      case 'code': {
        const textVal = (el.prefix || '') + (piece.code || 'PIEZA-000') + (el.suffix || '');
        const fontPt = el.fontSizePt || 14;
        const fontPx = fontPt * 1.333 * scaleFactor;
        ctx.font = `${el.fontWeight === 'bold' ? 'bold ' : ''}${fontPx}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#000000';
        ctx.textBaseline = 'top';
        ctx.fillText(textVal, tx, y, w);
        break;
      }

      case 'name': {
        const textVal = (el.prefix || '') + (piece.name || piece.code || '') + (el.suffix || '');
        const fontPt = el.fontSizePt || 8.5;
        const fontPx = fontPt * 1.333 * scaleFactor;
        ctx.font = `${el.fontWeight === 'bold' ? '600 ' : '400 '}${fontPx}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#111111';
        ctx.textBaseline = 'top';
        ctx.fillText(textVal, tx, y, w);
        break;
      }

      case 'custom_text': {
        const textVal = el.customText || '';
        const fontPt = el.fontSizePt || 7.5;
        const fontPx = fontPt * 1.333 * scaleFactor;
        ctx.font = `${el.fontWeight === 'bold' ? 'bold ' : 'normal '}${fontPx}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#000000';
        ctx.textBaseline = 'top';
        ctx.fillText(textVal, tx, y, w);
        break;
      }

      case 'date': {
        const d = new Date();
        const dateStr = (el.prefix || '') + `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}` + (el.suffix || '');
        const fontPt = el.fontSizePt || 7.5;
        const fontPx = fontPt * 1.333 * scaleFactor;
        ctx.font = `${fontPx}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#333333';
        ctx.textBaseline = 'top';
        ctx.fillText(dateStr, tx, y, w);
        break;
      }

      case 'quantity': {
        const textVal = el.customText || el.prefix || 'CANT: 1 UDS';
        const fontPt = el.fontSizePt || 8;
        const fontPx = fontPt * 1.333 * scaleFactor;
        ctx.font = `${el.fontWeight === 'bold' ? 'bold ' : '500 '}${fontPx}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#000000';
        ctx.textBaseline = 'top';
        ctx.fillText(textVal, tx, y, w);
        break;
      }

      case 'line': {
        const thickness = mmToPx(el.borderWidthMm || 0.4);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(x, y + h / 2);
        ctx.lineTo(x + w, y + h / 2);
        ctx.stroke();
        break;
      }

      case 'rect_box': {
        const thickness = mmToPx(el.borderWidthMm || 0.4);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = thickness;
        ctx.strokeRect(x, y, w, h);
        break;
      }

      case 'drawing': {
        if (piece.rawSvg) {
          await drawSvgToContext(ctx, labelDrawingSvg(piece.rawSvg, el.rotation,el.strokeWidthMm,el.widthMm,el.heightMm), x, y, w, h, el.invertColors || false);
        }
        break;
      }

      case 'barcode':
      case 'qrcode': {
        const symbol = await barcodeCanvas(el,piece.code);
        const ratio = Math.min(w/symbol.width,h/symbol.height);
        const sw = symbol.width*ratio, sh=symbol.height*ratio;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(symbol,x+(w-sw)/2,y+(h-sh)/2,sw,sh);
        break;
      }
    }

    ctx.restore();
  }

  return canvas;
}

function drawSvgToContext(
  ctx: CanvasRenderingContext2D,
  svgString: string,
  x: number,
  y: number,
  w: number,
  h: number,
  invert: boolean
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Add black stroke styling
    const styledSvg = svgString.includes('stroke=')
      ? svgString
      : svgString.replace('<svg', '<svg stroke="#000000" fill="none"');

    const blob = new Blob([styledSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      const scale = Math.min(w / img.width, h / img.height) * 0.96;
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = x + (w - drawW) / 2;
      const offsetY = y + (h - drawH) / 2;

      if (invert) {
        ctx.filter = 'invert(1)';
      }
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      if (invert) {
        ctx.filter = 'none';
      }
      URL.revokeObjectURL(url);
      resolve();
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo renderizar la geometría de la pieza."));
    };

    img.src = url;
  });
}

export async function exportLabelPdf(
  template: LabelTemplate,
  piece: Piece,
  copies: number = 1
): Promise<void> {
  const orientation = template.widthMm >= template.heightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [template.widthMm, template.heightMm]
  });

  const canvas = await renderLabelToCanvas(template, piece, 4);
  const imgData = canvas.toDataURL('image/png');

  for (let i = 0; i < copies; i++) {
    if (i > 0) {
      pdf.addPage([template.widthMm, template.heightMm], orientation);
    }
    pdf.addImage(imgData, 'PNG', 0, 0, template.widthMm, template.heightMm);
  }

  pdf.save(`etiqueta_${piece.code || 'industrial'}_${template.widthMm}x${template.heightMm}mm.pdf`);
}

/**
 * Exports a batch of multiple pieces as a single multipage PDF
 */
export async function exportBatchPdf(
  template: LabelTemplate,
  pieces: Piece[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  if (pieces.length === 0) return;

  const orientation = template.widthMm >= template.heightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [template.widthMm, template.heightMm]
  });

  for (let i = 0; i < pieces.length; i++) {
    if (i > 0) {
      pdf.addPage([template.widthMm, template.heightMm], orientation);
    }

    const p = pieces[i];
    const canvas = await renderLabelToCanvas(template, p, 3.5);
    const imgData = canvas.toDataURL('image/png');

    pdf.addImage(imgData, 'PNG', 0, 0, template.widthMm, template.heightMm);

    if (onProgress) {
      onProgress(i + 1, pieces.length);
    }
  }

  pdf.save(`lote_etiquetas_${pieces.length}_piezas_${template.widthMm}x${template.heightMm}mm.pdf`);
}

/**
 * Downloads a high resolution PNG of the label
 */
export async function downloadLabelPng(
  template: LabelTemplate,
  piece: Piece,
  fileName?: string
): Promise<void> {
  const canvas = await renderLabelToCanvas(template, piece, 4);
  const link = document.createElement('a');
  link.download = fileName || `etiqueta_${piece.code || 'industrial'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
