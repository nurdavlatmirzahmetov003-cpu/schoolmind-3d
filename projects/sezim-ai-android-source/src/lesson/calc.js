// 04-кезең: Қауіпсіз жергілікті калькулятор парсері (eval / new Function мүлдем қолданылмайды!).
// Қолдайды: +, −, × (*), ÷ (/), жақшалар (), ондық бөлшек (. немесе ,), дәреже (^), түбір √(...), теріс сан.

const MAX_LEN = 120

function tokenize(raw) {
  const s = String(raw || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .trim()

  if (!s) return { error: 'Өрнек бос. Сандар мен амалдарды енгіз.' }
  if (s.length > MAX_LEN) return { error: 'Өрнек тым ұзын (120 таңбаға дейін).' }

  const tokens = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (/[0-9.]/.test(ch)) {
      let num = ''
      let dots = 0
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === '.') dots++
        num += s[i++]
      }
      if (dots > 1 || num === '.') return { error: `Қате сан пішімі: «${num}».` }
      tokens.push({ t: 'num', v: Number(num) })
      continue
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: 'op', v: ch })
      i++
      continue
    }
    if (ch === '√') {
      tokens.push({ t: 'fn', v: 'sqrt' })
      i++
      continue
    }
    if (s.slice(i, i + 4).toLowerCase() === 'sqrt') {
      tokens.push({ t: 'fn', v: 'sqrt' })
      i += 4
      continue
    }
    return { error: `Түсініксіз таңба: «${ch}». Тек сандар, жақшалар және +, −, ×, ÷ амалдарын қолдан.` }
  }
  return { tokens }
}

export function evaluateExpression(raw) {
  const tokRes = tokenize(raw)
  if (tokRes.error) return { ok: false, error: tokRes.error }
  const tokens = tokRes.tokens
  let pos = 0
  const peek = () => tokens[pos] || null
  const next = () => tokens[pos++] || null

  function parseExpr() {
    let left = parseTerm()
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v
      const right = parseTerm()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseTerm() {
    let left = parsePower()
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v
      const right = parsePower()
      if (op === '/') {
        if (right === 0) throw new Error('Нөлге бөлуге болмайды. Бөлгішті өзгертіп көр.')
        left = left / right
      } else {
        left = left * right
      }
    }
    return left
  }

  function parsePower() {
    let base = parseUnary()
    if (peek()?.t === 'op' && peek().v === '^') {
      next()
      const exp = parsePower()
      base = Math.pow(base, exp)
    }
    return base
  }

  function parseUnary() {
    if (peek()?.t === 'op' && peek().v === '+') {
      next()
      return parseUnary()
    }
    if (peek()?.t === 'op' && peek().v === '-') {
      next()
      return -parseUnary()
    }
    if (peek()?.t === 'fn' && peek().v === 'sqrt') {
      next()
      const val = parseUnary()
      if (val < 0) throw new Error('Теріс саннан нақты квадрат түбір алынбайды.')
      return Math.sqrt(val)
    }
    return parsePrimary()
  }

  function parsePrimary() {
    const tk = peek()
    if (!tk) throw new Error('Өрнек аяқталмаған — амалдан кейін сан немесе жақша жаз.')
    if (tk.t === 'num') {
      next()
      return tk.v
    }
    if (tk.t === 'op' && tk.v === '(') {
      next()
      const val = parseExpr()
      if (peek()?.t !== 'op' || peek().v !== ')') {
        throw new Error('Жабылатын «)» жақшасы жетіспейді.')
      }
      next()
      return val
    }
    throw new Error(`Күтпеген таңба: «${tk.v}». Өрнекті тексеріп қайта есепте.`)
  }

  try {
    const value = parseExpr()
    if (pos < tokens.length) {
      const rest = tokens[pos]
      return { ok: false, error: `Артық таңба: «${rest.v}». Амал белгісін немесе жақшаны тексер.` }
    }
    if (!Number.isFinite(value)) {
      return { ok: false, error: 'Нәтиже тым үлкен немесе анықталмаған.' }
    }
    // Қалқымалы нүкте қателігін (0.1 + 0.2 = 0.30000000000000004) тегістеу
    const rounded = Math.round(value * 1e10) / 1e10
    const formatted = Number.isInteger(rounded)
      ? rounded.toLocaleString('kk-KZ')
      : rounded.toLocaleString('kk-KZ', { maximumFractionDigits: 6 })
    return { ok: true, value: rounded, formatted }
  } catch (e) {
    return { ok: false, error: e.message || 'Өрнек қате. Қайта тексеріп көр.' }
  }
}
