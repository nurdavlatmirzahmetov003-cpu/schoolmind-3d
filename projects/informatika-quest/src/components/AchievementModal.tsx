import { useEffect } from 'react'
import { motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import type { Badge } from '../types'
export default function AchievementModal({badge,onClose}:{badge:Badge;onClose:()=>void}){useEffect(()=>{confetti({particleCount:130,spread:80,origin:{y:.65},colors:['#34b1ef','#69c5f3','#66f3b8']});Haptics.impact({style:ImpactStyle.Heavy}).catch(()=>{})},[]);return <div className="modal-backdrop" role="dialog" aria-modal="true"><motion.div className="achievement-modal" initial={{scale:.65,opacity:0}} animate={{scale:1,opacity:1}}><span className="huge-badge">{badge.icon}</span><span className="eyebrow">🏆 ЖАҢА ЖЕТІСТІК!</span><h2>{badge.name}</h2><p>{badge.description}</p><button className="primary" onClick={onClose}>Керемет!</button></motion.div></div>}
