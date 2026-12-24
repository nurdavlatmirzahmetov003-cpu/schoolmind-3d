import { motion } from 'framer-motion'
import type { Badge, TaskResult } from '../types'
import { Lock, CheckCircle2 } from 'lucide-react'
import { prettyDate } from '../utils/score'
export default function BadgeCard({badge,result}:{badge:Badge;result?:TaskResult}){return <motion.article whileHover={result?{y:-5}:undefined} className={`badge-card ${result?'unlocked':'locked'}`} style={{'--badge':badge.color} as React.CSSProperties}><div className="badge-icon">{result?badge.icon:<Lock/>}</div><div><span className="eyebrow">{result?'АЛЫНДЫ':'ҚҰЛЫПТАУЛЫ'}</span><h3>{badge.name}</h3><p>{badge.description}</p>{result&&<small><CheckCircle2/> {prettyDate(result.completedAt)}</small>}</div></motion.article>}
