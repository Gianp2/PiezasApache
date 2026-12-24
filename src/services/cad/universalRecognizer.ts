import { FormatAdapter, DetectionResult, NormalizedDrawing, AdapterOptions } from './types.ts';
import { detectFileFormat } from './universalDetector.ts';
import { DxfAdapter } from './adapters/dxfAdapter.ts';
import { SvgAdapter } from './adapters/svgAdapter.ts';
import { ImageAdapter } from './adapters/imageAdapter.ts';
import { MeshAdapter } from './adapters/meshAdapter.ts';
import { DwgAdapter } from './adapters/dwgAdapter.ts';
import { Piece } from '../../types/index.ts';
import { requestSolidWorksConversion, NATIVE_MAX_BYTES } from '../solidWorksConnector.ts';

export class UniversalPlanRecognizer {
  private adapters: FormatAdapter[] = [];

  constructor() {
    // Register standard adapters
    this.registerAdapter(new DxfAdapter());
    this.registerAdapter(new SvgAdapter());
    this.registerAdapter(new ImageAdapter());
    this.registerAdapter(new DwgAdapter());
    this.registerAdapter(new MeshAdapter());
  }

  registerAdapter(adapter: FormatAdapter) {
    this.adapters.push(adapter);
  }

  /**
   * Recognizes and processes any uploaded CAD drawing, vector, PDF, or image
   * without needing the user to specify the format.
   */
  async recognizeAndProcess(
    file: File | Blob,
    fileName: string = '',
    options?: AdapterOptions
  ): Promise<{ detection: DetectionResult; drawing: NormalizedDrawing }> {
    const finalName = fileName || (file instanceof File ? file.name : 'PLANO');
    if (!file.size) throw new Error('El archivo está vacío.');
    if (file.size > NATIVE_MAX_BYTES) throw new Error('El archivo supera 100 MB. Exportá una vista individual.');
    const detection = await detectFileFormat(file, finalName);
    if (['sldprt', 'sldasm', 'slddrw'].includes(detection.detectedFormat)) {
      const nativeFile = file instanceof File && file.name === finalName ? file : new File([file], finalName);
      let result = await requestSolidWorksConversion(nativeFile, options?.solidWorksReferences, options?.solidWorksRaster);
      const process = async () => {
        const actual = await detectFileFormat(result.file, result.file.name);
        if (actual.detectedFormat !== result.format) throw new Error('La exportación del conector no coincide con el formato esperado.');
        return result.format === 'step'
          ? await new MeshAdapter().processFormat(result.file, result.file.name, 'step', options)
          : result.format === 'pdf'
            ? await new (await import('./adapters/pdfAdapter.ts')).PdfAdapter().process(result.file, result.file.name, options)
            : await new ImageAdapter().process(result.file, result.file.name, options);
      };
      let drawing:NormalizedDrawing;
      try { drawing=await process(); }
      catch(error) {
        if(result.format!=='step'||options?.meshView||options?.solidWorksRaster)throw error;
        result=await requestSolidWorksConversion(nativeFile,options?.solidWorksReferences,true);
        if(result.format!=='png')throw error;
        drawing=await process();
        drawing.warnings.push('La malla STEP no pudo procesarse; se utilizó la imagen real alternativa de SolidWorks.');
      }
      drawing.solidWorksRaster=result.format==='png';
      drawing.warnings.push(...result.warnings);
      drawing.format = detection.detectedFormat;
      drawing.originalFileName = finalName;
      drawing.fileSizeBytes = file.size;
      drawing.autoCode = cleanPieceCode(finalName);
      drawing.autoName = finalName.replace(/\.[^.]+$/, '');
      drawing.warnings.push('Vista real exportada desde SolidWorks. Confirmá la pieza y la vista antes de imprimir.');
      return { detection, drawing };
    }
    if (detection.detectedFormat === 'unknown') {
      throw new Error(
        `Formato no reconocido para "${finalName}". Admite DXF, DWG, SVG, PDF, PNG, JPG, BMP, WebP, GIF, STL, OBJ, STEP, IGES, BREP y archivos SolidWorks con conector.`
      );
    }

    // 2. Locate corresponding adapter
    const adapter = detection.detectedFormat==='pdf' ? new (await import('./adapters/pdfAdapter.ts')).PdfAdapter() : this.adapters.find((a) => a.supports(detection));
    if (!adapter) {
      throw new Error(
        `No se encontró un adaptador adecuado para el formato detectado: ${detection.detectedFormat.toUpperCase()}`
      );
    }

    // 3. Process geometry with selected adapter
    const drawing = adapter instanceof MeshAdapter ? await adapter.processFormat(file, finalName, detection.detectedFormat, options) : await adapter.process(file, finalName, options);

    drawing.format = detection.detectedFormat;
    drawing.autoCode = cleanPieceCode(finalName);
    // If extension was mismatched, attach warning
    if (detection.isExtensionMismatch && detection.extensionFromFileName) {
      drawing.warnings.push(
        `El archivo tiene extensión .${detection.extensionFromFileName}, pero su contenido real es ${detection.detectedFormat.toUpperCase()}. Se ha procesado según su formato real verificado.`
      );
    }

    return { detection, drawing };
  }

  /**
   * Helper to convert a NormalizedDrawing into a persistent Piece for the library and editor
   */
  convertNormalizedToPiece(
    normalized: NormalizedDrawing,
    templateId: string = 'tpl-57x20-apache',
    customNotes?: string
  ): Piece {
    return {
      id: `piece-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      code: normalized.autoCode,
      name: normalized.autoName,
      material: '',
      originalFileName: normalized.originalFileName,
      fileType: normalized.format as any,
      fileSize: normalized.fileSizeBytes,
      createdAt: Date.now(),
      templateId,
      printCount: 0,
      notes: customNotes || normalized.warnings.join(' · '),
      rawSvg: normalized.rawSvg,
      sourceDxf: normalized.sourceDxf,
      sourceSvg: normalized.sourceSvg,
      cropRegion: normalized.cropRegion,
      sourceImageDataUrl: normalized.sourceImageDataUrl,
      previewDataUrl: normalized.previewDataUrl,
      bounds: normalized.bounds,
      layers: normalized.layers,
      rotation: 0,
      strokeWidth: 2
    };
  }
}

// Global Singleton Instance
export const planRecognizer = new UniversalPlanRecognizer();

export function cleanPieceCode(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/\s*\(\d+\)$/, '').replace(/[-_]rev[a-z0-9]*$/i, '').trim().replace(/[\s_]+/g, '-').toUpperCase();
}
