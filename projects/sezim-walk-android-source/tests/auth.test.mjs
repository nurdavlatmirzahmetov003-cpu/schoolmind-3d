// Аккаунт жүйесінің тесті: node tests/auth.test.mjs
const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
const A = await import('../src/lib/auth.js')

let ok = 0, fail = 0
const t = async (name, fn) => { try { await fn(); ok++; console.log('  ✓', name) } catch (e) { fail++; console.log('  ✗', name, '—', e.message) } }
const eq = (a, b) => { if (a !== b) throw new Error(`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`) }
const rejects = async (p, re) => { try { await p } catch (e) { if (re && !re.test(e.message)) throw new Error('басқа қате: ' + e.message); return } throw new Error('қате шықпады') }

const pass = 'Kunbagys2026'
let code
await t('тіркелу код береді', async () => { const r = await A.register({ name: 'Айару', email: ' Ayaru@Mail.KZ ', password: pass }); code = r.code; eq(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), true); eq(r.email, 'ayaru@mail.kz') })
await t('құпиясөз ашық сақталмайды', () => { const raw = mem.get('sezim_accounts_v1'); eq(raw.includes(pass), false); eq(raw.includes(code), false) })
await t('қайта тіркелу тыйылады', () => rejects(A.register({ name: 'X', email: 'ayaru@mail.kz', password: pass }), /аккаунт бар/))
await t('дұрыс құпиясөзбен кіру', async () => { const r = await A.signIn('AYARU@mail.kz', pass); eq(r.name, 'Айару') })
await t('қате құпиясөз', () => rejects(A.signIn('ayaru@mail.kz', 'wrong123'), /қате/))
await t('жоқ аккаунт', () => rejects(A.signIn('none@mail.kz', pass), /табылмады/))
await t('прогресс сақталып, қайта оралады', async () => { A.saveSnapshot('ayaru@mail.kz', { xp: 420 }); const r = await A.signIn('ayaru@mail.kz', pass); eq(r.snapshot.xp, 420) })
await t('қате код қабылданбайды', () => rejects(A.resetPassword('ayaru@mail.kz', 'AAAA-BBBB-CCCC', 'NewPass123'), /код/))
let fresh
await t('код арқылы жаңа құпиясөз', async () => { fresh = (await A.resetPassword('ayaru@mail.kz', code.toLowerCase().replace(/-/g, ' '), 'NewPass123')).code; await A.signIn('ayaru@mail.kz', 'NewPass123') })
await t('ескі код қайта жарамайды', () => rejects(A.resetPassword('ayaru@mail.kz', code, 'Another123'), /код/))
await t('ескі құпиясөз жарамайды', () => rejects(A.signIn('ayaru@mail.kz', pass), /қате/))
await t('5 қате әрекеттен кейін бұғаттау', async () => { for (let i = 0; i < 5; i++) await A.signIn('ayaru@mail.kz', 'bad1').catch(() => {}); await rejects(A.signIn('ayaru@mail.kz', 'NewPass123'), /Тым көп/) })
await t('пошта тексеру', () => { eq(A.emailError('a@b.kz'), ''); eq(!!A.emailError('ab.kz'), true); eq(!!A.emailError(''), true) })
await t('құпиясөз ережесі', () => { eq(!!A.passwordError('short1'), true); eq(!!A.passwordError('onlyletters'), true); eq(A.passwordError('letters123'), '') })
console.log(`\n${ok} өтті, ${fail} құлады`)
process.exit(fail ? 1 : 0)
