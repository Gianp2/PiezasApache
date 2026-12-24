import { processImageFile } from '../imageProcessor.ts';
import { FormatAdapter, DetectionResult, NormalizedDrawing, AdapterOptions } from '../types.ts';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure worker safely
try {
  if (typeof window !== 'undefined' && pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
} catch (e) {
  console.warn('PDF worker configuration fallback', e);
}

export class PdfAdapter implements FormatAdapter {
  id = 'pdf-adapter';
  supportedFormats = ['pdf' as const];

  supports(detection: DetectionResult): boolean {
    return detection.detectedFormat === 'pdf';
  }

  async process(file: File | Blob, fileName: string, options?: AdapterOptions): Promise<NormalizedDrawing> {
    const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const doc = await task.promise;
      const pageCount = doc.numPages;
      const selectedPage = Math.max(1, Math.min(pageCount, Math.floor(options?.pdfPageNumber || 1)));
      const page = await doc.getPage(selectedPage);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No se pudo renderizar el PDF.');
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PDF vacío')), 'image/png'));
      const result = await processImageFile(blob, { contrast: options?.contrast ?? 0, threshold: options?.threshold ?? 150,
        invert: options?.invert ?? false, removeMargins: options?.removeMargins ?? true, cropRect: options?.pdfCropRegion });
      return { format: 'pdf', rawSvg: result.svg, previewDataUrl: result.dataUrl, sourceImageDataUrl: result.sourceDataUrl,
        bounds: { minX: 0, minY: 0, maxX: result.width, maxY: result.height, width: result.width, height: result.height },
        pdfMetadata: { pageCount, selectedPage }, autoCode: cleanCodeFromFileName(fileName), autoName: cleanNameFromFileName(fileName),
        originalFileName: fileName, fileSizeBytes: file.size, warnings: ['PDF: confirmá la vista. Si hay cotas o varias vistas, recortá la pieza en el editor.'] };
    } finally { await task.destroy(); }
  }
}

function cleanCodeFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '');
  return base
    .replace(/[\s_]+/g, '-')
    .replace(/[-_]rev[a-z0-9]*/i, '')
    .toUpperCase();
}

function cleanNameFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '');
  return base.replace(/[_-]+/g, ' ');
}
