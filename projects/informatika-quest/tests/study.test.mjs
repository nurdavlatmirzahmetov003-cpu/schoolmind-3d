import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import ts from 'typescript'
import {createHash} from 'node:crypto'
import {PDFDocument} from 'pdf-lib'
process.on('uncaughtException',e=>{console.error(e.name+': '+e.message.split(' imported from ')[0]+'\n'+e.stack.split('\n').filter(l=>!l.includes('base64')).slice(1,4).join('\n'));process.exitCode=1})
const compile=async file=>ts.transpileModule(await fs.readFile(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const modelUrl=url(await compile('src/study/model.ts')),m=await import(modelUrl)
let checks=0
function check(name,fn){fn();checks++;console.log('PASS '+name)}
check('ten distinct working service identifiers',()=>assert.equal(new Set(m.tools.map(t=>t.id)).size,10))
check('Kazakh demo has real content, slides, cards and three subtitle tracks',()=>{const p=m.demoProject();assert.ok(p.text.includes('Қайталау')||p.text.includes('қайталау'));assert.ok(p.slides.length>=5);assert.ok(p.cards.length>=4);for(const lang of m.languages)assert.equal(m.validateCaptions(p.captions[lang.id]).length,4)})
check('ordered page range and duplicate/out-of-bounds rejection',()=>{assert.deepEqual(m.pageSelection('3,1,5-7',7),[2,0,4,5,6]);for(const value of ['0','8','3-1','1,1','a','1-900'])assert.throws(()=>m.pageSelection(value,7))})
check('SRT/VTT timing and UTF-8 round-trip',()=>{const rows=[{id:'a',start:.5,end:2.25,text:'Ә Ғ Қ Ң Ө Ұ Ү Һ І'},{id:'b',start:3,end:4,text:'Hello / Привет'}];for(const format of ['srt','vtt'])assert.deepEqual(m.parseCaptions(m.captionFile(rows,format)).map(({id,...r})=>r),rows.map(({id,...r})=>r));assert.throws(()=>m.parseCaptions('1\n00:00:01,000 --> 00:00:00,500\ntext'));assert.throws(()=>m.validateCaptions([{start:2,end:5,text:'A'},{start:4,end:6,text:'B'}]));assert.throws(()=>m.parseTime('00:99:00.000'))})
check('project import validates image URLs, sizes, cards and unique fresh identity',()=>{const p=m.demoProject(),q=m.validateProject(p);assert.notEqual(p.id,q.id);assert.throws(()=>m.validateProject({...p,text:'x'.repeat(200001)}));assert.throws(()=>m.validateProject({...p,slides:[{title:'a',body:'b',image:'javascript:alert(1)'}]}));assert.throws(()=>m.validateProject({...p,captions:{...p.captions,en:[{start:1,end:0,text:'bad'}]}}))})
check('summary uses actual source sentences and preserves Kazakh letters',()=>{const p=m.demoProject(),s=m.summarize(p.text);assert.ok(s.summary.includes('—'));assert.ok(s.terms.length);for(const sentence of s.summary.split('\n\n'))assert.ok(p.text.includes(sentence));assert.throws(()=>m.summarize(''))})
globalThis.__studyEntries=new Map()
const fakeDb=url(`const entries=globalThis.__studyEntries;export default {createInstance:()=>({iterate:async fn=>{for(const[k,v]of entries)fn(v,k)},setItem:async(k,v)=>entries.set(k,structuredClone(v)),removeItem:async k=>entries.delete(k)})}`)
const storage=await import(url((await compile('src/study/storage.ts')).replace("'localforage'",JSON.stringify(fakeDb))))
const own=m.demoProject();await storage.saveProject('alice',own);await storage.saveProject('bob',{...own,title:'Bob only'});assert.equal((await storage.listProjects('alice'))[0].title,own.title);await storage.deleteProject('alice',own.id);assert.equal((await storage.listProjects('alice')).length,0);assert.equal((await storage.listProjects('bob')).length,1);checks++;console.log('PASS account-scoped save, list and delete keep other student data private')

globalThis.document={baseURI:pathToFileURL(path.resolve('public')+path.sep).href}
const realFetch=globalThis.fetch
globalThis.fetch=async input=>{const u=new URL(String(input));if(u.protocol==='file:')return new Response(await fs.readFile(u));return realFetch(input)}
let source=await compile('src/study/files.ts');source=source.replaceAll("'./model'",JSON.stringify(modelUrl))
for(const mod of ['pdf-lib','@pdf-lib/fontkit','docx','pptxgenjs','pdfjs-dist/legacy/build/pdf.mjs','mammoth/mammoth.browser.js'])for(const quote of ["'",'"']){const name=quote+mod+quote,resolved=JSON.stringify(import.meta.resolve(mod));source=source.replaceAll('from '+name,'from '+resolved).replaceAll('import('+name+')','import('+resolved+')')}
const f=await import(url(source)),out=path.resolve('verification/study-tests');await fs.mkdir(out,{recursive:true})
const kazakh='Ә, Ғ, Қ, Ң, Ө, Ұ, Ү, Һ, І.\nАлгоритм — нақты қадамдар тізбегі.\nҚайталау шартын тексеріңіз.'
const project={...m.demoProject(),title:'Қазақша лекция',text:kazakh}
for(const format of ['pdf','docx','txt','md','html','json']){const result=await f.exportProject(project,format);await fs.writeFile(path.join(out,result.name),new Uint8Array(await result.blob.arrayBuffer()));assert.ok(result.blob.size>80)}
checks++;console.log('PASS all six exports produce real files')
const pdf=await f.exportProject(project,'pdf'),readPdf=await f.importText(new File([pdf.blob],'roundtrip.pdf'));console.log('PDF text: '+JSON.stringify(readPdf.text));assert.ok(readPdf.text.includes('Қайталау'));assert.ok(readPdf.text.includes('Ә, Ғ, Қ, Ң, Ө, Ұ, Ү, Һ, І'));checks++;console.log('PASS Unicode Kazakh PDF text round-trip')
const docx=await f.exportProject(project,'docx'),readDocx=await f.importText(new File([docx.blob],'roundtrip.docx'));assert.ok(readDocx.text.includes(kazakh.split('\n')[0]));assert.ok(readDocx.text.includes('Қайталау'));checks++;console.log('PASS real DOCX import/export round-trip')
const file=new File([pdf.blob],'one.pdf'),combined=await f.combinePdfs([file,file],'2,1',90),merged=await PDFDocument.load(await combined.blob.arrayBuffer());assert.equal(merged.getPageCount(),2);assert.equal(merged.getPage(0).getRotation().angle,90);checks++;console.log('PASS PDF merge, reordered selection and rotation')
for(const format of ['pptx','pdf','html']){const blob=await f.slideExport(project.slides,project.title,'sky',format);await fs.writeFile(path.join(out,'deck.'+format),new Uint8Array(await blob.arrayBuffer()));assert.ok(blob.size>100)}checks++;console.log('PASS real presentation exports PPTX/PDF/HTML')
const pptx=await fs.readFile(path.join(out,'deck.pptx'));assert.equal(pptx[0],80);assert.equal(pptx[1],75)
assert.throws(()=>f.checkFile(new File([],'empty.txt')));assert.throws(()=>f.checkDocxZip(new ArrayBuffer(100)));checks++;console.log('PASS empty and malformed ZIP rejected')
const manifest={checks,sha256:createHash('sha256').update(kazakh).digest('hex'),exports:await fs.readdir(out)};await fs.writeFile(path.join(out,'checks.json'),JSON.stringify(manifest,null,2));console.log('Study Studio: '+checks+' checks passed.')
