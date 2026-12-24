import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
process.stdout.write('Ready for Figma upload JSON on stdin (input is hidden).\n')
const data=await new Promise((resolve,reject)=>{
 let buffer='';if(process.stdin.isTTY)process.stdin.setRawMode(true);process.stdin.setEncoding('utf8');process.stdin.resume();
 function chunk(s){buffer+=s;const i=buffer.search(/[\r\n]/);if(i<0)return;process.stdin.removeListener('data',chunk);if(process.stdin.isTTY)process.stdin.setRawMode(false);process.stdin.pause();try{resolve(JSON.parse(buffer.slice(0,i)))}catch(e){reject(e)}}process.stdin.on('data',chunk)
})
const file=path.resolve(data.localArchivePath),upload=data.upload
if(!fs.statSync(file).isFile()||!upload.submitUrl.startsWith('https://www.figma.com/blobs/us/upload/'))throw Error('Invalid upload target')
const checksum=createHash('sha256').update(fs.readFileSync(file)).digest('base64')
const args=['--fail-with-body','--silent','--show-error','-X','POST',upload.submitUrl]
for(const[key,value]of Object.entries(upload.fields))args.push('--form-string',key+'='+value)
args.push('-F','Content-Type='+upload.contentType,'-F',upload.checksumField+'='+checksum,'-F',upload.fileField+'=@'+file.replaceAll('\\','/')+';type='+upload.contentType)
const result=spawnSync('C:/Program Files/Git/mingw64/bin/curl.exe',args,{encoding:'utf8'})
if(result.status){process.stderr.write(result.stderr.slice(0,1000));process.exit(result.status||1)}
process.stdout.write('Figma upload completed successfully; checksum and signed fields preserved.\n')
