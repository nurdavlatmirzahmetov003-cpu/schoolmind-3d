// «Марапаттау және ерекшеліктер»: EQ курсы (6 модуль) → сертификат; үйренетін 5 дағды;
// буллинг пен келеңсіз жағдаяттарда қолдану; курсты өткен оқушының айырмашылығы мен артықшылықтары.
// Статистика ойдан шығарылмайды: «бұрын/кейін» тек оқушының өз өзін-өзі бағалау нәтижесінен.
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, Check, ChevronRight, Download, Printer, Lock, ShieldCheck, Sparkles, ArrowRight, Quote, Dumbbell } from 'lucide-react'
import { useApp } from '../lib/store'
import { liveApi } from '../lib/liveApi'
import { openPrintableCertificate } from '../lesson/LessonGameHub'
import { LESSON_GAME_SIGNATURES } from '../lesson/gameMechanics'
import { SKILLS, SKILL_KEYS } from '../data/eqSkills'
import { PATH } from '../data/eqPath'
import { drawCertificate } from './Achievements'
import { canvasToPdf, downloadBlob } from '../lib/pdf'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { PageBackBar, SectionBlock, StatusPill, AyalaMascot } from '../components/AyalaDashboardKit'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Float, Heart as Heart3D, Sparkle } from '../three/library/Props'
import { Medal, CertIcon, Crown } from '../three/library/Ach3D'

const CERT_TEXT = 'Ayala AI эмоционалды интеллект курсын толық аяқтады'
const where = {
  self: [['Көңіл күй жолы', '#/mood'], ['Эмоция сканері', '#/scan'], ['Сезім сөздігі', '#/skills/lexicon']],
  manage: [['Тыныштық аймағы', '#/calm'], ['Ойды қайта құру', '#/skills/reframe'], ['Салқындау режимі', '#/mood/anger']],
  social: [['Эмпатия квесті', '#/games/empathy'], ['Көзқарас ауыстыру', '#/games/perspective'], ['Татуласу көпірі', '#/games/adventure']],
  relation: [['Менің EQ жолым', '#/path'], ['Хабарлар', '#/messages'], ['Командалық эмпатия', '#/games/team']],
  decide: [['Болашақ таңдаулары', '#/games/future'], ['Рөлдік ойын', '#/games/roleplay'], ['Рефлексия', '#/games']],
}
const LIFE = {
  self: 'Мазақ естігенде «Мен қазір ренжідім әрі ұялдым» деп сезімін дәл атайды. Бұл ойланбай жауап беруден сақтайды.',
  manage: 'Ашуланғанда 10 секунд тоқтап, тыныс алып, сосын ғана жауап береді. Емтихан үрейін 4-4-4 тыныспен басады.',
  social: 'Сыныптасының мұңын байқап, жанына барады. Буллингке түскен адамды жалғыз қалдырмайды.',
  relation: 'Дауда кінәламай, «Сен қалай ойлайсың?» деп ашық сұрақ қояды, ортақ шешім ұсынады.',
  decide: 'Мазақ постына лайк баспайды, бөліспейді. Қауіп болса, сенімді ересекке айтуды таңдайды.',
}
const GEM = { self: 'surprise', manage: 'calm', social: 'sadness', relation: 'joy', decide: 'fear' }

