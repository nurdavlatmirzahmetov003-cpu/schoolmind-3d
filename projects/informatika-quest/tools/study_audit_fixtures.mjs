import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import ts from 'typescript'
const compile=async p=>ts.transpileModule(await fs.readFile(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const model=data(await compile('src/study/model.ts')),m=await import(model)
let source=(await compile('src/study/files.ts')).replace("'./model'",JSON.stringify(model))
for(const mod of ['pdf-lib','@pdf-lib/fontkit','docx','pptxgenjs','pdfjs-dist/legacy/build/pdf.mjs','mammoth/mammoth.browser.js'])for(const q of ["'",'"'])source=source.replaceAll('from '+q+mod+q,'from '+JSON.stringify(import.meta.resolve(mod))).replaceAll('import('+q+mod+q+')','import('+JSON.stringify(import.meta.resolve(mod))+')')
globalThis.document={baseURI:pathToFileURL(path.resolve('public')+path.sep).href};const realFetch=globalThis.fetch;globalThis.fetch=async input=>String(input).startsWith('file:')?new Response(await fs.readFile(new URL(String(input)))):realFetch(input)
const f=await import(data(source)),out=path.resolve('public/study/fixtures');await fs.mkdir(out,{recursive:true})
const lecture=m.demoProject();lecture.title='Информатика бойынша сынақ лекциясы';lecture.text='Қазақ әріптерін тексеру: Ә Ғ Қ Ң Ө Ұ Ү Һ І.\n\n'+m.lessonText.kk
const write=async(name,blob)=>fs.writeFile(path.join(out,name),new Uint8Array(await blob.arrayBuffer()))
await write('lecture.docx',(await f.exportProject(lecture,'docx')).blob)
await write('lecture.pdf',(await f.exportProject(lecture,'pdf')).blob)
await write('lecture-long.pdf',await f.textPdf('Екі беттік лекция',lecture.text+'\n\n'+lecture.text+'\n\n'+lecture.text))
await fs.writeFile(path.join(out,'lecture.txt'),lecture.text,'utf8')
await fs.writeFile(path.join(out,'lecture.md'),'# '+lecture.title+'\n\n'+lecture.text,'utf8')
await write('lecture.html',(await f.exportProject(lecture,'html')).blob)
const images=[];for(const name of ['circuit.jpg','notebook.jpg']){const bytes=await fs.readFile('public/study/samples/'+name);images.push('data:image/jpeg;base64,'+bytes.toString('base64'))}
await write('scanned-pages.pdf',await f.imagesPdf(images))
lecture.slides[1].image=images[0];lecture.slides[2].image=images[1];await fs.writeFile(path.join(out,'studio-project.json'),JSON.stringify(lecture,null,2))
for(const lang of m.languages)for(const ext of ['srt','vtt'])await fs.writeFile(path.join(out,'captions-'+lang.id+'.'+ext),m.captionFile(lecture.captions[lang.id],ext),'utf8')
await fs.copyFile('public/study/samples/ocr-kazakh.png',path.join(out,'book-kazakh.png'));await fs.copyFile('public/study/samples/blank.png',path.join(out,'blank.png'))
await fs.writeFile(path.join(out,'invalid-captions.srt'),'1\n00:00:05,000 --> 00:00:02,000\nҚате уақыт\n','utf8')
await fs.writeFile(path.join(out,'broken.pdf'),'%PDF-1.7\nnot a valid PDF')
await fs.writeFile(path.join(out,'empty.txt'),'')
await fs.writeFile(path.join(out,'voice-text-kk.txt'),'Сәлем! Бұл қазақша дауысты тексеру. Алгоритм нақты қадамдардан тұрады. Ә, ғ, қ, ң, ө, ұ, ү, һ, і әріптері дұрыс оқылуы керек.','utf8')
const manifest=[];for(const name of (await fs.readdir(out)).filter(n=>n!=='manifest.json'&&!n.endsWith('.zip'))){const bytes=await fs.readFile(path.join(out,name));manifest.push({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})}
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({version:1,created:'2026-10-29',files:manifest},null,2));console.log('Created '+manifest.length+' real sample files with SHA-256 hashes.')
