// 04-кезең: Сыртқы CDN (Pyodide) қолжетімсіз немесе бұғатталған кезде оқшауланған
// браузерлік Web Worker ішінде жұмыс істейтін қауіпсіз Python ішкі жиыны (D4/D5/D6 толық қолдайды).
// Серверде ЕШҚАШАН орындалмайды; env, желі, файл жүйесіне қолжетім жоқ.

const MAX_STEPS = 50000
const MAX_OUT = 4000

function stripComment(line) {
  let q = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '\\') { i++; continue }
      if (ch === q) q = null
    } else if (ch === '"' || ch === "'") {
      q = ch
    } else if (ch === '#') {
      return line.slice(0, i)
    }
  }
  return line
}

function splitTopLevel(str, sep = ',') {
  const parts = []
  let cur = '', depth = 0, q = null
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    if (q) {
      cur += ch
      if (ch === '\\' && i + 1 < str.length) { cur += str[++i]; continue }
      if (ch === q) q = null
      continue
    }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue }
    if ('([{'.includes(ch)) depth++
    else if (')]}'.includes(ch)) depth--
    if (depth === 0 && str.slice(i, i + sep.length) === sep) {
      parts.push(cur.trim())
      cur = ''
      i += sep.length - 1
      continue
    }
    cur += ch
  }
  if (cur.trim() || parts.length) parts.push(cur.trim())
  return parts.filter((p, idx) => p !== '' || idx < parts.length - 1)
}

function checkParens(text) {
  const stack = []
  let q = null
  const pairs = { ')': '(', ']': '[', '}': '{' }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '\\') { i++; continue }
      if (ch === q) q = null
      continue
    }
    if (ch === '"' || ch === "'") { q = ch; continue }
    if ('([{'.includes(ch)) stack.push(ch)
    else if (')]}'.includes(ch)) {
      if (stack.pop() !== pairs[ch]) return 'Жақша сәйкес келмейді'
    }
  }
  if (q) return 'Жол тырнақшасы жабылмаған'
  if (stack.length) return 'Жақша жабылмаған'
  return null
}

function pyRange(...args) {
  let start = 0, stop = 0, step = 1
  if (args.length === 1) stop = Number(args[0])
  else if (args.length === 2) { start = Number(args[0]); stop = Number(args[1]) }
  else if (args.length >= 3) { start = Number(args[0]); stop = Number(args[1]); step = Number(args[2]) }
  if (!Number.isFinite(start) || !Number.isFinite(stop) || !Number.isFinite(step) || step === 0) {
    throw new Error('ValueError: range() қадамы 0 бола алмайды')
  }
  const out = []
  if (step > 0) for (let v = start; v < stop && out.length < 10000; v += step) out.push(v)
  else for (let v = start; v > stop && out.length < 10000; v += step) out.push(v)
  return out
}

function pyRepr(v, inContainer = false) {
  if (v === null || v === undefined) return 'None'
  if (typeof v === 'boolean') return v ? 'True' : 'False'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'string') return inContainer ? `'${v}'` : v
  if (Array.isArray(v)) return '[' + v.map(x => pyRepr(x, true)).join(', ') + ']'
  return String(v)
}

function pyTruthy(v) {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return false
  if (Array.isArray(v)) return v.length > 0
  return true
}

function parseBlocks(src) {
  const rawLines = String(src || '').replace(/\r\n/g, '\n').split('\n')
  const items = []
  for (let idx = 0; idx < rawLines.length; idx++) {
    const clean = stripComment(rawLines[idx])
    if (!clean.trim()) continue
    const indent = clean.match(/^\s*/)[0].replace(/\t/g, '    ').length
    const text = clean.trim()
    const pErr = checkParens(text)
    if (pErr) throw { etype: 'SyntaxError', message: pErr, line: idx + 1 }
    if (/^(for|while|if|elif|else|def)\b/.test(text) && !text.endsWith(':')) {
      throw { etype: 'SyntaxError', message: 'Жол соңында қос нүкте «:» жетіспейді', line: idx + 1 }
    }
    items.push({ line: idx + 1, indent, text })
  }

  let i = 0
  function readSuite(minIndent) {
    const stmts = []
    while (i < items.length && items[i].indent >= minIndent) {
      const it = items[i]
      if (it.indent > minIndent) {
        throw { etype: 'IndentationError', message: 'Артық шегініс (indentation)', line: it.line }
      }
      i++
      if (it.text.endsWith(':')) {
        const nextIndent = i < items.length ? items[i].indent : -1
        if (nextIndent <= it.indent) {
          throw { etype: 'IndentationError', message: 'Блок ішінде кемінде 1 шегіністі жол болуы керек', line: it.line }
        }
        const body = readSuite(nextIndent)
        stmts.push({ ...it, body })
      } else {
        stmts.push(it)
      }
    }
    return stmts
  }
  return readSuite(0)
}

