/* Бір файлға жинау. Node.js стандартты модульдері ғана қолданылады. */
const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const photoPath=path.join(root,'cpu-photo.jpg');
const photo=fs.existsSync(photoPath)?'data:image/jpeg;base64,'+fs.readFileSync(photoPath).toString('base64'):'';
let html=read('shell.html');
html=html.replace('/*__STYLES__*/',()=>read('styles.css'))
 .replace('/*__DATA__*/',()=>read('question-bank.js'))
 .replace('/*__ENGINE__*/',()=>read('engine.js'))
 .replace('/*__APP__*/',()=>`const CPU_PHOTO=${JSON.stringify(photo)};\n`+read('visuals.js')+'\n'+read('app.js'));
if(/\/\*__\w+__\*\//.test(html))throw new Error('Жинақталмаған бөлім бар.');
fs.writeFileSync(path.join(root,'cpu-arena.html'),html,'utf8');
fs.writeFileSync(path.join(root,'Google-Sites-код.txt'),html,'utf8');
console.log(`Жиналды: ${Buffer.byteLength(html)} байт · процессор фотосы: ${photo?'кірістірілген':'SVG баламасы'}`);
