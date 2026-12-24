const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror', e=>errors.push(e.message));
 await page.goto(process.env.APP_URL||'http://127.0.0.1:3000');
 await page.getByRole('button',{name:'Cargar Plano'}).click({timeout:20000});
 const dxf='0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nCONTORNO\n10\n0\n20\n0\n11\n70\n21\n0\n0\nCIRCLE\n8\nCONTORNO\n10\n35\n20\n15\n40\n10\n0\nLINE\n8\nCOTA\n10\n0\n20\n-15\n11\n70\n21\n-15\n0\nENDSEC\n0\nEOF\n';
 await page.locator('input[type=file]').setInputFiles({name:'S167204301 (2).dxf',mimeType:'application/dxf',buffer:Buffer.from(dxf)});
 await page.getByRole('button',{name:'Generar Etiqueta & Editar'}).click({timeout:20000});
 await page.getByRole('heading',{name:'Editor de etiqueta'}).waitFor();
 await page.screenshot({path:'../apache-editor.png'});
 await page.getByRole('button',{name:'Capas del plano'}).click();
 await page.getByText('Vista previa resultante').waitFor();
 await page.getByRole('button',{name:'Cancelar'}).click();
 await page.getByRole('button',{name:'Recortar vista'}).click();
 await page.getByRole('dialog',{name:'Recortar pieza'}).waitFor();
 await page.getByRole('button',{name:'Aplicar recorte'}).click();
 await page.getByRole('dialog',{name:'Recortar pieza'}).waitFor({state:'hidden'});
 const step=require('node:fs').readFileSync('node_modules/occt-import-js/test/testfiles/simple-basic-cube/cube.stp','utf8');
 const iges=require('node:fs').readFileSync('node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.igs','utf8');
 const {jsPDF}=require('jspdf');const pdf=new jsPDF();pdf.rect(40,40,30,20);const pdfBytes=Buffer.from(pdf.output('arraybuffer')).toString('base64');
 const results=await page.evaluate(async({dxf,step,iges,pdfBytes})=>{
  const {planRecognizer}=await import('/src/services/cad/universalRecognizer.ts');
  const {generateZpl}=await import('/src/services/zpl/zplGenerator.ts');
  const {renderLabelToCanvas}=await import('/src/services/export/pdfExport.ts');
  const {INITIAL_TEMPLATES}=await import('/src/services/sampleData.ts');
  const d=await planRecognizer.recognizeAndProcess(new File([dxf],'S167204301 (2).dxf'));
  const p=planRecognizer.convertNormalizedToPiece(d.drawing);
  const z=await generateZpl(INITIAL_TEMPLATES[0],p);
  const canvas=await renderLabelToCanvas(INITIAL_TEMPLATES[0],p);
  const c=document.createElement('canvas');c.width=100;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,100,80);ctx.fillStyle='black';ctx.fillRect(30,20,40,30);
  const blob=await new Promise(r=>c.toBlob(r,'image/webp'));const img=await planRecognizer.recognizeAndProcess(new File([blob],'pieza.webp'));
  const doc=await planRecognizer.recognizeAndProcess(new File([Uint8Array.from(atob(pdfBytes),c=>c.charCodeAt(0))],'pieza.pdf'));
  const model=await planRecognizer.recognizeAndProcess(new File([step],'cube.stp'));
  const igesModel=await planRecognizer.recognizeAndProcess(new File([iges],'cube.igs'));
  const obj=await planRecognizer.recognizeAndProcess(new File(['v 0 0 0\nv 5 0 0\nv 0 5 1\nf 1 2 3'],'triangle.obj'));
  const {barcodeCanvas}=await import('/src/services/export/labelDrawing.ts');const qr=await barcodeCanvas({type:'qrcode'},'APACHE-123');const bar=await barcodeCanvas({type:'barcode',barcodeFormat:'CODE128'},'APACHE-123');
  const stl=await planRecognizer.recognizeAndProcess(new File(['solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 2 0 0\nvertex 0 2 0\nendloop\nendfacet\nendsolid a'],'triangle.stl'),'',{meshView:'top'});
  const svg=await planRecognizer.recognizeAndProcess(new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect x="10" y="10" width="80" height="30"/></svg>'],'pieza.svg'));
  return {code:p.code,dxfSource:!!p.sourceDxf,layerCount:d.drawing.entityCount,zpl:z.includes('^PW456')&&z.includes('^LL160')&&z.includes('^GFA'),canvas:canvas.width>0,webp:img.detection.detectedFormat,pdf:doc.drawing.bounds.width,svg:svg.drawing.bounds.width,step:model.drawing.entityCount,stl:stl.drawing.entityCount,iges:igesModel.drawing.entityCount,obj:obj.drawing.entityCount,qr:qr.width,barcode:bar.width};
 },{dxf,step,iges,pdfBytes});
 console.log(results);
 assert.equal(results.code,'S167204301');assert.equal(results.layerCount,2);assert.ok(results.dxfSource&&results.zpl&&results.canvas);assert.equal(results.webp,'webp');assert.ok(results.pdf>0&&results.svg>0&&results.step>0&&results.stl>0&&results.iges>0&&results.obj>0&&results.qr>0&&results.barcode>0);
 if(process.env.APACHE_DWG_SAMPLE&&process.env.APACHE_DXF_SAMPLE){
   const fs=require('node:fs');const original=fs.readFileSync(process.env.APACHE_DWG_SAMPLE);const converted=fs.readFileSync(process.env.APACHE_DXF_SAMPLE,'utf8');
   await page.route('http://127.0.0.1:5187/convert-dwg',route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/plain',body:converted}));
   const actual=await page.evaluate(async bytes=>{const {planRecognizer}=await import('/src/services/cad/universalRecognizer.ts');const r=await planRecognizer.recognizeAndProcess(new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],'171188500 (1).dwg'));return {code:r.drawing.autoCode,count:r.drawing.entityCount,warnings:r.drawing.warnings}},original.toString('base64'));
   assert.equal(actual.code,'171188500');assert.ok(actual.count>0);console.log('DWG real, conversión ya realizada (transporte simulado):',actual);
 }
 // Use known real STEP/PDF exports as a stand-in for the Windows COM server.
 const nativeRequests=[];
 const pngBase64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=120;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,120,80);ctx.fillStyle='black';ctx.fillRect(30,20,60,40);return c.toDataURL('image/png').split(',')[1]});
 await page.route('http://127.0.0.1:5187/health',route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{status:'online',version:'3.0.0',solidWorksInstalled:true,odaInstalled:true}}));
 await page.route('http://127.0.0.1:5187/convert',async route=>{
  const body=route.request().postDataBuffer().toString('latin1');nativeRequests.push(body);
  if(body.includes('broken.sldprt'))return route.fulfill({status:422,headers:{'Access-Control-Allow-Origin':'*'},json:{success:false,message:'Documento dañado'}});
  if(body.includes('name="mode"')&&body.includes('raster'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{success:true,mimeType:'image/png',fileBase64:pngBase64,warnings:[]}});
  if(body.includes('fallback.sldprt'))return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{success:true,mimeType:'application/step',fileBase64:Buffer.from('ISO-10303-21; invalid').toString('base64')}});
  const drawing=body.includes('drawing.SLDDRW');
  return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{success:true,mimeType:drawing?'application/pdf':'application/step',fileBase64:drawing?pdfBytes:Buffer.from(step).toString('base64'),warnings:[]}});
 });
 const native=await page.evaluate(async ()=>{
   const {planRecognizer}=await import('/src/services/cad/universalRecognizer.ts');
   const {getNativeStatus}=await import('/src/services/solidWorksConnector.ts');
   const {generateZpl}=await import('/src/services/zpl/zplGenerator.ts');
   const {INITIAL_TEMPLATES}=await import('/src/services/sampleData.ts');
   const header=Uint8Array.of(0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1);
   const file=new File([header],'S167204301.SLDPRT');
   const first=await planRecognizer.recognizeAndProcess(file);
   const next=await planRecognizer.recognizeAndProcess(file,file.name,{meshView:'front'});
   const refs=[new File([header],'body.sldprt')];
   const assembly=await planRecognizer.recognizeAndProcess(new File([header],'assembly.sldasm'),'',{solidWorksReferences:refs});
   const drawing=await planRecognizer.recognizeAndProcess(new File([header],'drawing.SLDDRW'));
   const fallback=await planRecognizer.recognizeAndProcess(new File([header],'fallback.sldprt'));
   const raster=await planRecognizer.recognizeAndProcess(file,file.name,{solidWorksRaster:true});
   let error='';try {await planRecognizer.recognizeAndProcess(new File(['bad'],'broken.sldprt'))}catch(e){error=e.message;}
   const z=await generateZpl(INITIAL_TEMPLATES[0],planRecognizer.convertNormalizedToPiece(first.drawing));
   return {status:await getNativeStatus(),file:first.drawing.format,code:first.drawing.autoCode,model:next.drawing.meshView,assembly:assembly.drawing.format,pages:drawing.drawing.pdfMetadata.pageCount,fallback:fallback.drawing.solidWorksRaster,raster:raster.drawing.solidWorksRaster,error,zpl:z.includes('^GFA')};
 });
 console.log('Native bridge (simulated transport):',native);
 assert.equal(native.file,'sldprt'); assert.equal(native.code,'S167204301');assert.equal(native.model,'front');assert.equal(native.assembly,'sldasm');assert.equal(native.pages,1);assert.equal(native.error,'Documento dañado');assert.ok(native.zpl&&native.status.online&&native.fallback&&native.raster);
 assert.equal(nativeRequests.filter(b=>b.includes('S167204301.SLDPRT')&&!b.includes('name="mode"')).length,1);
 assert.ok(nativeRequests.some(b=>b.includes('name="references"')&&b.includes('body.sldprt')));
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);assert.ok(await page.getByRole('button',{name:'Imprimir',exact:true}).isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));await page.screenshot({path:'../apache-mobile.png'});
 assert.deepEqual(errors,[]);await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