function findOpOutside(expr, ops) {
  let depth = 0, q = null
  // Оңнан солға (сол ассоциативтілік)
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i]
    if (q) {
      if (ch === q && expr[i - 1] !== '\\') q = null
      continue
    }
    if (ch === '"' || ch === "'") { q = ch; continue }
    if (')]}'.includes(ch)) { depth++; continue }
    if ('([{'.includes(ch)) { depth--; continue }
    if (depth !== 0) continue
    for (const op of ops) {
      const start = i - op.length + 1
      if (start < 0) continue
      if (expr.slice(start, i + 1) === op) {
        if (/^[a-z]/.test(op)) {
          const before = start > 0 ? expr[start - 1] : ' '
          const after = i + 1 < expr.length ? expr[i + 1] : ' '
          if (/[\w]/.test(before) || /[\w]/.test(after)) continue
        }
        if ((op === '+' || op === '-') && start === 0) continue
        if ((op === '+' || op === '-') && /[+\-*/%(,=<>!:]\s*$/.test(expr.slice(0, start))) continue
        if (op === '*' && (expr[start - 1] === '*' || expr[i + 1] === '*')) continue
        if (op === '/' && (expr[start - 1] === '/' || expr[i + 1] === '/')) continue
        if (op === '<' && expr[i + 1] === '=') continue
        if (op === '>' && expr[i + 1] === '=') continue
        return { op, idx: start }
      }
    }
  }
  return null
}

