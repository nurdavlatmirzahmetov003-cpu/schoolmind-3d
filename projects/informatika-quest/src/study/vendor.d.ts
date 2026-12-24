declare module 'mammoth/mammoth.browser.js' {export function extractRawText(options:{arrayBuffer:ArrayBuffer}):Promise<{value:string;messages:unknown[]}>}
declare module 'pdfjs-dist/legacy/build/pdf.mjs' {export const GlobalWorkerOptions:{workerSrc:string};export function getDocument(options:any):{promise:Promise<any>;destroy:()=>Promise<void>}}
