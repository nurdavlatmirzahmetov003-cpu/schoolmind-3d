const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const url = 'http://127.0.0.1:4173/';
async function isReady(){try {const response=await fetch(url,{signal:AbortSignal.timeout(700)});return (await response.text()).includes('Qbit');}catch{return false;}}
(async()=>{
  if(!fs.existsSync(path.join(__dirname,'dist','index.html'))) throw new Error('Build the website first: npm run build');
  if(!await isReady()) {
    const child=spawn(process.execPath,[path.join(__dirname,'serve.cjs')],{cwd:__dirname,detached:true,stdio:'ignore',windowsHide:true});child.unref();
    for(let i=0;i<20&&!await isReady();i++) await new Promise(resolve=>setTimeout(resolve,250));
  }
  if(!await isReady()) throw new Error('Cannot open port 4173. Close the other server using this port.');
  spawn('cmd.exe',['/d','/c','start','',url],{windowsHide:true,stdio:'ignore'}).unref();
})().catch(error=>{console.error(error.message);process.exitCode=1;});
