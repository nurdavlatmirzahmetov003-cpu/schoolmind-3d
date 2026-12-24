import {accountOwner} from '../auth/scope'
import { useState } from 'react'
import { ArrowUpDown, CheckCheck, Download, ListTodo, Plus, Search, SlidersHorizontal, Smartphone } from 'lucide-react'
import PlannerNav from '../components/PlannerNav'
import PlannerTaskRow from '../components/PlannerTaskRow'
import TaskEditor from '../components/TaskEditor'
import Dialog from '../components/Dialog'
import { usePlanner } from '../planner/usePlanner'
import { localDate, subjects, type PlannerTask } from '../planner/model'
import { isAndroid, plannerBridge } from '../planner/repository'

export default function PlannerPage() {
  const { tasks, ready, error, busy, remove, restore, load } = usePlanner()
  const [query, setQuery] = useState(''), [subject, setSubject] = useState('all'), [status, setStatus] = useState('active'), [sort, setSort] = useState('date')
  const [editor, setEditor] = useState<PlannerTask | 'new' | null>(null), [deleting, setDeleting] = useState<PlannerTask | null>(null), [undo, setUndo] = useState<PlannerTask | null>(null), [notice, setNotice] = useState('')
  const today = localDate(), completed = tasks.filter(t => t.completed).length, overdue = tasks.filter(t => !t.completed && t.dueDate < today).length
  const filtered = tasks.filter(t => (!query || `${t.title} ${t.notes}`.toLocaleLowerCase('kk-KZ').includes(query.toLocaleLowerCase('kk-KZ'))) && (subject === 'all' || t.subject === subject) && (status === 'all' || status === 'active' && !t.completed || status === 'done' && t.completed || status === 'today' && t.dueDate === today && !t.completed || status === 'overdue' && !t.completed && t.dueDate < today)).sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'kk') : sort === 'priority' ? ['high','medium','low'].indexOf(a.priority) - ['high','medium','low'].indexOf(b.priority) || a.dueDate.localeCompare(b.dueDate) : a.dueDate.localeCompare(b.dueDate) || a.createdAt.localeCompare(b.createdAt))
  function exportTasks() {
    const content = JSON.stringify({ app: 'Informatika Quest', exportedAt: new Date().toISOString(), tasks }, null, 2)
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = `iq-planner-${today}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Жоспар файлы дайын.')
  }
  return <>
    <div className="page-head"><div><span className="eyebrow">КҮНІҢДІ ӨЗІҢ БАСҚАР</span><h1>Менің жоспарым<span className="title-dot">.</span></h1><p>Үлкен мақсаттар кішкентай қадамдардан басталады.</p></div><button className="primary" onClick={() => setEditor('new')} disabled={!ready}><Plus size={18}/> Тапсырма қосу</button></div>
    <PlannerNav/>
    <section className="planner-kpis"><article className="card"><span>Барлық тапсырма</span><strong>{tasks.length}<ListTodo/></strong></article><article className="card"><span>Бүгінгі жоспар</span><strong>{tasks.filter(t => !t.completed && t.dueDate === today).length}<span className="kpi-dot mint"/></strong></article><article className="card"><span>Орындалды</span><strong>{completed}<CheckCheck/></strong></article><article className="card"><span>Мерзімі өтті</span><strong className={overdue ? 'overdue' : ''}>{overdue}<span className="kpi-dot peach"/></strong></article></section>
    <section className="card planner-list"><div className="list-heading"><div><span className="eyebrow">БІР ҚАДАМ ЖАҚЫН</span><h2>Тапсырмалар</h2></div><div className="list-tools">{!isAndroid && <button className="secondary" onClick={exportTasks} disabled={!tasks.length}><Download size={16}/><span>Экспорт</span></button>}{isAndroid && <button className="secondary" onClick={() => { void plannerBridge.openList({owner:accountOwner()}).catch(() => setNotice('Тізімді ашу мүмкін болмады.')) }}><Smartphone size={16}/>Ықшам көрініс</button>}</div></div>
    <div className="planner-toolbar"><label className="search-field"><Search size={18}/><input aria-label="Тапсырманы іздеу" placeholder="Тапсырманы іздеу…" value={query} onChange={e => setQuery(e.target.value)}/></label><label className="filter-select"><SlidersHorizontal size={16}/><select aria-label="Пән бойынша сүзу" value={subject} onChange={e => setSubject(e.target.value)}><option value="all">Барлық пән</option>{subjects.map(s => <option key={s}>{s}</option>)}</select></label><label className="filter-select"><ArrowUpDown size={16}/><select aria-label="Сұрыптау" value={sort} onChange={e => setSort(e.target.value)}><option value="date">Мерзімі бойынша</option><option value="priority">Басымдық бойынша</option><option value="title">Атауы бойынша</option></select></label></div>
    <div className="filter-tabs" role="group" aria-label="Күй бойынша сүзу">{[['active','Белсенді'],['today','Бүгін'],['done','Орындалды'],['overdue','Мерзімі өткен'],['all','Барлығы']].map(([v,l]) => <button key={v} className={status === v ? 'active' : ''} aria-pressed={status === v} onClick={() => setStatus(v)}>{l}</button>)}</div>
    {error && <div className="error-banner" role="alert">{error}<button className="text-link" onClick={() => void load()}>Қайта жүктеу</button></div>}
    {!ready && !error ? <div className="planner-empty">Жоспар жүктелуде…</div> : filtered.length ? <div>{filtered.map(task => <PlannerTaskRow key={task.id} task={task} onEdit={() => setEditor(task)} onDelete={() => setDeleting(task)}/>)}</div> : <div className="planner-empty"><div className="empty-art"><ListTodo size={38}/><span>✦</span></div><h3>{tasks.length ? 'Бұл сүзгіде тапсырма жоқ' : 'Бірінші қадамыңды жоспарла'}</h3><p>{tasks.length ? 'Іздеу сөзін немесе сүзгілерді өзгертіп көр.' : 'Сабақ, жоба немесе жеке мақсат — бәрін бір жерде сақта.'}</p><button className="secondary" onClick={() => tasks.length ? (setStatus('all'),setQuery(''),setSubject('all')) : setEditor('new')}>{tasks.length ? 'Сүзгілерді тазалау' : 'Алғашқы тапсырманы қосу'}</button></div>}
    <footer className="list-footer"><span>{filtered.length} тапсырма көрсетілді</span><span><span className="online-dot"/>Өзгерістер автоматты сақталады</span></footer></section>
    {(notice || undo) && <div className="toast" role="status"><span>{undo ? 'Тапсырма өшірілді' : notice}</span>{undo && <button disabled={busy} onClick={async () => { if (await restore(undo)) { setUndo(null); setNotice('Тапсырма қайтарылды.') } }}>Қайтару</button>}<button aria-label="Хабарламаны жабу" onClick={() => {setNotice('');setUndo(null)}}>×</button></div>}
    {editor && <TaskEditor task={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)} onSaved={() => {setEditor(null);setNotice('Тапсырма сақталды.')}}/>}
    {deleting && <Dialog title="Тапсырманы өшіру керек пе?" onClose={() => setDeleting(null)} busy={busy}><p className="dialog-copy">«{deleting.title}» тапсырмасы жоспардан өшіріледі. Өшіргеннен кейін қайтаруға болады.</p><div className="dialog-actions"><button className="secondary" disabled={busy} onClick={() => setDeleting(null)}>Болдырмау</button><button className="danger" disabled={busy} onClick={async () => { const deleted = await remove(deleting.id); if (deleted) {setUndo(deleted);setNotice('');setDeleting(null)} }}>Өшіру</button></div></Dialog>}
  </>
}
