import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { tasks } from '../data/tasks'
import type { TaskId, TaskResult } from '../types'

function ChartTip({ active, payload, label }: { active?: boolean; payload?: { value: number; payload: { full: string } }[]; label?: string }) {
  if (!active || !payload?.length) return null
  const row = payload[0]
  return (
    <div className="chart-tip" role="status">
      <b>{row.payload.full || label}</b>
      <span>{row.value} / 10</span>
    </div>
  )
}

function PieTip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip" role="status">
      <b>{payload[0].name}</b>
      <span>{payload[0].value}</span>
    </div>
  )
}

export default function AnalyticsCharts({ results }: { results: Partial<Record<TaskId, TaskResult>> }) {
  const data = tasks.map(t => ({
    name: t.title.split(' ')[0],
    full: t.title,
    score: results[t.id]?.score ?? 0,
    color: t.color,
    done: Boolean(results[t.id]),
  }))
  const correct = Object.values(results).reduce((s, r) => s + r.correct, 0)
  const incorrect = Object.values(results).reduce((s, r) => s + r.incorrect, 0)
  const answers = correct + incorrect
  const barSummary = data.map(d => `${d.full}: ${d.done ? `${d.score} балл` : 'орындалмаған'}`).join('. ')
  const pieData = [
    { name: 'Дұрыс', value: correct, color: '#25d69b' },
    { name: 'Қате', value: incorrect, color: '#6fbcf3' },
  ]

  return (
    <div className="chart-stack">
      <article className="chart-card card">
        <h3>Тақырыптар бойынша ұпай</h3>
        <p className="chart-caption">Әр бағыттағы 10 балдық нәтиже. Нөл — әлі өтілмеген тапсырма.</p>
        <div className="chart-frame" role="img" aria-label={barSummary}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} barSize={28} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(36,200,255,.08)' }} />
              <Bar dataKey="score" radius={[8, 8, 0, 0]} name="Ұпай">
                {data.map(d => <Cell key={d.full} fill={d.color} fillOpacity={d.done ? 1 : 0.28} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>

      <article className="chart-card card">
        <h3>Жауап дәлдігі</h3>
        <p className="chart-caption">Барлық аяқталған тесттердегі дұрыс және қате жауаптар.</p>
        {answers === 0 ? (
          <div className="chart-empty" role="status">Жауап статистикасы пайда болуы үшін тестті аяқтаңыз.</div>
        ) : (
          <div className="pie-wrap">
            <div className="chart-frame" role="img" aria-label={`Дұрыс ${correct}, қате ${incorrect}`}>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" innerRadius={58} outerRadius={88} paddingAngle={3} stroke="none">
                    {pieData.map(d => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip content={<PieTip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="pie-legend">
              {pieData.map(d => (
                <li key={d.name}>
                  <i style={{ background: d.color }} />
                  <span>{d.name}</span>
                  <b>{d.value}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  )
}