const CASES = [
  { id: 'chat', ic: '💬', t: 'Сынып чатындағы мазақ', steps: ['Тоқта, бірден жауап жазба. Сезіміңді ата.', '3 рет баяу тыныс ал.', 'Скриншот сақта. Мазақ жазбаға лайк баспа, бөліспе.', 'Сенімді ересекке «Хабарлар» арқылы айт.'], say: 'Бұл маған ұнамайды. Өтінемін, суретімді өшір.', train: [['Көңіл күй жолы', '#/mood'], ['Тыныштық аймағы', '#/calm'], ['Хабарлар', '#/messages']] },
  { id: 'hall', ic: '🚶', t: 'Дәлізде ат қойып мазақтаса', steps: ['Сабырлы, сенімді дауыспен шекара қой.', 'Қорлауға қорлаумен жауап берме.', 'Сол жерден кет, досыңның қасына бар.', 'Қайталанса, мұғалімге айт.'], say: 'Маған бұлай айтпа. Тоқтат.', train: [['Рөлдік ойын', '#/games/roleplay'], ['Жауабыңды қайта құр', '#/path']] },
  { id: 'friend', ic: '🫂', t: 'Досың буллингке түссе', steps: ['Үндемей қарап тұрма, жанына бар.', 'Мазақтаушыға емес, досыңа көңіл бөл.', '«Сен жалғыз емессің» деп айт.', 'Бірге ересекке барыңдар.'], say: 'Жүр, бірге кетейік. Мен сенің жағыңдамын.', train: [['Эмпатия квесті', '#/games/empathy'], ['Командалық эмпатия', '#/games/team']] },
  { id: 'group', ic: '🤝', t: 'Топтық жобадағы дау', steps: ['Екі жақты да соңына дейін тыңда.', 'Ашық сұрақ қой: «Сен қалай ойлайсың?»', 'Кінәламай, «Мен» хабарламасымен айт.', 'Ортақ шешім ұсын.'], say: 'Екеуміздің идеямызды біріктіріп көрейік.', train: [['Менің EQ жолым', '#/path'], ['Татуласу көпірі', '#/games/adventure']] },
  { id: 'exam', ic: '📚', t: 'Емтихан алдындағы үрей', steps: ['4-4-4 тыныс: 4 сан дем ал, 4 ұста, 4 шығар.', '«Мен үлгермеймін» деген ойды қайта құр.', 'Бір кішкентай қадамнан баста.', 'Көмек сұра — бұл батылдық.'], say: 'Мен дайындалдым. Бірте-бірте жасаймын.', train: [['Тыныштық аймағы', '#/calm'], ['Ойды қайта құру', '#/skills/reframe']] },
  { id: 'online', ic: '🛡️', t: 'Онлайн қорқыту', steps: ['Жауап берме, бұғатта (block).', 'Дәлел сақта: скриншот, сілтеме.', 'Ата-анаңа не мұғаліміңе бірден айт.', 'Қауіп болса: 150 сенім телефоны, 112.'], say: 'Мұны жалғыз шешпеймін — ересекке айтамын.', train: [['Хабарлар', '#/messages'], ['Сезім', '#/chat/psy']] },
]
const COMPARE = [
  ['Сезімін атау', '«Жай», «жаман» дейді', '8 негізгі эмоцияны және себебін атайды'],
  ['Ашуланғанда', 'Бірден айқайлайды не қарсы мазақтайды', 'Тоқтап, тыныс алып, «Мен» хабарламасымен сөйлейді'],
  ['Буллингті көргенде', 'Үндемейді не күліп қарап тұрады', 'Құрбанды қолдайды, ересекке айтады'],
  ['Дауда', 'Кінәлайды, тыңдамайды', 'Тыңдайды, ашық сұрақ қояды, ортақ шешім іздейді'],
  ['Қиын сәтте', 'Ішіне жинап, жалғыз қалады', 'Көмек сұрайды: Сезім, ата-ана, мұғалім, 150'],
  ['Емтихан алдында', 'Үрей басып кетеді', 'Тыныс алып, ойын қайта құрып, жоспармен әрекет етеді'],
]
const PLUS = ['Өзін жақсы түсінеді', 'Стресті басқарады', 'Буллингке төтеп береді', 'Досына қолдау көрсетеді', 'Дауды бейбіт шешеді', 'Көмек сұрай алады', 'Сыныпта көшбасшы', 'Цифрлық қауіпсіздікті біледі']
const EXAMPLE = { before: { self: 42, manage: 36, social: 48, relation: 40, decide: 44 }, after: { self: 74, manage: 68, social: 78, relation: 72, decide: 70 } }

function useCourse() {
  const { s } = useApp()
  const sk = s.skills || {}
  const games = Object.values(s.games || {}).filter(g => g && g.done).length
  const path = PATH.steps.filter(stp => s.eqPath?.[PATH.id]?.[stp.id]?.done).length
  const mods = [
    { id: 'self', t: 'Өзін-өзі тану', d: 'Көңіл күйді кемінде 3 рет белгіле', cur: s.diary.length, need: 3, href: '#/mood', gem: 'surprise' },
    { id: 'test', t: 'Өзін-өзі бағалау', d: 'EQ өзін-өзі бағалау тестін тапсыр', cur: (sk.tests || []).length, need: 1, href: '#/skills/test', gem: 'calm' },
    { id: 'manage', t: 'Өзін-өзі басқару', d: 'Тыныс алу жаттығуы не ойды қайта құру', cur: s.achievements?.calm_1 || (sk.reframes || []).length ? 1 : 0, need: 1, href: '#/calm', gem: 'anxiety' },
    { id: 'games', t: 'Эмпатия ойындары', d: 'Кемінде 3 EQ ойынын аяқта', cur: games, need: 3, href: '#/games', gem: 'joy' },
    { id: 'path', t: 'Менің EQ жолым', d: 'Жолдың 4 қадамын өт', cur: path, need: 4, href: '#/path', gem: 'sadness' },
    { id: 'refl', t: 'Рефлексия', d: 'Ойыннан кейін ой жүгірт', cur: (sk.reflections || []).length, need: 1, href: '#/games', gem: 'disappointment' },
  ].map(m => ({ ...m, cur: Math.min(m.cur, m.need), ok: m.cur >= m.need }))
  const done = mods.filter(m => m.ok).length
  return { mods, done, all: done === mods.length, tests: sk.tests || [] }
}

