import {displayPreview} from '../../services/cad/displayPreview.ts';
import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  Layers, 
  Check, 
  AlertCircle, 
  FileText, 
  CheckCircle2, 
  ArrowRight,
  FileCheck,
  RotateCw,
  Sliders,
  FileQuestion
} from 'lucide-react';
import { Piece, LabelTemplate, CadLayer } from '../../types/index.ts';
import { planRecognizer } from '../../services/cad/universalRecognizer.ts';
import { DetectionResult, NormalizedDrawing } from '../../services/cad/types.ts';
import {CropDrawingModal} from '../editor/CropDrawingModal.tsx';
import {svgToPreviewDataUrl} from '../../services/cad/adapters/dxfAdapter.ts';
import { getNativeStatus, isSolidWorksFile, type NativeStatus } from '../../services/solidWorksConnector.ts';
import { useScrollLock } from '../../services/scrollLock.ts';

interface NewPieceModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: LabelTemplate[];
  onPieceCreated: (piece: Piece, targetTemplateId?: string) => Promise<void>;
}

export const NewPieceModal: React.FC<NewPieceModalProps> = ({
  isOpen,
  onClose,
  templates,
  onPieceCreated
}) => {
  useScrollLock(isOpen);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadSequence = useRef(0);

  const [cropOpen,setCropOpen]=useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [references,setReferences]=useState<File[]>([]);
  const [nativeStatus,setNativeStatus]=useState<NativeStatus|null>(null);
  const [checkingConnector,setCheckingConnector]=useState(false);
  const referenceInput=useRef<HTMLInputElement>(null);
  async function checkConnector(){
    setCheckingConnector(true);
    try{setNativeStatus(await getNativeStatus());}finally{setCheckingConnector(false);}
  }
  useEffect(()=>{if(isOpen)void checkConnector();},[isOpen]);
  const [code, setCode] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [material, setMaterial] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>((templates.find(t => t.isDefault) || templates[0])?.id || '');
  const [notes, setNotes] = useState<string>('');

  // Universal recognition state
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [detectionResult, setDetectionResult] = useState<DetectionResult | null>(null);
  const [normalizedDrawing, setNormalizedDrawing] = useState<NormalizedDrawing | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Manual adjustments
  const [activeCadLayers, setActiveCadLayers] = useState<CadLayer[]>([]);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [threshold, setThreshold] = useState<number>(140);







const handleFileDropOrSelect = async (selectedFile: File, refs:File[] = []) => {
  const requestId = ++uploadSequence.current;
  setFile(selectedFile);
  setReferences(refs);
  setErrorMessage(null);
  setDetectionResult(null);
  setNormalizedDrawing(null);
  setActiveCadLayers([]);
  setIsProcessing(true);

  const fileNameWithoutExtension = selectedFile.name.replace(/\.[^.]+$/, '');

  setCode(fileNameWithoutExtension.toUpperCase());
  setName(fileNameWithoutExtension);
  setPdfPage(1);

  try {
    const { detection, drawing } =
      await planRecognizer.recognizeAndProcess(
        selectedFile,
        selectedFile.name,
        {
          pdfPageNumber: 1,
          threshold, solidWorksReferences:refs
        }
      );

    if (requestId !== uploadSequence.current) return;
    if (!drawing.rawSvg || !drawing.rawSvg.includes("<svg")) throw new Error("No se extrajo un dibujo válido del archivo.");
    setDetectionResult(detection);
    setNormalizedDrawing(drawing);
    setCode(drawing.autoCode);
    setName(drawing.autoName);
    setActiveCadLayers(drawing.layers || []);

  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : 'No se pudo procesar el archivo.';

    if (requestId !== uploadSequence.current) return;
    setErrorMessage(message);
    setNormalizedDrawing(null);
    setDetectionResult(null);
  } finally {
    if (requestId === uploadSequence.current) setIsProcessing(false);
  }
};











  const handleToggleLayer = async (layerName: string) => {
    if (!file || !normalizedDrawing) return;
    const requestId = ++uploadSequence.current;
    setIsProcessing(true);
    setErrorMessage(null);
    const updated = activeCadLayers.map((l) =>
      l.name === layerName ? { ...l, visible: !l.visible } : l
    );
    setActiveCadLayers(updated);

    const activeMap: Record<string, boolean> = {};
    updated.forEach((l) => { activeMap[l.name] = l.visible; });

    try {
      const { drawing } = await planRecognizer.recognizeAndProcess(file, file.name, {
        activeLayers: activeMap, solidWorksReferences:references
      });
      if (requestId === uploadSequence.current) {setNormalizedDrawing(drawing);setActiveCadLayers(drawing.layers||[]);}
    } catch (e) {
      if (requestId === uploadSequence.current) {setErrorMessage(e instanceof Error ? e.message : String(e));setActiveCadLayers(normalizedDrawing.layers||[]);}
    } finally {
      if (requestId === uploadSequence.current) setIsProcessing(false);
    }
  };

  const handlePdfPageChange = async (newPage: number) => {
    if (!file) return;
    const requestId = ++uploadSequence.current;
    setErrorMessage(null);
    setPdfPage(newPage);
    setIsProcessing(true);
    try {
      const { drawing } = await planRecognizer.recognizeAndProcess(file, file.name, {
        pdfPageNumber: newPage,
        threshold, solidWorksReferences:references
      });
      if (requestId === uploadSequence.current) setNormalizedDrawing(drawing);
    } catch (err: any) {
      if (requestId === uploadSequence.current) setErrorMessage(err.message);
    } finally {
      if (requestId === uploadSequence.current) setIsProcessing(false);
    }
  };

  const handleThresholdChange = async (newVal: number) => {
    setErrorMessage(null);
    setThreshold(newVal);
    if (!file) return;
    const requestId = ++uploadSequence.current;
    setIsProcessing(true);
    try {
      const { drawing } = await planRecognizer.recognizeAndProcess(file, file.name, {
        threshold: newVal,
        pdfPageNumber: pdfPage, solidWorksReferences:references, meshView:normalizedDrawing?.meshView, solidWorksRaster:normalizedDrawing?.solidWorksRaster
      });
      if (requestId === uploadSequence.current) setNormalizedDrawing(drawing);
    } catch (e) {
      if (requestId === uploadSequence.current) setErrorMessage(e instanceof Error ? e.message : String(e));
    } finally {
      if (requestId === uploadSequence.current) setIsProcessing(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing || errorMessage || !code.trim() || !normalizedDrawing || !normalizedDrawing.rawSvg) return;

    const piece = planRecognizer.convertNormalizedToPiece(
      {
        ...normalizedDrawing,
        autoCode: code.trim(),
        autoName: name.trim()
      },
      selectedTemplateId,
      notes
    );

    piece.material = material;
    setIsProcessing(true);
    try { await onPieceCreated(piece, selectedTemplateId); onClose(); } catch { setErrorMessage("No se pudo guardar la pieza. Revisá el almacenamiento."); } finally { setIsProcessing(false); }
  };

  if (!isOpen) return null;

  return (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="import-modal bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="modal-heading px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <FileCheck className="w-5 h-5" />
              <span>Cargar pieza</span>
            </h2>
            <p className="text-xs text-neutral-500">
              Seleccioná el archivo y revisá la vista antes de crear la etiqueta.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleCreate} className="p-6 space-y-5 overflow-y-auto flex-1">
          
          {/* Universal Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.[0]) {
                handleFileDropOrSelect(e.dataTransfer.files[0]);
              }
            }}
            className={`import-dropzone border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
              file
                ? 'border-neutral-400 dark:border-neutral-600 bg-neutral-50/50 dark:bg-neutral-950/50'
                : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-500 bg-neutral-50 dark:bg-neutral-950'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileDropOrSelect(e.target.files[0]);e.target.value="";
              }}
              className="hidden"
            />
            <div className="upload-symbol flex items-center justify-center mx-auto mb-3">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {file ? file.name : 'Arrastrá un plano o hacé clic para buscarlo'}
            </div>
            <div className="text-[11px] text-neutral-400 mt-1">
              DXF, SVG, PDF, imágenes, STL, OBJ, STEP, IGES y BREP. DWG y SolidWorks con conector local.
            </div>
          </div>

          {/* Local conversion status and references */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${nativeStatus?.online?'bg-emerald-500':'bg-amber-500'}`}/> {nativeStatus?.online?'Conector Windows conectado':'Conector Windows no detectado'}</span>
              <button type="button" disabled={checkingConnector} onClick={checkConnector} className="text-blue-600 dark:text-blue-400 font-semibold">{checkingConnector?'Comprobando…':'Comprobar conexión'}</button>
            </div>
            {nativeStatus?.online ? <div className="flex flex-wrap gap-x-4 gap-y-1 text-neutral-500">
              <span>SolidWorks: {nativeStatus.solidWorksInstalled?'detectado':'no disponible'}</span>
              <span>DWG / ODA: {nativeStatus.odaInstalled===undefined?'actualizar conector':nativeStatus.odaInstalled?'detectado':'no disponible'}</span>
              {nativeStatus.version?.split('.')[0]!=='3'&&<span className="text-amber-600">Actualizá el conector a la versión 3.</span>}
            </div>:<p className="text-neutral-500">Para SLDPRT, SLDASM, SLDDRW y DWG, iniciá el conector local en la PC de la fábrica. Los demás formatos funcionan sin él.</p>}
            {file&&isSolidWorksFile(file.name)&&<div className="border-t border-neutral-200 dark:border-neutral-800 pt-2 flex flex-wrap gap-2 items-center">
              <input ref={referenceInput} type="file" accept=".sldprt,.sldasm,.slddrw" multiple hidden onChange={e=>{const refs=Array.from(e.target.files||[]).filter(f=>f.name.toLowerCase()!==file.name.toLowerCase());e.target.value='';void handleFileDropOrSelect(file,refs);}}/>
              <button type="button" disabled={isProcessing} onClick={()=>referenceInput.current?.click()} className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 font-semibold">Adjuntar referencias</button>
              <span className="text-neutral-500">{references.length?references.length+' archivos asociados':'Documentos vinculados, si el archivo los necesita.'}</span>
              {references.length>0&&<button type="button" disabled={isProcessing} onClick={()=>handleFileDropOrSelect(file)} className="text-blue-600">Quitar</button>}
            </div>}
          </div>
          {/* Processing Indicator */}
          {isProcessing && (
            <div className="p-3 bg-neutral-100 dark:bg-neutral-800 rounded-lg text-xs font-mono text-neutral-600 dark:text-neutral-400 flex items-center gap-2">
              <div className="w-3.5 h-3.5 border-2 border-neutral-600 border-t-transparent rounded-full animate-spin" />
              <span>{file&&isSolidWorksFile(file.name)?"Abriendo y convirtiendo en SolidWorks…":"Preparando la vista de la pieza…"}</span>
            </div>
          )}

          {/* Error / Diagnostic message */}
          {errorMessage && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/50 rounded-lg border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Atención en el archivo</span>
              </div>
              <p>{errorMessage}</p>
              {file&&<button type="button" className="px-3 py-2 rounded-lg bg-amber-100 dark:bg-amber-900 font-semibold" onClick={()=>handleFileDropOrSelect(file,references)} disabled={isProcessing}>Reintentar archivo</button>}
            </div>
          )}

          {/* Detected Format & Normalized Drawing Preview */}
          {normalizedDrawing && (
            <div className="space-y-4 border-t border-neutral-200 dark:border-neutral-800 pt-4">
              
              {/* Detection Result Badge Banner */}
              {detectionResult && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-neutral-100 dark:bg-neutral-800/80 rounded-lg text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold uppercase text-neutral-900 dark:text-neutral-100">
                      {detectionResult.detectedFormat}
                    </span>
                    <span className="text-neutral-500">· {detectionResult.signatureDesc}</span>
                  </div>

                  {detectionResult.isExtensionMismatch && (
                    <span className="text-[10px] bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100 px-2 py-0.5 rounded font-sans">
                      Extensión corregida
                    </span>
                  )}
                </div>
              )}

              {/* Split: Geometry Preview & Format-Specific Adjusters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* SVG Geometry Preview */}
                <div>
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5">
                    Vista de la pieza
                  </span>
                  <div className="drawing-card-preview h-44 rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 flex items-center justify-center">
                    <img
                      className="w-full h-full flex items-center justify-center text-neutral-950 dark:text-neutral-50 [&>svg]:w-full [&>svg]:h-full"
                      src={displayPreview(normalizedDrawing.rawSvg,!!normalizedDrawing.sourceDxf)} alt="Vista de pieza" data-piece-preview="true" />
                  </div>
                  <button type="button" onClick={()=>setCropOpen(true)} disabled={isProcessing} className="w-full mt-2 rounded-lg border border-blue-300 text-blue-600 dark:text-blue-400 px-3 py-2 text-xs font-semibold">Recortar vista de la pieza</button>
                  <div className="text-[10px] font-mono text-neutral-400 mt-1 flex justify-between">
                    <span>{Math.round(normalizedDrawing.bounds.width)} × {Math.round(normalizedDrawing.bounds.height)} {normalizedDrawing.sourceDxf ? "u. CAD" : normalizedDrawing.sourceImageDataUrl ? "px" : "u."}</span>
                    {normalizedDrawing.holeCount !== undefined && (
                      <span>{normalizedDrawing.holeCount} orificio(s) detectado(s)</span>
                    )}
                  </div>
                </div>

                {/* Format Specific Manual Fine-tuning */}
                <div className="space-y-3">
                  
                  {/* DXF Layer Selector */}
                  {normalizedDrawing.sourceDxf && (
                    <div>
                      <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                        Capas CAD ({activeCadLayers.length})
                      </span>
                      <div className="h-40 overflow-y-auto space-y-1 p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50 text-xs">
                        {activeCadLayers.map((l) => (
                          <label
                            key={l.name}
                            className="flex items-center justify-between p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <input
                                type="checkbox"
                                checked={l.visible}
                                onChange={() => handleToggleLayer(l.name)}
                                className="rounded border-neutral-300"
                              />
                              <span className="font-mono truncate">{l.name}</span>
                            </div>
                            {l.isDimensionOrText && (
                              <span className="text-[9px] px-1 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded">
                                Cota
                              </span>
                            )}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {file&&/\.sld(prt|asm)$/i.test(file.name)&&nativeStatus?.version?.startsWith('3.')&&<label className="block text-xs space-y-1">
                    <span className="font-semibold">Representación</span>
                    <select value={normalizedDrawing.solidWorksRaster?'raster':'model'} disabled={isProcessing} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-2" onChange={async e=>{
                      const raster=e.target.value==='raster',requestId=++uploadSequence.current; setIsProcessing(true);setErrorMessage(null);
                      try{const {drawing}=await planRecognizer.recognizeAndProcess(file,file.name,{solidWorksRaster:raster,solidWorksReferences:references,threshold});if(requestId===uploadSequence.current)setNormalizedDrawing(drawing)}
                      catch(err){if(requestId===uploadSequence.current)setErrorMessage(err instanceof Error?err.message:'No se pudo cambiar la vista.')}
                      finally{if(requestId===uploadSequence.current)setIsProcessing(false)}
                    }}><option value="model">Silueta del modelo</option><option value="raster">Imagen de SolidWorks</option></select>
                  </label>}
                  {normalizedDrawing.meshView && <label className="block space-y-1 text-xs"><span className="font-semibold">Vista del modelo 3D</span>
                    <select className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-2"
                      disabled={isProcessing} value={normalizedDrawing.meshView}
                      onChange={async e=>{if(!file)return;const requestId=++uploadSequence.current;setIsProcessing(true);setErrorMessage(null);try{
                        const {drawing}=await planRecognizer.recognizeAndProcess(file,file.name,{meshView:e.target.value as import('../../services/cad/meshGeometry.ts').MeshView, solidWorksReferences:references});
                        if(requestId===uploadSequence.current)setNormalizedDrawing(drawing);
                      }catch(err){if(requestId===uploadSequence.current)setErrorMessage(err instanceof Error?err.message:'Vista no disponible');}finally{if(requestId===uploadSequence.current)setIsProcessing(false);}}}>
                      <option value="isometric">Isométrica</option><option value="front">Frontal</option><option value="top">Superior</option><option value="right">Lateral</option>
                    </select>
                  </label>}
                  {/* PDF Page Selector */}
                  {normalizedDrawing.pdfMetadata && (
                    <div className="space-y-2 text-xs">
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                        Selector de Página PDF ({normalizedDrawing.pdfMetadata.pageCount} páginas)
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={pdfPage}
                          onChange={(e) => handlePdfPageChange(Number(e.target.value))}
                          className="px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono text-xs"
                        >
                          {[...Array(normalizedDrawing.pdfMetadata.pageCount)].map((_, i) => (
                            <option key={i + 1} value={i + 1}>
                              Página {i + 1}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Image / Raster Threshold Slider */}
                  {(normalizedDrawing.imageMetadata || normalizedDrawing.pdfMetadata) && (
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                          Umbral de Blanco y Negro Térmico
                        </span>
                        <span className="font-mono text-neutral-500">{threshold}/255</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="220"
                        value={threshold}
                        disabled={isProcessing}
                        onChange={(e) => setThreshold(Number(e.target.value))}
                        onPointerUp={() => handleThresholdChange(threshold)}
                        onKeyUp={() => handleThresholdChange(threshold)}
                        className="w-full"
                      />
                      <span className="text-[10px] text-neutral-400 block">
                        Regula la nitidez de las líneas para el cabezal Zebra.
                      </span>
                    </div>
                  )}

                  {/* Warnings or notices */}
                  {normalizedDrawing.warnings.length > 0 && (
                    <div className="p-2.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-400 space-y-1">
                      {normalizedDrawing.warnings.map((w, idx) => (
                        <div key={idx}>• {w}</div>
                      ))}
                    </div>
                  )}

                </div>

              </div>

            </div>
          )}

          {/* Piece Metadata Inputs */}
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Parámetros de Identificación de la Etiqueta
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Código de Pieza (Detectado automáticamente)
                </span>
                <input
                  type="text"
                  required
                  placeholder="Ej: BRD-150-SS316"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Descripción Comercial / Nombre
                </span>
                <input
                  type="text"
                  placeholder="Ej: Brida Ciega ANSI 150"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Material de Pieza
                </span>
                <input
                  type="text"
                  placeholder="Ej: Acero Inox AISI 316L"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Plantilla de Rotulado Zebra
                </span>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.widthMm}×{t.heightMm} mm)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!code.trim() || !normalizedDrawing || isProcessing || !!errorMessage}
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors shadow-xs disabled:opacity-50"
            >
              <span>Generar Etiqueta & Editar</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>

      </div>
      {cropOpen&&normalizedDrawing&&<CropDrawingModal source={normalizedDrawing.sourceSvg||normalizedDrawing.rawSvg} initialRegion={normalizedDrawing.cropRegion} onClose={()=>setCropOpen(false)} onApply={async(svg,region,w,h)=>{
        const previewDataUrl=await svgToPreviewDataUrl(svg);
        setNormalizedDrawing(old=>old?{...old,sourceSvg:old.sourceSvg||old.rawSvg,rawSvg:svg,cropRegion:region,previewDataUrl,bounds:{minX:0,minY:0,maxX:w,maxY:h,width:w,height:h}}:old);setCropOpen(false);
      }}/>}
    </div>
  );
};
