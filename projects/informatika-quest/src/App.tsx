import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import Layout from './components/Layout'
import WelcomeScreen from './components/WelcomeScreen'
import { useAppStore } from './store/useAppStore'
import { usePlanner } from './planner/usePlanner'
import { useFocus } from './planner/useFocus'
import { isAndroid, plannerBridge } from './planner/repository'
import AuthPage from './pages/AuthPage'
import { useSession } from './auth/session'
import { useQuest } from './quest/useQuest'
const StudyStudioPage=lazy(()=>import('./pages/StudyStudioPage'))
const RewardsPage=lazy(()=>import('./pages/RewardsPage'))
const StreakPage=lazy(()=>import('./pages/StreakPage'))
const MapPage=lazy(()=>import('./pages/MapPage'))
const CollectionPage=lazy(()=>import('./pages/CollectionPage'))
const LeaguePage=lazy(()=>import('./pages/LeaguePage'))
const AssistantPage=lazy(()=>import('./pages/AssistantPage'))
const Dashboard=lazy(()=>import('./pages/Dashboard'))
const TasksPage=lazy(()=>import('./pages/TasksPage'))
const TaskDetail=lazy(()=>import('./pages/TaskDetail'))
const UnityPage=lazy(()=>import('./pages/UnityPage'))
const GamesPage=lazy(()=>import('./pages/GamesPage'))
const AchievementsPage=lazy(()=>import('./pages/AchievementsPage'))
const ProfilePage=lazy(()=>import('./pages/ProfilePage'))
const StatisticsPage=lazy(()=>import('./pages/StatisticsPage'))
const ReflectionPage=lazy(()=>import('./pages/ReflectionPage'))
const CertificatePage=lazy(()=>import('./pages/CertificatePage'))
const PlannerPage=lazy(()=>import('./pages/PlannerPage'))
const CalendarPage=lazy(()=>import('./pages/CalendarPage'))
const FocusPage=lazy(()=>import('./pages/FocusPage'))
const JoinStudentPage=lazy(()=>import('./pages/JoinStudentPage'))
const ClassroomPage=lazy(()=>import('./pages/ClassroomPage'))
function Routed(){const actualLocation=useLocation();const design=import.meta.env.DEV?new URLSearchParams(window.location.search).get('design'):null;const location=design&&design!=='auth'?{...actualLocation,pathname:'/'+design}:actualLocation;useEffect(()=>{window.scrollTo(0,0)},[location.pathname]);return <Layout><AnimatePresence mode="wait"><motion.main key={location.pathname} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.15}}><Suspense fallback={<div className="card" style={{padding:30}} role="status">Жүктелуде…</div>}><Routes location={location}><Route path="/studio" element={<StudyStudioPage/>}/><Route path="/" element={<Dashboard/>}/><Route path="/tasks" element={<TasksPage/>}/><Route path="/tasks/:id" element={<TaskDetail/>}/><Route path="/games" element={<GamesPage/>}/><Route path="/unity" element={<UnityPage/>}/><Route path="/achievements" element={<AchievementsPage/>}/><Route path="/profile" element={<ProfilePage/>}/><Route path="/statistics" element={<StatisticsPage/>}/><Route path="/reflection" element={<ReflectionPage/>}/><Route path="/certificate" element={<CertificatePage/>}/><Route path="/planner" element={<PlannerPage/>}/><Route path="/calendar" element={<CalendarPage/>}/><Route path="/focus" element={<FocusPage/>}/><Route path="/classroom" element={<ClassroomPage/>}/><Route path="/admin" element={<ClassroomPage admin/>}/><Route path="/rewards" element={<RewardsPage/>}/><Route path="/streak" element={<StreakPage/>}/><Route path="/map" element={<MapPage/>}/><Route path="/collection" element={<CollectionPage/>}/><Route path="/league" element={<LeaguePage/>}/><Route path="/assistant" element={<AssistantPage/>}/><Route path="*" element={<Dashboard/>}/></Routes></Suspense></motion.main></AnimatePresence></Layout>}
export default function App(){
 const [splash,setSplash]=useState(true),[finished,setFinished]=useState(false),theme=useAppStore(s=>s.theme)
 const session=useSession(),location=useLocation();const join=/^\/join\/([a-f0-9]{48})$/.exec(location.pathname)
 useEffect(()=>{void useSession.getState().boot()},[])
 useEffect(()=>{setSplash(true)},[session.user?.uid])
 const dismissWelcome=useCallback(()=>setSplash(false),[])
 useEffect(()=>{document.documentElement.classList.toggle('dark',theme==='dark');if(Capacitor.isNativePlatform())void StatusBar.setStyle({style:theme==='dark'?Style.Dark:Style.Light}).catch(()=>{})},[theme])
 useEffect(()=>{
  if(!session.user)return
  void usePlanner.getState().load()
  const refresh=()=>{if(document.visibilityState==='visible')void usePlanner.getState().load()}
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
  const listener=isAndroid?plannerBridge.addListener('changed',()=>void usePlanner.getState().load()):null
  return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);void listener?.then(l=>l.remove())}
 },[session.user?.uid])
 useEffect(()=>{
  if(!session.user)return
  function tick(){const focused=useFocus.getState().mode==='focus';if(useFocus.getState().tick()){setFinished(true);if(focused){const s=useFocus.getState().sessions.slice(-1)[0];if(s)useQuest.getState().record({id:'focus:'+s.id,kind:'focus',xp:30,correct:0})}}}
  tick();const interval=setInterval(tick,1000);return()=>clearInterval(interval)
 },[session.user?.uid])
 if(import.meta.env.DEV&&new URLSearchParams(window.location.search).get('design')==='auth')return <AuthPage/>
 if(!session.ready)return <div className="app-loading"><img src="quest-logo.svg" alt=""/><span>Оқу кеңістігің дайындалуда…</span></div>
 if(join)return <Suspense fallback={<p>Студент ақпараты ашылуда…</p>}><JoinStudentPage token={join[1]}/></Suspense>
 if(!session.user)return <AuthPage/>
 return <><AnimatePresence mode="wait">{splash?<WelcomeScreen key="s" onContinue={dismissWelcome}/>:<Routed key="r"/>}</AnimatePresence>{finished&&<div className="toast" role="status"><span>Сессия аяқталды. Өзіңе тынығуға уақыт бер!</span><button aria-label="Хабарламаны жабу" onClick={()=>setFinished(false)}>×</button></div>}</>
}
