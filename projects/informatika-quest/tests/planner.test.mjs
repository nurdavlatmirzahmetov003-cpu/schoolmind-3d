import assert from 'node:assert/strict'
import ts from 'typescript'
import fs from 'node:fs'
const result = ts.transpileModule(fs.readFileSync('src/planner/model.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } })
const model = await import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`)
const valid = { title: '  Алгоритмді қайталау  ', subject: 'Информатика', dueDate: model.localDate(), priority: 'high', notes: '' }
assert.equal(model.validateDraft(valid), null)
assert.match(model.validateDraft({...valid,title:' '}), /атауын/)
assert.match(model.validateDraft({...valid,dueDate:'2026-02-30'}), /күнді/)
assert.match(model.validateDraft({...valid,dueDate:'2000-01-01'}), /өткен/)
assert.equal(model.validateDraft({...valid,dueDate:'2000-01-01'}, '2000-01-01'), null)
assert.match(model.validateDraft({...valid,notes:'a'.repeat(2001)}), /2000/)
assert.match(model.validateDraft({...valid,subject:'Unknown'}), /Пән/)
assert.match(model.validateDraft({...valid,priority:'urgent'}), /Басымдық/)
assert.equal(model.kazakhDate(new Date(2026,9,15)), '15 қазан')
console.log('PASS: 9 planner validation and Kazakh date checks')
const memory = new Map()
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key,value) => memory.set(key,value), removeItem: key => memory.delete(key) }
let focusSource = ts.transpileModule(fs.readFileSync('src/planner/useFocus.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
focusSource = focusSource.replace("from 'zustand'", `from '${import.meta.resolve('zustand')}'`).replace("from 'zustand/middleware'", `from '${import.meta.resolve('zustand/middleware')}'`)
const { useFocus } = await import(`data:text/javascript;base64,${Buffer.from(focusSource).toString('base64')}`)
const realNow = Date.now
let now = realNow()
Date.now = () => now
try {
  useFocus.getState().start()
  assert.equal(useFocus.getState().deadline, now + 1500000)
  now += 90000; assert.equal(useFocus.getState().tick(), false); assert.equal(useFocus.getState().remaining, 1410)
  useFocus.getState().pause(); assert.equal(useFocus.getState().deadline, null)
  now += 600000; useFocus.getState().start(); const finish=useFocus.getState().deadline
  now = finish + 5000; assert.equal(useFocus.getState().tick(), true)
  assert.equal(useFocus.getState().sessions.length, 1); assert.equal(useFocus.getState().sessions[0].completedAt,new Date(finish).toISOString())
  assert.equal(useFocus.getState().tick(), false); assert.equal(useFocus.getState().sessions.length, 1)
  useFocus.getState().selectMode('break'); useFocus.getState().start(); now += 300000
  assert.equal(useFocus.getState().tick(), true); assert.equal(useFocus.getState().sessions.length, 1)
  console.log('PASS: focus pause/resume, background completion, idempotence and break accounting')
} finally { Date.now = realNow }