function evalExpr(raw, env, builtins, state) {
  const s = raw.trim()
  if (!s) return null
  if (s === 'True') return true
  if (s === 'False') return false
  if (s === 'None') return null
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  if ((s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) && checkParens(s.slice(1, -1)) === null) {
    // Бір ғана жол литералы екеніне көз жеткізу
    let innerQ = false
    for (let i = 1; i < s.length - 1; i++) {
      if (s[i] === '\\') { i++; continue }
      if (s[i] === s[0]) { innerQ = true; break }
    }
    if (!innerQ) return s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t')
  }

  // Сыртқы жақша немесе кортеж
  if (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0, q = null, wrapsAll = true
    for (let i = 0; i < s.length - 1; i++) {
      const ch = s[i]
      if (q) { if (ch === '\\') { i++; continue } if (ch === q) q = null; continue }
      if (ch === '"' || ch === "'") { q = ch; continue }
      if ('([{'.includes(ch)) depth++
      else if (')]}'.includes(ch)) depth--
      if (depth === 0) { wrapsAll = false; break }
    }
    if (wrapsAll) {
      const inner = s.slice(1, -1).trim()
      const items = splitTopLevel(inner, ',')
      if (items.length > 1) return items.map(x => evalExpr(x, env, builtins, state))
      return evalExpr(inner, env, builtins, state)
    }
  }

  // Тізім литералы [...]
  if (s.startsWith('[') && s.endsWith(']')) {
    let depth = 0, q = null, wrapsAll = true
    for (let i = 0; i < s.length - 1; i++) {
      const ch = s[i]
      if (q) { if (ch === '\\') { i++; continue } if (ch === q) q = null; continue }
      if (ch === '"' || ch === "'") { q = ch; continue }
      if ('([{'.includes(ch)) depth++
      else if (')]}'.includes(ch)) depth--
      if (depth === 0) { wrapsAll = false; break }
    }
    if (wrapsAll) {
      const inner = s.slice(1, -1).trim()
      if (!inner) return []
      return splitTopLevel(inner, ',').map(x => evalExpr(x, env, builtins, state))
    }
  }

  // Логикалық операторлар
  let hit = findOpOutside(s, ['or'])
  if (hit) return pyTruthy(evalExpr(s.slice(0, hit.idx), env, builtins, state)) || pyTruthy(evalExpr(s.slice(hit.idx + 2), env, builtins, state))
  hit = findOpOutside(s, ['and'])
  if (hit) return pyTruthy(evalExpr(s.slice(0, hit.idx), env, builtins, state)) && pyTruthy(evalExpr(s.slice(hit.idx + 3), env, builtins, state))
  if (/^not\s+/.test(s)) return !pyTruthy(evalExpr(s.slice(4), env, builtins, state))

  // Салыстыру және in
  hit = findOpOutside(s, ['not in', 'in', '==', '!=', '<=', '>=', '<', '>'])
  if (hit) {
    const L = evalExpr(s.slice(0, hit.idx), env, builtins, state)
    const R = evalExpr(s.slice(hit.idx + hit.op.length), env, builtins, state)
    if (hit.op === '==') return JSON.stringify(L) === JSON.stringify(R)
    if (hit.op === '!=') return JSON.stringify(L) !== JSON.stringify(R)
    if (hit.op === '<') return L < R
    if (hit.op === '>') return L > R
    if (hit.op === '<=') return L <= R
    if (hit.op === '>=') return L >= R
    if (hit.op === 'in') return typeof R === 'string' ? R.includes(String(L)) : Array.isArray(R) ? R.includes(L) : false
    if (hit.op === 'not in') return !(typeof R === 'string' ? R.includes(String(L)) : Array.isArray(R) ? R.includes(L) : false)
  }

  // Қосу / азайту
  hit = findOpOutside(s, ['+', '-'])
  if (hit) {
    const L = evalExpr(s.slice(0, hit.idx), env, builtins, state)
    const R = evalExpr(s.slice(hit.idx + 1), env, builtins, state)
    if (hit.op === '+') {
      if (Array.isArray(L) && Array.isArray(R)) return [...L, ...R]
      return L + R
    }
    return L - R
  }

  // Көбейту / бөлу / қалдық
  hit = findOpOutside(s, ['//', '*', '/', '%'])
  if (hit) {
    const L = evalExpr(s.slice(0, hit.idx), env, builtins, state)
    const R = evalExpr(s.slice(hit.idx + hit.op.length), env, builtins, state)
    if (hit.op === '*') {
      if (typeof L === 'string' && typeof R === 'number') return L.repeat(Math.max(0, R))
      if (typeof R === 'string' && typeof L === 'number') return R.repeat(Math.max(0, L))
      return L * R
    }
    if ((hit.op === '/' || hit.op === '//' || hit.op === '%') && R === 0) throw new Error('ZeroDivisionError: Нөлге бөлуге болмайды')
    if (hit.op === '/') return L / R
    if (hit.op === '//') return Math.floor(L / R)
    return ((L % R) + R) % R
  }

  // Унарлы минус
  if (s.startsWith('-')) return -evalExpr(s.slice(1), env, builtins, state)
  if (s.startsWith('+')) return +evalExpr(s.slice(1), env, builtins, state)

  // Дәреже **
  hit = findOpOutside(s, ['**'])
  if (hit) return Math.pow(evalExpr(s.slice(0, hit.idx), env, builtins, state), evalExpr(s.slice(hit.idx + 2), env, builtins, state))

  // Индекс / тілім: arr[i] немесе arr[:]
  const idxM = s.match(/^([A-Za-z_]\w*)\[(.+)\]$/)
  if (idxM) {
    const obj = lookup(idxM[1], env, builtins)
    const inside = idxM[2].trim()
    if (inside.includes(':')) {
      const [a, b] = inside.split(':').map(x => x.trim() ? evalExpr(x, env, builtins, state) : undefined)
      return obj.slice(a, b)
    }
    const k = evalExpr(inside, env, builtins, state)
    const rk = k < 0 ? obj.length + k : k
    return obj[rk]
  }

  // Метод шақыру: obj.method(args)
  const methM = s.match(/^([A-Za-z_]\w*)\.([A-Za-z_]\w*)\((.*)\)$/)
  if (methM) {
    const obj = lookup(methM[1], env, builtins)
    const m = methM[2]
    const args = methM[3].trim() ? splitTopLevel(methM[3], ',').map(x => evalExpr(x, env, builtins, state)) : []
    if (Array.isArray(obj) && m === 'append') { obj.push(args[0]); return null }
    if (Array.isArray(obj) && m === 'copy') return [...obj]
    if (Array.isArray(obj) && m === 'count') return obj.filter(x => x === args[0]).length
    if (typeof obj === 'string' && m === 'lower') return obj.toLowerCase()
    if (typeof obj === 'string' && m === 'upper') return obj.toUpperCase()
    if (typeof obj === 'string' && m === 'strip') return obj.trim()
    throw new Error(`AttributeError: '${m}' әдісі табылмады`)
  }

  // Функция шақыру: fn(args)
  const callM = s.match(/^([A-Za-z_]\w*)\((.*)\)$/)
  if (callM) {
    const fn = lookup(callM[1], env, builtins)
    const rawArgs = callM[2].trim() ? splitTopLevel(callM[2], ',') : []
    const args = rawArgs.map(x => evalExpr(x, env, builtins, state))
    if (typeof fn === 'function') return fn(...args)
    if (fn && fn.__pyfn) return callUserFn(fn, args, builtins, state)
    throw new Error(`TypeError: '${callM[1]}' функция емес`)
  }

  // Айнымалы
  if (/^[A-Za-z_]\w*$/.test(s)) return lookup(s, env, builtins)
  throw new Error(`SyntaxError: Өрнек түсініксіз: ${s}`)
}

