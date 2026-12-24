import {displayPreview} from '../../services/cad/displayPreview.ts';
import React from 'react';
import { FileUp, Layers3, Printer, ArrowRight, Boxes, CheckCircle2, FileOutput, Clock, Tag, ScanLine, ChevronRight, Settings2, PenLine } from 'lucide-react';
import { Piece, PrintJob, LabelTemplate } from '../../types/index.ts';
import { ZebraStatusResult } from '../../services/zebra/zebraBrowserPrint.ts';
import { NavView } from '../layout/Header.tsx';

interface DashboardViewProps {
  pieces:Piece[];
  templates:LabelTemplate[];
  printHistory:PrintJob[];
  zebraStatus:ZebraStatusResult;
  onNavigate:(view:NavView)=>void;
  onSelectPieceForEditor:(piece:Piece)=>void;
  onQuickPrintPiece:(piece:Piece)=>void;
  onOpenNewPiece:()=>void;
}
const statusName:Record<string,string>={confirmada:'Confirmada',enviada:'En cola',descargada:'Exportada',fallida:'Fallida'};

export const DashboardView:React.FC<DashboardViewProps>=({pieces,templates,printHistory,zebraStatus,onNavigate,onSelectPieceForEditor,onQuickPrintPiece,onOpenNewPiece})=>{
  const confirmed=printHistory.filter(j=>j.status==='confirmada').reduce((sum,j)=>sum+(j.copies||1),0);
  const sent=printHistory.filter(j=>j.status==='enviada').reduce((sum,j)=>sum+(j.copies||1),0);
  const exported=printHistory.filter(j=>j.status==='descargada').reduce((sum,j)=>sum+(j.copies||1),0);
  const recent=[...pieces].sort((a,b)=>b.createdAt-a.createdAt).slice(0,5);
  const latest=recent[0];
  const defaultTemplate=templates.find(t=>t.isDefault)||templates[0];
  const status=printHistory.slice(0,4);
  const metrics=[{icon:Boxes,value:pieces.length,label:'Piezas guardadas',detail:'Biblioteca local',color:'blue'},{icon:CheckCircle2,value:confirmed,label:'Etiquetas confirmadas',detail:'Impresiones físicas',color:'green'},{icon:FileOutput,value:sent+exported,label:'Etiquetas despachadas',detail:`${sent} enviadas · ${exported} exportadas`,color:'violet'}];
  return <div className="workspace-page dashboard-page">
    <div className="workspace-intro">
      <div><h1>Área de trabajo</h1><p>Prepará, organizá e imprimí las etiquetas de tus piezas.</p></div>
      <button className="app-secondary" onClick={()=>onNavigate('library')}><Boxes size={17}/> Ver biblioteca <ChevronRight size={16}/></button>
    </div>
    <div className="dashboard-hero">
      <div className="import-hero">
        <div className="hero-content">
          <span className="hero-icon"><ScanLine size={24}/></span>
          <h2>Del plano a la etiqueta.</h2>
          <p>Elegí el archivo de la pieza y revisá la vista antes de imprimir.</p>
          <div className="hero-actions"><button className="hero-primary" onClick={onOpenNewPiece}><FileUp size={19}/> Cargar Plano <ArrowRight size={17}/></button><button className="hero-secondary" onClick={()=>onNavigate('batch')}><Layers3 size={18}/> Importar lotes</button></div>
          <span className="hero-formats">SolidWorks · DWG/DXF · STEP · PDF · Imágenes</span>
        </div>
        <div className="hero-preview" aria-label={latest?'Última pieza guardada':'Plantilla de etiqueta sin pieza'}>
          <div className="technical-sheet">
            <div className="sheet-top"><Tag size={15}/><span>{latest?'Última pieza':'Vista de etiqueta'}</span><span>{defaultTemplate?.widthMm||57} × {defaultTemplate?.heightMm||20} mm</span></div>
            <div className="technical-label">
              <strong>{latest?latest.code:'Código de pieza'}</strong>
              {latest?<img src={displayPreview(latest.rawSvg,!!latest.sourceDxf)} alt="Vista de pieza" data-piece-preview="true"/>:<div className="empty-drawing"><ScanLine size={29}/><span>Dibujo de la pieza</span></div>}
            </div>
            <div className="sheet-bottom"><span>{defaultTemplate?.dpi||203} DPI</span><span>{latest?latest.fileType.toUpperCase():'Sin archivo cargado'}</span></div>
          </div>
        </div>
      </div>
      <div className="surface equipment-card">
        <div className="section-heading"><div><h2>Equipos</h2><p>Estado de la impresión</p></div><span className="small-icon"><Printer size={20}/></span></div>
        <div className="equipment-state"><span className={`status-dot ${zebraStatus.isAvailable?'online':''}`}/><div><strong>{zebraStatus.isAvailable?'Zebra conectada':'Zebra sin conexión'}</strong><p>{zebraStatus.isAvailable?(zebraStatus.activeDevice?.name||'Impresora disponible'):'Conectá la impresora para imprimir directamente.'}</p></div></div>
        <div className="equipment-details"><div><span>Tamaño activo</span><strong>{defaultTemplate?.widthMm||57} × {defaultTemplate?.heightMm||20} mm</strong></div><div><span>Resolución</span><strong>{defaultTemplate?.dpi||203} DPI</strong></div></div>
        <button className="app-secondary w-full justify-center" onClick={()=>onNavigate('settings')}><Settings2 size={17}/> Configurar impresora</button>
      </div>
    </div>
    <div className="surface dashboard-metrics">
      {metrics.map(({icon:Icon,value,label,detail,color})=><div className="metric" key={label}><span className={'metric-icon '+color}><Icon size={22}/></span><div className="min-w-0"><span className="metric-label">{label}</span><div className="metric-number">{value.toLocaleString('es-AR')}</div><span className="metric-detail">{detail}</span></div></div>)}
    </div>
    <div className={`dashboard-lower ${status.length?'':'single'}`}>
      <section className="surface recent-panel">
        <div className="section-heading"><div><h2>Piezas recientes</h2><p>Continuá el trabajo desde tu biblioteca.</p></div><button className="text-action" onClick={()=>onNavigate('library')}>Ver todas <ArrowRight size={15}/></button></div>
        {recent.length===0?<div className="workspace-empty"><span className="empty-icon"><Boxes size={30}/></span><h3>Tu biblioteca está vacía</h3><p>Cargá tu primer plano para crear una etiqueta.</p><button className="app-secondary" onClick={onOpenNewPiece}><FileUp size={16}/> Importar primera pieza</button></div>:<div className="recent-list">{recent.map(p=><div className="recent-row" key={p.id}>
          <button className="piece-thumb" onClick={()=>onSelectPieceForEditor(p)} aria-label={'Editar '+p.code}><img data-piece-preview="true" src={displayPreview(p.rawSvg,!!p.sourceDxf)} alt="Vista de pieza"/></button>
          <div className="min-w-0 flex-1"><div className="flex gap-2 items-center"><strong className="truncate">{p.code}</strong><span className="format-badge">{p.fileType}</span></div><p className="truncate">{p.name||'Sin descripción'}{p.material?' · '+p.material:''}</p></div>
          <button className="top-icon" onClick={()=>onSelectPieceForEditor(p)} aria-label={'Editar etiqueta '+p.code} title="Editar etiqueta"><PenLine size={17}/></button><button className="top-icon" onClick={()=>onQuickPrintPiece(p)} aria-label={'Imprimir '+p.code} title="Imprimir etiqueta"><Printer size={17}/></button>
        </div>)}</div>}
      </section>
      {status.length>0&&<section className="surface activity-panel">
        <div className="section-heading"><div><h2>Actividad reciente</h2><p>Envíos y exportaciones</p></div><button className="top-icon" onClick={()=>onNavigate('history')} title="Ver historial" aria-label="Ver historial"><ArrowRight size={17}/></button></div>
        {<div className="activity-list">{status.map(job=><div className="activity-row" key={job.id}><span className="small-icon"><Printer size={17}/></span><div className="min-w-0 flex-1"><strong className="truncate block">{job.pieceCode}</strong><p>{job.copies} copia/s · {new Date(job.timestamp).toLocaleDateString('es-AR')}</p></div><span className={'job-status '+job.status}>{statusName[job.status]||job.status}</span></div>)}</div>}
      </section>}
    </div>
  </div>
};