export default function Awards() {
  const { s, set, reward } = useApp()
  const demo = !!s.profile.demo
  const { mods, done, all, tests } = useCourse()
  const unlocked = all || demo
  const name = s.profile.name || 'Оқушы'
  const pct = Math.round((done / mods.length) * 100)
  const [cs, setCs] = useState(CASES[0].id)
  const [rew, setRew] = useState(null)
  useEffect(() => {
    liveApi('/api/rewards/overview?lessonId=g6-ai-ethics', null, { profile: s.profile }).then(setRew).catch(() => {})
  }, [s.profile])
  const C = CASES.find(c => c.id === cs)
  const cert = useMemo(() => (unlocked ? drawCertificate(name, CERT_TEXT, 'Сертификат').toDataURL('image/png') : null), [unlocked, name])
  const bars = tests.length >= 2 ? { before: tests[0].scores, after: tests.at(-1).scores, real: true } : tests.length === 1 ? { before: null, after: tests[0].scores, real: true } : { ...EXAMPLE, real: false }

  const claim = () => {
    fireworks(); chime('win'); speak(`Құттықтаймын, ${name}! Сен Ayala AI курсын толық аяқтадың!`)
    if (!s.courseCert && !demo) { set(x => ({ ...x, courseCert: { date: new Date().toISOString() } })); reward({ xp: 150, coins: 50, reason: 'EQ курсы аяқталды' }) }
  }
  const pdf = () => { uiSound('tap'); claim(); downloadBlob(canvasToPdf(drawCertificate(name, CERT_TEXT, 'Сертификат')), `sezim-sertifikat-${name}.pdf`) }
  const print = () => { uiSound('tap'); claim(); const w = window.open('', '_blank'); if (!w) return; w.document.write(`<title>Ayala AI сертификаты</title><style>@page{size:A4 landscape;margin:0}body{margin:0}img{width:100%}</style><img src="${cert}" onload="print()">`); w.document.close() }
  const enter = (i) => ({ initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { delay: i * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] } })

  const role = s.profile?.role || 'student'
  const backHref = role === 'teacher' ? '#/teacher' : role === 'parent' ? '#/parent' : role === 'admin' ? '#/admin' : '#/home'

  return (
    <div className="aw max-w-[1160px] mx-auto space-y-5 pb-12">
      <style>{CSS}</style>
      <PageBackBar
        backHref={backHref}
        backLabel="Басты бет"
        title="Жетістіктерім және марапаттар"
        subtitle="EQ курсы (6 модуль), 6 ҚМЖ оқу белгілері, стикерлер және шартты сертификаттар"
        badge={demo ? 'ҮЛГІ · ДЕМО' : 'МАРАПАТТАР'}
      />

      {/* ===== 6 ҚМЖ оқу белгілері, стикерлері және шартты сертификаттары ===== */}
      <SectionBlock
        title="Информатика және цифрлық сауаттылық марапаттары (6 ҚМЖ)"
        subtitle="Ойын ұпайлары мен стикерлер мектеп бағасынан бөлек сақталады. Меңгеру сертификаты тек жарияланған критерийлер орындалғанда беріледі."
        icon={<Award size={20} />}
        badge={<StatusPill tone="blue">✨ {rew?.profile?.missionXp || 0} миссия XP · {rew?.profile?.badges?.length || 0} бейдж</StatusPill>}
        right={<AyalaMascot kind="sport" size="sm" />}
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {Object.values(LESSON_GAME_SIGNATURES).map(sig => {
            const hasBdg = (rew?.profile?.badges || []).some(b => b.id === sig.badge.id)
            const certObj = (rew?.certificates || []).find(c => c.lessonId === sig.lessonId)
            return (
              <article
                key={sig.lessonId}
                className={`p-4 rounded-2xl border-[1.5px] flex flex-col gap-2 transition ${
                  hasBdg ? 'bg-[#F4FDF7] border-emerald-300' : 'bg-[var(--surface-raised)] border-[var(--border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[15px] font-extrabold text-[var(--ink)]">{sig.badge.icon} {sig.badge.title}</b>
                  <StatusPill tone={hasBdg ? 'emerald' : 'blue'}>{sig.code}</StatusPill>
                </div>
                <p className="text-xs font-medium text-[var(--ink-2)] m-0 leading-snug">{sig.badge.requirement}</p>
                <small className="text-xs text-[var(--muted)]">
                  ОМ {sig.badge.objectiveCodes.join(', ')} · Стикер: {sig.sticker.icon} {sig.sticker.title}
                </small>
                <div className="mt-auto pt-2 flex flex-wrap gap-2">
                  <a href={`#/lessons/${sig.lessonId}/class`} onClick={() => uiSound('tap')} className="btn btn-primary btn-sm">
                    Сабақты ашу
                  </a>
                  {certObj && (
                    <button type="button" onClick={() => openPrintableCertificate(certObj)} className="btn btn-soft btn-sm text-emerald-700 border-emerald-300">
                      PDF сертификат
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </SectionBlock>

      {/* ===== Hero ===== */}
      <motion.section className="aw-hero" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="aw-hero-copy">
          <small className="aw-eyebrow"><Award size={15} />МАРАПАТТАУ ЖӘНЕ ЕРЕКШЕЛІКТЕР</small>
          <h1>EQ курсын аяқта — <span>өмірде қолдан</span></h1>
          <p>Ayala AI-ды толық өткен оқушы өз сезімін түсінеді, стресті басқарады, буллинг пен келеңсіз жағдаяттарда не істеу керегін біледі. Курсты аяқтаған соң — атыңа жазылған сертификат.</p>
          <div className="aw-prog"><div className="aw-ring" style={{ '--p': pct }}><b>{pct}%</b></div><div><b>{done} / {mods.length} модуль</b><small>{all ? 'Курс толық аяқталды! Сертификатыңды ал.' : 'Келесі модульді төменнен таңда.'}</small></div></div>
        </div>
        <Slot className="aw-hero-3d" camera={{ position: [0, 0.3, 6.6], fov: 30 }} target={[0, 0.3, 0]} label="Марапат медалі мен тәж">
          <Float amp={0.08} rot={0.25}><Medal shape="scallop" tone="gold" emoji="⭐" scale={1.05} position={[0, -0.25, 0]} /></Float>
          <Float amp={0.06} rot={0.3} phase={1.4}><Crown position={[0, 1.25, 0]} scale={0.62} rotation={[0.12, 0, -0.08]} /></Float>
          {[[-1.5, 0.9, 0], [1.5, 1.1, 0], [-1.3, -0.8, 0.2], [1.4, -0.6, 0.2]].map((p, i) => <Sparkle key={i} position={p} phase={i * 0.8} color={i % 2 ? '#FFD45E' : '#B6E3FF'} />)}
        </Slot>
      </motion.section>

      {/* ===== Курс модульдері ===== */}
      <motion.h2 className="aw-h" {...enter(0)}>EQ курсы: 6 модуль</motion.h2>
      <div className="aw-mods">
        {mods.map((m, i) => (
          <motion.a key={m.id} href={m.href} onClick={() => uiSound('tap')} className={`aw-mod ${m.ok ? 'ok' : ''}`} {...enter(i)} whileHover={{ y: -5 }}>
            <Slot className="aw-mod-3d" camera={{ position: [0, 0, 2.55], fov: 26 }} target={[0, 0, 0]}><EmotionGem emotion={m.gem} glow={m.ok} selected={m.ok} /></Slot>
            <div className="aw-mod-t"><small>{i + 1}-модуль</small><b>{m.t}</b><span>{m.d}</span>
              <div className="aw-bar"><motion.i initial={{ width: 0 }} whileInView={{ width: `${(m.cur / m.need) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 }} /></div></div>
            <i className="aw-ck">{m.ok ? <Check size={16} strokeWidth={3} /> : <>{m.cur}/{m.need}</>}</i>
          </motion.a>
        ))}
      </div>

      {/* ===== Сертификат ===== */}
      <motion.section className={`aw-cert ${unlocked ? 'on' : ''}`} {...enter(0)}>
        <Slot className="aw-cert-3d" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, 0, 0]} label="Сертификат"><Float amp={0.06} rot={0.3}><CertIcon scale={1.15} /></Float></Slot>
        <div className="aw-cert-t">
          <h2>{unlocked ? 'Сертификатың дайын!' : 'Сертификат әлі жабық'}</h2>
          <p>{unlocked ? `«${name}» — ${CERT_TEXT}.` : `Барлық 6 модульді аяқтағанда сертификат ашылады. Қалды: ${mods.length - done} модуль.`}{demo && !all ? ' (Демо: алдын ала көрініс)' : ''}</p>
          {unlocked ? <div className="aw-cert-b"><button type="button" onClick={pdf}><Download size={18} />PDF жүктеу</button><button type="button" className="ghost" onClick={print}><Printer size={18} />Басып шығару</button></div>
            : <a className="aw-next" href={mods.find(m => !m.ok)?.href || '#/mood'} onClick={() => uiSound('tap')}><Lock size={17} />Келесі модульге өту<ChevronRight size={17} /></a>}
        </div>
        {cert && <motion.img className="aw-cert-img" src={cert} alt={`${name} сертификаты`} initial={{ opacity: 0, rotate: -3, scale: 0.94 }} whileInView={{ opacity: 1, rotate: -2, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.8 }} />}
      </motion.section>

      {/* ===== 5 дағды ===== */}
      <motion.h2 className="aw-h" {...enter(0)}>Бұл сайтта қандай дағдыларды үйренесің?</motion.h2>
      <div className="aw-skills">
        {SKILL_KEYS.map((k, i) => {
          const S = SKILLS[k]
          return (
            <motion.article key={k} className="aw-skill" style={{ '--c': S.color }} {...enter(i)} whileHover={{ y: -6 }}>
              <Slot className="aw-skill-3d" camera={{ position: [0, 0, 2.55], fov: 26 }} target={[0, 0, 0]} label={S.kk}><Float amp={0.05} rot={0.3} phase={i}><EmotionGem emotion={GEM[k]} glow tint={[S.color, '#FFFFFF']} /></Float></Slot>
              <b>{S.kk}</b>
              <p>{S.what}</p>
              <div className="aw-life"><small>Өмірде қалай қолданады</small>{LIFE[k]}</div>
              <div className="aw-where">{where[k].map(([t, h]) => <a key={h} href={h} onClick={() => uiSound('tap')}>{t}</a>)}</div>
            </motion.article>
          )
        })}
      </div>

      {/* ===== Буллинг және келеңсіз жағдаяттар ===== */}
      <motion.section className="aw-cases" {...enter(0)}>
        <div className="aw-cases-head">
          <Slot className="aw-heart" camera={{ position: [0, 0, 2.4], fov: 30 }} target={[0, 0, 0]} label="Қолдау жүрегі"><Float amp={0.06} rot={0.4}><Heart3D scale={0.78} /></Float></Slot>
          <div><h2>Буллинг пен келеңсіз жағдаяттарда сайттан үйренгенді қалай қолданасың?</h2><p>Жағдаятты таңда: нақты қадамдар, не айту керек және оны сайттың қай бөлімінде жаттықтыратыны.</p></div>
        </div>
        <div className="aw-tabs" role="tablist">{CASES.map(c => <button key={c.id} role="tab" aria-selected={cs === c.id} className={cs === c.id ? 'on' : ''} onClick={() => { setCs(c.id); uiSound('tap') }}><span>{c.ic}</span>{c.t}</button>)}</div>
        <AnimatePresence mode="wait">
          <motion.div key={C.id} className="aw-case" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.35 }}>
            <ol>{C.steps.map((st, i) => <motion.li key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }}><i>{i + 1}</i>{st}</motion.li>)}</ol>
            <div className="aw-say"><Quote size={22} /><div><small>Не айтуға болады</small><b>«{C.say}»</b></div></div>
            <div className="aw-train"><Dumbbell size={17} /><small>Сайтта жаттық:</small>{C.train.map(([t, h]) => <a key={h} href={h} onClick={() => uiSound('tap')}>{t}<ArrowRight size={14} /></a>)}</div>
          </motion.div>
        </AnimatePresence>
        <p className="aw-help"><ShieldCheck size={16} />Қауіп төнсе, бірден сенімді ересекке айт. Сенім телефоны <a href="tel:150">150</a> (тегін, тәулік бойы), төтенше жағдай — <a href="tel:112">112</a>.</p>
      </motion.section>

      {/* ===== Айырмашылық ===== */}
      <motion.h2 className="aw-h" {...enter(0)}>Курсты өткен оқушы мен әдеттегі жағдайдың айырмашылығы</motion.h2>
      <div className="aw-vs">
        <div className="aw-vs-head"><span className="b">Курсқа дейін <small>жиі кездесетін әдет</small></span><span className="vs">VS</span><span className="a">Курстан кейін <small>мақсатты дағды</small></span></div>
        {COMPARE.map(([k, b, a], i) => (
          <motion.div key={k} className="aw-vs-row" {...enter(i)}>
            <div className="b">{b}</div>
            <div className="k"><b>{k}</b><ArrowRight size={18} /></div>
            <div className="a"><Check size={16} strokeWidth={3} />{a}</div>
          </motion.div>
        ))}
      </div>

      <div className="aw-grow">
        <motion.section className="aw-bars" {...enter(0)}>
          <h3>Дағдыларыңның өсуі</h3>
          <p className="aw-note">{bars.real ? (bars.before ? 'Өз нәтижең: алғашқы және соңғы өзін-өзі бағалау тесті.' : 'Өз нәтижең. Тестті тағы бір рет тапсырсаң, «дейін/кейін» салыстыру шығады.') : 'Мысал көрсеткіш. Өз нәтижеңді көру үшін өзін-өзі бағалау тестін екі рет (басында және соңында) тапсыр.'}</p>
          {SKILL_KEYS.map((k, i) => {
            const S = SKILLS[k], a = bars.after?.[k] ?? 0, b = bars.before?.[k]
            return (
              <div key={k} className="aw-bar2">
                <span>{S.short}</span>
                <div>
                  {b != null && <motion.i className="b" initial={{ width: 0 }} whileInView={{ width: b + '%' }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.08 }} />}
                  <motion.i className="a" style={{ background: S.color }} initial={{ width: 0 }} whileInView={{ width: a + '%' }} viewport={{ once: true }} transition={{ duration: 1.1, delay: 0.3 + i * 0.08 }} />
                </div>
                <b>{b != null ? `${b} → ${a}` : a}%</b>
              </div>
            )
          })}
          <div className="aw-legend">{bars.before && <span><i className="b" />Курс басында</span>}<span><i className="a" />{bars.before ? 'Қазір' : 'Нәтиже'}</span></div>
          <a className="aw-next" href="#/skills/test" onClick={() => uiSound('tap')}>Өзін-өзі бағалау тесті<ChevronRight size={17} /></a>
        </motion.section>
        <motion.section className="aw-plus" {...enter(1)}>
          <Slot className="aw-plus-3d" camera={{ position: [0, 1.95, 4.9], fov: 30 }} target={[0, 1.85, 0]} label="Қуанышты робот"><Robot pose="wave" face="joy" shadow={false} /></Slot>
          <h3>Артықшылықтары</h3>
          <div className="aw-chips">{PLUS.map((t, i) => <motion.span key={t} initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.05 * i, type: 'spring', stiffness: 260, damping: 18 }}><Sparkles size={14} />{t}</motion.span>)}</div>
        </motion.section>
      </div>

      <motion.section className="aw-cta" {...enter(0)}>
        <div><h2>{all ? 'Сен курсты аяқтадың! 🎉' : 'Курсты жалғастыр'}</h2><p>{all ? 'Енді үйренгеніңді күн сайын қолдан және досыңа көмектес.' : 'Әр модуль — өмірде қолданатын бір нақты дағды.'}</p></div>
        <a href={all ? '#/mood' : mods.find(m => !m.ok)?.href} onClick={() => uiSound('tap')}>{all ? 'Көңіл күй жолына' : 'Келесі модуль'}<ChevronRight size={18} /></a>
      </motion.section>
    </div>
  )
}

const CSS = `
.aw { padding-bottom: 20px; font-family: var(--ff-text, 'Noto Sans', sans-serif); } .aw h2, .aw h3 { font-family: var(--ff-display, 'Noto Sans', sans-serif); font-weight: 800; color: var(--ink); }
.aw-hero { display: grid; grid-template-columns: 1fr 380px; align-items: center; gap: 10px; padding: 32px 36px; border-radius: 34px; background: linear-gradient(120deg, #FFF6DD, #EAF7FF 45%, #E2F1FF); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 30px 60px -40px rgba(120,80,20,.5); overflow: hidden; }
.aw-eyebrow { display: inline-flex; align-items: center; gap: 6px; font-weight: 800; font-size: 13px; letter-spacing: .06em; color: #B07A00; }
.aw-hero h1 { margin: 8px 0 10px; font-family: var(--ff-display, 'Noto Sans', sans-serif); font-weight: 800; font-size: clamp(28px, 3.4vw, 46px); line-height: 1.1; color: #0F2537; } .aw-hero h1 span { background: linear-gradient(90deg, #56BEFF, #3E9BEA); -webkit-background-clip: text; background-clip: text; color: transparent; }
.aw-hero p { margin: 0; max-width: 600px; font-size: 16.5px; line-height: 1.5; color: #4A5C66; }
.aw-prog { display: flex; align-items: center; gap: 14px; margin-top: 18px; padding: 12px 16px; border-radius: 20px; background: rgba(255,255,255,.8); width: fit-content; }
.aw-prog b { display: block; font-size: 16px; } .aw-prog small { font-size: 13px; color: var(--muted); }
.aw-ring { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(closest-side, #fff 74%, transparent 75%), conic-gradient(#56BEFF calc(var(--p) * 1%), #E6F2FA 0); } .aw-ring b { font-size: 15px; }
.aw-hero-3d { height: 300px; }
.aw-h { margin: 30px 0 14px; font-size: clamp(21px, 2.2vw, 26px); }
.aw-mods { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.aw-mod { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 24px; background: rgba(255,255,255,.88); border: 2px solid rgba(255,255,255,.95); color: var(--ink); box-shadow: 0 14px 30px -26px rgba(40, 117, 160,.7); }
.aw-mod.ok { border-color: #A7E8CF; background: linear-gradient(120deg, #F1FFF9, #fff); }
.aw-mod-3d { flex: none; width: 70px; height: 70px; } .aw-mod-t { flex: 1; min-width: 0; } .aw-mod-t small { font-size: 12px; font-weight: 800; color: #63ADD8; } .aw-mod-t b { display: block; font-size: 15.5px; } .aw-mod-t span { display: block; font-size: 12.5px; color: var(--muted); }
.aw-bar { height: 6px; margin-top: 8px; border-radius: 999px; background: #E8F3FB; overflow: hidden; } .aw-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #56BEFF, #3E9BEA); } .aw-mod.ok .aw-bar i { background: #2FBF9A; }
.aw-ck { flex: none; min-width: 38px; height: 32px; padding: 0 8px; border-radius: 999px; display: grid; place-items: center; font-style: normal; font-weight: 800; font-size: 13px; background: #ECF8FF; color: #3EADF0; } .aw-mod.ok .aw-ck { background: #2FBF9A; color: #fff; }
.aw-cert { display: grid; grid-template-columns: 150px 1fr; align-items: center; gap: 18px; margin-top: 18px; padding: 22px 26px; border-radius: 30px; background: linear-gradient(120deg, #F0F9FF, #FFF7E3); border: 2px solid rgba(255,255,255,.95); position: relative; }
.aw-cert.on { grid-template-columns: 150px 1fr 380px; } .aw-cert-3d { height: 150px; } .aw-cert-t h2 { margin: 0 0 6px; font-size: 24px; } .aw-cert-t p { margin: 0; color: #4A5C66; }
.aw-cert-b { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; } .aw-cert-b button { display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 20px; border-radius: 16px; font-weight: 800; color: #fff; background: linear-gradient(120deg, #56BEFF, #2F9DE0); box-shadow: 0 14px 26px -16px rgba(47, 157, 224,.9); } .aw-cert-b .ghost { background: #fff; color: #2F95CF; box-shadow: none; }
.aw-cert-img { width: 100%; border-radius: 16px; box-shadow: 0 24px 50px -24px rgba(40, 117, 160,.6); border: 4px solid #fff; }
.aw-next { display: inline-flex; align-items: center; gap: 6px; margin-top: 14px; padding: 12px 18px; border-radius: 999px; background: #fff; font-weight: 800; color: #2F95CF; box-shadow: 0 10px 22px -18px rgba(40, 117, 160,.8); }
.aw-skills { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.aw-skill { display: flex; flex-direction: column; padding: 14px 16px 16px; border-radius: 26px; background: rgba(255,255,255,.9); border: 2px solid rgba(255,255,255,.95); border-top: 5px solid var(--c); box-shadow: 0 18px 34px -28px rgba(40, 117, 160,.8); }
.aw-skill-3d { height: 100px; } .aw-skill > b { font-size: 16.5px; color: var(--c); text-align: center; } .aw-skill > p { margin: 6px 0 10px; font-size: 13px; color: var(--muted); line-height: 1.45; text-align: center; }
.aw-life { padding: 10px 12px; border-radius: 16px; background: color-mix(in srgb, var(--c) 10%, white); font-size: 13.5px; line-height: 1.45; color: var(--ink); } .aw-life small { display: block; font-weight: 800; font-size: 11.5px; letter-spacing: .03em; color: var(--c); margin-bottom: 3px; text-transform: uppercase; }
.aw-where { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; padding-top: 10px; } .aw-where a { font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 999px; background: #F0F9FF; color: #2F95CF; }
.aw-cases { margin-top: 30px; padding: 24px; border-radius: 32px; background: linear-gradient(120deg, #FFF0F7, #EEF8FF 55%, #EAF5FF); border: 2px solid rgba(255,255,255,.95); }
.aw-cases-head { display: flex; align-items: center; gap: 14px; } .aw-heart { flex: none; width: 96px; height: 96px; } .aw-cases-head h2 { margin: 0; font-size: clamp(20px, 2vw, 25px); } .aw-cases-head p { margin: 4px 0 0; color: #4A5C66; }
.aw-tabs { display: flex; gap: 8px; margin-top: 16px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; } .aw-tabs::-webkit-scrollbar { display: none; }
.aw-tabs button { flex: none; display: inline-flex; align-items: center; gap: 8px; padding: 11px 16px; border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; font-weight: 700; font-size: 14px; color: var(--ink); } .aw-tabs button span { font-size: 18px; }
.aw-tabs button.on { background: linear-gradient(120deg, #56BEFF, #E0559B); color: #fff; box-shadow: 0 12px 24px -14px rgba(86, 190, 255,.9); }
.aw-case { display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; margin-top: 14px; }
.aw-case ol { grid-row: span 2; list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.aw-case li { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 18px; background: #fff; font-size: 15px; font-weight: 600; color: var(--ink); } .aw-case li i { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; color: #fff; background: linear-gradient(160deg, #56BEFF, #3E9BEA); }
.aw-say { display: flex; gap: 12px; padding: 16px; border-radius: 20px; background: linear-gradient(120deg, #56BEFF, #2F9DE0); color: #fff; } .aw-say small { display: block; opacity: .8; font-size: 12.5px; } .aw-say b { font-size: 17px; line-height: 1.35; }
.aw-train { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 14px 16px; border-radius: 20px; background: #fff; color: #2F95CF; } .aw-train small { font-weight: 800; color: var(--ink); } .aw-train a { display: inline-flex; align-items: center; gap: 4px; padding: 7px 12px; border-radius: 999px; background: #ECF8FF; font-weight: 700; font-size: 13.5px; }
.aw-help { display: block; margin: 14px 0 0; font-size: 13.5px; line-height: 1.5; color: #4A5E6E; } .aw-help svg { display: inline; vertical-align: -3px; margin-right: 6px; } .aw-help a { font-weight: 800; color: #C2185B; }
.aw-vs { padding: 18px; border-radius: 30px; background: rgba(255,255,255,.75); border: 2px solid rgba(255,255,255,.95); }
.aw-vs-head { display: grid; grid-template-columns: 1fr 70px 1fr; align-items: center; gap: 10px; margin-bottom: 10px; text-align: center; font-weight: 800; }
.aw-vs-head small { display: block; font-size: 12px; font-weight: 600; opacity: .8; } .aw-vs-head .b { padding: 12px; border-radius: 18px; background: #ECF1F4; color: #6B6880; } .aw-vs-head .a { padding: 12px; border-radius: 18px; background: linear-gradient(120deg, #56BEFF, #3E9BEA); color: #fff; }
.aw-vs-head .vs { width: 54px; height: 54px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center; background: #FFD45E; color: #3A2200; box-shadow: 0 10px 22px -12px rgba(200,140,0,.9); }
.aw-vs-row { display: grid; grid-template-columns: 1fr 210px 1fr; align-items: center; gap: 10px; margin-top: 8px; }
.aw-vs-row .b { padding: 12px 14px; border-radius: 16px; background: #F3F6F8; color: #7A7790; font-size: 14px; text-decoration: line-through; text-decoration-color: rgba(122,119,144,.45); }
.aw-vs-row .k { display: flex; align-items: center; justify-content: center; gap: 6px; text-align: center; font-size: 14px; color: #2F95CF; }
.aw-vs-row .a { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-radius: 16px; background: linear-gradient(120deg, #E8F6FF, #E3F1FF); color: var(--ink); font-size: 14px; font-weight: 600; } .aw-vs-row .a svg { flex: none; color: #2FBF9A; }
.aw-grow { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; margin-top: 16px; }
.aw-bars, .aw-plus { padding: 20px 22px; border-radius: 28px; background: rgba(255,255,255,.88); border: 2px solid rgba(255,255,255,.95); } .aw-bars h3, .aw-plus h3 { margin: 0 0 4px; font-size: 20px; }
.aw-note { margin: 0 0 12px; font-size: 13px; color: var(--muted); }
.aw-bar2 { display: grid; grid-template-columns: 110px 1fr 76px; align-items: center; gap: 10px; margin-top: 10px; } .aw-bar2 > span { font-size: 13.5px; font-weight: 700; } .aw-bar2 > b { font-size: 13px; text-align: right; color: #2F95CF; }
.aw-bar2 > div { position: relative; height: 16px; border-radius: 999px; background: #EDF5FA; overflow: hidden; } .aw-bar2 i { position: absolute; left: 0; top: 0; height: 100%; border-radius: 999px; } .aw-bar2 i.b { background: #C9D9E2; z-index: 1; height: 6px; top: 5px; } .aw-bar2 i.a { opacity: .9; }
.aw-legend { display: flex; gap: 14px; margin-top: 12px; font-size: 12.5px; color: var(--muted); } .aw-legend i { display: inline-block; width: 18px; height: 8px; border-radius: 4px; margin-right: 6px; vertical-align: middle; } .aw-legend i.b { background: #C9D9E2; } .aw-legend i.a { background: linear-gradient(90deg, #68BDF2, #3E9BEA); }
.aw-plus { display: flex; flex-direction: column; align-items: center; text-align: center; } .aw-plus-3d { width: 100%; height: 190px; }
.aw-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 8px; } .aw-chips span { display: inline-flex; align-items: center; gap: 6px; padding: 9px 13px; border-radius: 999px; background: linear-gradient(120deg, #EFF9FF, #EAF5FF); font-weight: 700; font-size: 13.5px; color: #266990; }
.aw-cta { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 18px; padding: 22px 26px; border-radius: 28px; background: linear-gradient(120deg, #56BEFF, #3E9BEA); color: #fff; }
.aw-cta h2 { margin: 0; color: #fff !important; font-size: 24px; } .aw-cta p { margin: 4px 0 0; opacity: .9; } .aw-cta a { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 14px 22px; border-radius: 999px; background: #fff; color: #2F95CF; font-weight: 800; }
@media (max-width: 1280px) { .aw-skills { grid-template-columns: repeat(3, 1fr); } .aw-cert.on { grid-template-columns: 130px 1fr; } .aw-cert-img { grid-column: 1 / -1; max-width: 560px; margin: 0 auto; } }
@media (max-width: 900px) { .aw-mods { grid-template-columns: 1fr 1fr; } .aw-grow { grid-template-columns: 1fr; } .aw-case { grid-template-columns: 1fr; } .aw-case ol { grid-row: auto; } }
@media (max-width: 760px) {
  .aw-hero { grid-template-columns: 1fr; padding: 22px 18px 6px; } .aw-hero-3d { height: 220px; } .aw-prog { width: 100%; }
  .aw-mods, .aw-skills { grid-template-columns: 1fr; } .aw-cert, .aw-cert.on { grid-template-columns: 1fr; text-align: center; padding: 18px; } .aw-cert-3d { height: 120px; } .aw-cert-b { justify-content: center; }
  .aw-cases { padding: 16px; } .aw-cases-head { flex-direction: column; text-align: center; } .aw-heart { width: 80px; height: 80px; }
  .aw-vs { padding: 12px; } .aw-vs-head { grid-template-columns: 1fr 44px 1fr; font-size: 13.5px; } .aw-vs-head .vs { width: 40px; height: 40px; font-size: 13px; }
  .aw-vs-row { grid-template-columns: 1fr 1fr; } .aw-vs-row .k { order: -1; grid-column: 1 / -1; justify-content: flex-start; margin-top: 6px; } .aw-vs-row .k svg { display: none; }
  .aw-bar2 { grid-template-columns: 90px 1fr 62px; } .aw-cta { flex-direction: column; text-align: center; }
}
`