function lookup(name, env, builtins) {
  for (let i = env.length - 1; i >= 0; i--) {
    if (name in env[i]) return env[i][name]
  }
  if (name in builtins) return builtins[name]
  throw new Error(`NameError: '${name}' айнымалысы анықталмаған`)
}

function assignTarget(target, val, env, builtins, state) {
  const t = target.trim()
  const idxM = t.match(/^([A-Za-z_]\w*)\[(.+)\]$/)
  if (idxM) {
    const obj = lookup(idxM[1], env, builtins)
    const k = evalExpr(idxM[2], env, builtins, state)
    obj[k < 0 ? obj.length + k : k] = val
    return
  }
  env[env.length - 1][t] = val
}

function callUserFn(fn, args, builtins, state) {
  const local = {}
  fn.params.forEach((p, i) => { local[p] = args[i] })
  const nextEnv = [...fn.closure, local]
  const res = execSuite(fn.body, nextEnv, builtins, state)
  return res?.kind === 'return' ? res.value : null
}

function execSuite(stmts, env, builtins, state) {
  for (let idx = 0; idx < stmts.length; idx++) {
    const st = stmts[idx]
    state.steps++
    if (state.steps > MAX_STEPS) {
      throw { etype: 'Timeout', message: 'Цикл тым ұзақ орындалды (шексіз цикл болуы мүмкін)', line: st.line }
    }
    const t = st.text
    try {
      if (t === 'pass') continue
      if (t === 'break') return { kind: 'break' }
      if (t === 'continue') return { kind: 'continue' }
      if (t.startsWith('return')) {
        const expr = t.slice(6).trim()
        return { kind: 'return', value: expr ? evalExpr(expr, env, builtins, state) : null }
      }
      if (t.startsWith('def ')) {
        const m = t.match(/^def\s+([A-Za-z_]\w*)\(([^)]*)\):$/)
        if (!m) throw { etype: 'SyntaxError', message: 'def синтаксисі қате', line: st.line }
        const params = m[2].trim() ? m[2].split(',').map(x => x.trim()) : []
        env[env.length - 1][m[1]] = { __pyfn: true, params, body: st.body, closure: [...env] }
        continue
      }
      if (t.startsWith('if ')) {
        let matched = false
        if (pyTruthy(evalExpr(t.slice(3, -1), env, builtins, state))) {
          matched = true
          const r = execSuite(st.body, env, builtins, state)
          if (r) return r
        }
        while (idx + 1 < stmts.length && (stmts[idx + 1].text.startsWith('elif ') || stmts[idx + 1].text === 'else:')) {
          idx++
          const br = stmts[idx]
          if (!matched) {
            const condOk = br.text === 'else:' || pyTruthy(evalExpr(br.text.slice(5, -1), env, builtins, state))
            if (condOk) {
              matched = true
              const r = execSuite(br.body, env, builtins, state)
              if (r) return r
            }
          }
        }
        continue
      }
      if (t.startsWith('for ')) {
        const m = t.match(/^for\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)?)\s+in\s+(.+):$/)
        if (!m) throw { etype: 'SyntaxError', message: 'for циклінің синтаксисі қате', line: st.line }
        const vars = m[1].split(',').map(x => x.trim())
        const iter = evalExpr(m[2], env, builtins, state)
        const seq = typeof iter === 'string' ? [...iter] : Array.isArray(iter) ? iter : []
        for (const item of seq) {
          state.steps++
          if (state.steps > MAX_STEPS) throw { etype: 'Timeout', message: 'Цикл тым ұзақ орындалды', line: st.line }
          if (vars.length > 1 && Array.isArray(item)) vars.forEach((v, k) => { env[env.length - 1][v] = item[k] })
          else env[env.length - 1][vars[0]] = item
          const r = execSuite(st.body, env, builtins, state)
          if (r?.kind === 'break') break
          if (r?.kind === 'return') return r
        }
        continue
      }
      if (t.startsWith('while ')) {
        const condExpr = t.slice(6, -1)
        while (pyTruthy(evalExpr(condExpr, env, builtins, state))) {
          state.steps++
          if (state.steps > MAX_STEPS) throw { etype: 'Timeout', message: 'Шексіз цикл анықталды (while тоқтатылды)', line: st.line }
          const r = execSuite(st.body, env, builtins, state)
          if (r?.kind === 'break') break
          if (r?.kind === 'return') return r
        }
        continue
      }
      // Құрама меншіктеу: += -= *= /= %=
      const aug = t.match(/^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*(\+=|-=|\*=|\/=|%=)\s*(.+)$/)
      if (aug) {
        const cur = evalExpr(aug[1], env, builtins, state)
        const rhs = evalExpr(aug[3], env, builtins, state)
        const res = aug[2] === '+=' ? cur + rhs : aug[2] === '-=' ? cur - rhs : aug[2] === '*=' ? cur * rhs : aug[2] === '/=' ? cur / rhs : cur % rhs
        assignTarget(aug[1], res, env, builtins, state)
        continue
      }
      // Меншіктеу (=), кортеждік ауыстыруды қоса: a, b = b, a
      const eqIdx = findOpOutside(t, ['==', '!=', '<=', '>=', '='])
      if (eqIdx && eqIdx.op === '=') {
        const lhs = splitTopLevel(t.slice(0, eqIdx.idx), ',')
        const rhs = splitTopLevel(t.slice(eqIdx.idx + 1), ',')
        const vals = rhs.map(x => evalExpr(x, env, builtins, state))
        if (lhs.length > 1) {
          const srcVals = vals.length === 1 && Array.isArray(vals[0]) ? vals[0] : vals
          lhs.forEach((tg, k) => assignTarget(tg, srcVals[k], env, builtins, state))
        } else {
          assignTarget(lhs[0], vals[0], env, builtins, state)
        }
        continue
      }
      evalExpr(t, env, builtins, state)
    } catch (e) {
      if (e && e.etype) throw e
      const msg = String(e?.message || e)
      const [et, ...rest] = msg.includes(':') ? msg.split(':') : ['RuntimeError', msg]
      throw { etype: et.trim(), message: rest.join(':').trim() || msg, line: st.line }
    }
  }
  return null
}

