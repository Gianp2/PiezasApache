// Geometry-only readers for STL and OBJ. Coordinates are projected, not inferred.
export type MeshData = { positions: Float64Array | Float32Array | number[]; indices?: number[] | Uint32Array };
export type MeshView = 'isometric' | 'front' | 'top' | 'right';
const MAX_TRIANGLES = 500_000;
export function parseStl(buffer: ArrayBuffer): MeshData[] {
  const d = new DataView(buffer);
  const triangles = buffer.byteLength >= 84 ? d.getUint32(80,true) : 0;
  if (triangles && 84+triangles*50 === buffer.byteLength) {
    if(triangles > MAX_TRIANGLES) throw new Error('El STL es demasiado complejo para una etiqueta. Exportá una malla simplificada.');
    const positions = new Float32Array(triangles*9);
    for(let i=0;i<triangles;i++)for(let j=0;j<9;j++)positions[i*9+j]=d.getFloat32(84+i*50+12+j*4,true);
    return [{positions}];
  }
  const text = new TextDecoder().decode(buffer);
  const values:number[]=[];
  const regex=/^\s*vertex\s+([-+eE.\d]+)\s+([-+eE.\d]+)\s+([-+eE.\d]+)\s*$/gmi;
  for(const match of text.matchAll(regex)){values.push(Number(match[1]),Number(match[2]),Number(match[3]));if(values.length > MAX_TRIANGLES*9)throw new Error('El STL supera el límite de triángulos.');}
  if(!values.length || values.length%9!==0 || !/^\s*solid\b/i.test(text))throw new Error('STL inválido o sin caras.');
  return [{positions:values}];
}
export function parseObj(text:string):MeshData[] {
  const positions:number[]=[], indices:number[]=[];
  for(const line of text.split(/\r?\n/)){
    const [tag,...args]=line.trim().split(/\s+/);
    if(tag==='v'){const v=args.slice(0,3).map(Number);if(v.length!==3||!v.every(Number.isFinite))throw new Error('Vértice OBJ inválido.');positions.push(...v);}
    if(tag==='f'){
      const f=args.filter(a=>!a.startsWith('#')).map(a=>{const n=Number(a.split('/')[0]);return n<0?positions.length/3+n:n-1;});
      if(f.length<3||!f.every(n=>Number.isInteger(n)&&n>=0&&n<positions.length/3))throw new Error('Cara OBJ inválida.');
      if (f.length>4) throw new Error('El OBJ tiene caras complejas. Exportalo triangulado para conservar el contorno.');
      for(let i=1;i<f.length-1;i++) indices.push(f[0],f[i],f[i+1]);
      if(indices.length>MAX_TRIANGLES*3)throw new Error('El OBJ supera el límite de triángulos.');
    }
  }
  if(!indices.length)throw new Error('El OBJ no contiene caras de una pieza.');
  return [{positions,indices}];
}
export function projectVertex(x:number,y:number,z:number,view:MeshView):[number,number] {
  switch(view){
    case 'front':return [x,-z];
    case 'top':return [x,-y];
    case 'right':return [y,-z];
    default:return [(x-y)/Math.SQRT2,(x+y-2*z)/Math.sqrt(6)];
  }
}
export function projectMesh(meshes:MeshData[],view:MeshView) {
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,total=0;
  const projected=meshes.map(mesh=>{
    if(!mesh.positions.length||mesh.positions.length%3)throw new Error('La malla contiene vértices inválidos.');
    const xy=new Float64Array(mesh.positions.length/3*2);
    for(let i=0,j=0;i<mesh.positions.length;i+=3,j+=2){
      const [x,y]=projectVertex(mesh.positions[i],mesh.positions[i+1],mesh.positions[i+2],view);
      if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('La malla contiene coordenadas inválidas.');
      xy[j]=x;xy[j+1]=y;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
    const count=(mesh.indices?.length||mesh.positions.length/3)/3;
    if(!Number.isInteger(count)||count<=0)throw new Error('La malla contiene caras inválidas.');
    total+=count;if(total>MAX_TRIANGLES)throw new Error('El modelo supera el límite de 500.000 triángulos.');
    return {xy,indices:mesh.indices,count};
  });
  if(!total||maxX<=minX||maxY<=minY)throw new Error('La vista elegida no muestra superficie. Probá otra orientación.');
  return {projected,minX,minY,maxX,maxY,total};
}

/** Select the largest orthographic projected triangle area, useful for flat cut parts. */
export function chooseMeshView(meshes:MeshData[]):MeshView {
  let top=0,front=0,right=0,triangles=0;
  for(const mesh of meshes){
    const p=mesh.positions, ix=mesh.indices, count=(ix?.length||p.length/3)/3;
    triangles+=count;
    if(!Number.isInteger(count)||count<1||triangles>MAX_TRIANGLES)throw new Error('La malla supera el límite o tiene caras inválidas.');
    for(let i=0;i<count;i++){
      const a=(ix?ix[i*3]:i*3)*3,b=(ix?ix[i*3+1]:i*3+1)*3,c=(ix?ix[i*3+2]:i*3+2)*3;
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      right+=Math.abs(uy*vz-uz*vy);front+=Math.abs(uz*vx-ux*vz);top+=Math.abs(ux*vy-uy*vx);
    }
  }
  if(!Number.isFinite(top+front+right)||Math.max(top,front,right)<=0)throw new Error('No se encontraron caras válidas para proyectar.');
  return top>=front&&top>=right?'top':front>=right?'front':'right';
}
