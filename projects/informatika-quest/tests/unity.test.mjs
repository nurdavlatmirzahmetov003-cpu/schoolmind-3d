import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const url=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64')
const compile=path=>ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText
const {validUnityResult}=await import(url(compile('src/quest/unityProtocol.ts')))
const result={type:'iq:unity:result',nonce:'session-1',gameId:'binary-islands',correct:4,total:5}
assert.equal(validUnityResult(result,'session-1'),true)
for(const patch of [{nonce:'old-session'},{gameId:'other'},{correct:6},{correct:-1},{correct:2.5},{correct:'4'},{total:4},{type:'iq:unity:start'}])assert.equal(validUnityResult({...result,...patch},'session-1'),false)
assert.equal(validUnityResult(null,'session-1'),false)
for(const gameId of ['algorithm-trail','cyber-guard']){assert.equal(validUnityResult({...result,gameId},'session-1',gameId),true);assert.equal(validUnityResult({...result,gameId},'session-1','binary-islands'),false)}
const engine=url(compile('src/quest/engine.ts')),tasks=url(compile('src/data/tasks.ts'))
const demoSource=compile('src/auth/demo.ts').replace("'../data/tasks'",JSON.stringify(tasks)).replace("'../quest/engine'",JSON.stringify(engine))
const {demoContent}=await import(url(demoSource)),demo=demoContent()
assert.equal(Object.keys(demo.app.results).length,4)
assert.equal(Object.keys(demo.quest.best).length,6)
const {gameCatalog}=await import(url(compile('src/quest/gameBank.ts')))
assert.ok(gameCatalog.every(game=>Number.isFinite(demo.quest.best[game.id])))
assert.equal(demo.quest.owned.length,4)
assert.equal(demo.planner.length,4)
assert.equal(demo.focus.sessions.length,3)
assert.ok(demo.quest.reviews.length>0)
assert.ok(demo.quest.coins>=480)
assert.ok(demo.planner.some(t=>t.completed)&&demo.planner.some(t=>!t.completed))
console.log('PASS: Unity rejects forged/session-mismatched/invalid results; demo includes lessons, games, collection, planner, focus and review')
const {createHash}=await import('node:crypto')
const manifest=JSON.parse(fs.readFileSync('public/unity/build/manifest.json','utf8'))
if(manifest.dataChunks){
 const complete=createHash('sha256');let bytes=0
 for(const chunk of manifest.dataChunks){
  assert.match(chunk.url,/^Build\/quest-[a-f0-9]{12}-[\w.-]+$/)
  const data=fs.readFileSync('public/unity/build/'+chunk.url)
  assert.equal(data.length,chunk.bytes);assert.ok(data.length<=16*1024*1024)
  assert.equal(createHash('sha256').update(data).digest('hex'),chunk.sha256)
  complete.update(data);bytes+=data.length
 }
 assert.equal(bytes,manifest.dataBytes);assert.equal(complete.digest('hex'),manifest.dataSha256)
 assert.equal(manifest.dataUrl,manifest.dataChunks[0].url)
 assert.equal(JSON.parse(fs.readFileSync('unity/MODEL-CREDITS.json','utf8')).length,6)
 console.log('PASS: all Unity data chunks reconstruct the original verified engine data; six model provenance records retained')
}
