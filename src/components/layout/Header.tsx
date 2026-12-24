import React, {useState,useEffect} from 'react';
import { Tag, LayoutDashboard, PenTool, Boxes, LayoutTemplate, Layers3, History, Printer, Plus, Moon, Sun, Menu, X, ChevronRight, PanelTop } from 'lucide-react';
import { ZebraStatusResult } from '../../services/zebra/zebraBrowserPrint.ts';
import { useScrollLock } from '../../services/scrollLock.ts';

export type NavView='dashboard'|'editor'|'library'|'templates'|'batch'|'history'|'settings';
interface HeaderProps {
  currentView:NavView;
  onNavigate:(view:NavView)=>void;
  zebraStatus:ZebraStatusResult;
  onOpenNewPiece:()=>void;
  isDarkMode:boolean;
  onToggleDarkMode:()=>void;
}

const NAV=[
  {view:'dashboard',label:'Inicio',icon:LayoutDashboard},
  {view:'library',label:'Piezas',icon:Boxes},
  {view:'editor',label:'Editor de etiquetas',icon:PenTool},
  {view:'batch',label:'Importar lotes',icon:Layers3},
  {view:'templates',label:'Plantillas',icon:LayoutTemplate},
  {view:'history',label:'Historial',icon:History},
  {view:'settings',label:'Impresora',icon:Printer}
] as const;
const GROUPS=[NAV.slice(0,4),NAV.slice(4)];

export const Header:React.FC<HeaderProps>=({currentView,onNavigate,zebraStatus,onOpenNewPiece,isDarkMode,onToggleDarkMode})=>{
  const [open,setOpen]=useState(false);
  useScrollLock(open);
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
    const resize=()=>{if(window.innerWidth>=1280)setOpen(false)};
    window.addEventListener('keydown',escape);window.addEventListener('resize',resize);
    return()=>{window.removeEventListener('keydown',escape);window.removeEventListener('resize',resize)};
  },[]);
  const go=(view:NavView)=>{onNavigate(view);setOpen(false)};
  const add=()=>{setOpen(false);onOpenNewPiece()};
  const brand=<><span className="brand-mark"><Tag size={21} strokeWidth={2.4}/></span><span className="brand-copy"><strong>Label Studio</strong><small>INDUSTRIAL · APACHE</small></span></>;
  const links=<>{GROUPS.map((items,i)=><div className="side-group" key={i}><span className="side-caption">{i===0?'Área de trabajo':'Administración'}</span>{items.map(({view,label,icon:Icon})=><button type="button" key={view} onClick={()=>go(view)} aria-current={currentView===view?'page':undefined} className={'side-link'+(currentView===view?' active':'')}><Icon size={19} strokeWidth={1.85}/><span>{label}</span>{currentView===view&&<ChevronRight size={15} className="side-chevron"/>}</button>)}</div>)}</>;
  const bottom=<button className="side-device" onClick={()=>go('settings')}><span className="device-icon"><Printer size={19}/></span><span className="min-w-0 text-left"><strong>Impresora Zebra</strong><small><i className={zebraStatus.isAvailable?'device-dot connected':'device-dot'}/>{zebraStatus.isAvailable?'Conectada':'Sin conexión'}</small></span><ChevronRight size={15} className="ml-auto shrink-0 opacity-50"/></button>;
  return <>
    <aside className="app-sidebar" aria-label="Navegación principal">
      <button className="app-brand" onClick={()=>go('dashboard')} aria-label="Label Studio, inicio">{brand}</button>
      <button className="side-add" onClick={add}><Plus size={20}/><span>Nueva pieza</span></button>
      <nav className="side-nav">{links}</nav>
      {bottom}
    </aside>
    <header className="app-topbar">
      <div className="flex items-center gap-3 min-w-0">
        <button className="top-icon app-mobile-only" onClick={()=>setOpen(true)} aria-label="Abrir menú de navegación" aria-expanded={open}><Menu size={21}/></button>
        <button className="app-brand top-brand app-mobile-only" onClick={()=>go('dashboard')} aria-label="Label Studio, inicio">{brand}</button>
        <div className="app-desktop-only top-breadcrumb"><PanelTop size={17}/><span>Espacio de trabajo</span><ChevronRight size={15}/><strong>{NAV.find(n=>n.view===currentView)?.label}</strong></div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button className="top-device" onClick={()=>go('settings')} title={zebraStatus.isAvailable?'Zebra conectada':'Zebra sin conexión'}><Printer size={17}/><span className="hidden sm:inline">{zebraStatus.isAvailable?'Zebra conectada':'Zebra sin conexión'}</span><i className={zebraStatus.isAvailable?'device-dot connected':'device-dot'}/></button>
        <button className="top-icon" onClick={onToggleDarkMode} title={isDarkMode?'Cambiar a modo claro':'Cambiar a modo oscuro'} aria-label={isDarkMode?'Cambiar a modo claro':'Cambiar a modo oscuro'}>{isDarkMode?<Sun size={18}/>:<Moon size={18}/>}</button>
        <button className="app-primary top-add" onClick={add}><Plus size={18}/><span className="hidden sm:inline">Cargar pieza</span><span className="sm:hidden">Nueva</span></button>
      </div>
    </header>
    {open&&<div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Menú principal de navegación">
      <div onClick={()=>setOpen(false)} className="drawer-backdrop" aria-hidden="true"/>
      <aside className="app-sidebar drawer-panel">
        <div className="flex items-center justify-between"><button className="app-brand" onClick={()=>go('dashboard')}>{brand}</button><button className="side-close" aria-label="Cerrar menú" onClick={()=>setOpen(false)}><X size={20}/></button></div>
        <button className="side-add" onClick={add}><Plus size={20}/> Nueva pieza</button>
        <nav className="side-nav">{links}</nav>{bottom}
      </aside>
    </div>}
  </>;
};