export function runPythonSubset(code, stdinLines = []) {
  const t0 = Date.now()
  const out = []
  let inIdx = 0
  const builtins = {
    print: (...args) => {
      const line = args.map(a => pyRepr(a, false)).join(' ')
      if (out.join('\n').length < MAX_OUT) out.push(line)
      return null
    },
    input: (prompt = '') => {
      if (prompt) out.push(String(prompt))
      return String(stdinLines[inIdx++] ?? '')
    },
    range: pyRange,
    list: (x) => (Array.isArray(x) ? [...x] : typeof x === 'string' ? [...x] : []),
    len: (x) => (x ? x.length : 0),
    sum: (arr) => (Array.isArray(arr) ? arr.reduce((a, b) => a + b, 0) : 0),
    min: (...args) => Math.min(...(args.length === 1 && Array.isArray(args[0]) ? args[0] : args)),
    max: (...args) => Math.max(...(args.length === 1 && Array.isArray(args[0]) ? args[0] : args)),
    abs: (x) => Math.abs(x),
    round: (x, n = 0) => Number(Number(x).toFixed(n)),
    int: (x) => parseInt(x, 10),
    float: (x) => parseFloat(x),
    str: (x) => pyRepr(x, false),
    sorted: (arr) => [...arr].sort((a, b) => a - b),
  }

  try {
    const ast = parseBlocks(code)
    execSuite(ast, [{}], builtins, { steps: 0 })
    return {
      ok: true,
      stdout: out.join('\n').slice(0, MAX_OUT) + (out.length ? '\n' : ''),
      error: null,
      etype: null,
      line: null,
      elapsedMs: Date.now() - t0,
      engine: 'offline',
    }
  } catch (e) {
    return {
      ok: false,
      stdout: out.join('\n').slice(0, MAX_OUT),
      error: e?.message || String(e),
      etype: e?.etype || 'Error',
      line: e?.line || null,
      elapsedMs: Date.now() - t0,
      engine: 'offline',
    }
  }
}
