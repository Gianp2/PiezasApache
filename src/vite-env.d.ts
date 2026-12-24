/// <reference types="vite/client" />

declare module 'occt-import-js' {
  type ImportResult = { success:boolean; meshes?: {attributes:{position:{array:number[]}};index:{array:number[]}}[] };
  export default function createModule(options: {locateFile:(name:string)=>string}):Promise<{
    ReadStepFile(bytes:Uint8Array,options:object):ImportResult;
    ReadIgesFile(bytes:Uint8Array,options:object):ImportResult;
    ReadBrepFile(bytes:Uint8Array,options:object):ImportResult;
  }>;
}
