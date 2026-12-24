import localforage from 'localforage'
import type {StudyProject} from './model'
const db=localforage.createInstance({name:'iq-study-studio-1',storeName:'projects'})
const key=(owner:string,id:string)=>JSON.stringify([owner,id])
export async function listProjects(owner:string){const list:StudyProject[]=[];await db.iterate<StudyProject,void>((p,k)=>{try{if(JSON.parse(k)[0]===owner)list.push(p)}catch{}});return list.sort((a,b)=>b.updated.localeCompare(a.updated))}
export async function saveProject(owner:string,p:StudyProject){if(!owner)throw Error('Алдымен аккаунтқа кіріңіз.');if(!p.title.trim()||p.title.length>160)throw Error('Атауы 1–160 таңба болсын.');if(p.text.length>200000)throw Error('Мәтін 200 000 таңбадан аспасын.');await db.setItem(key(owner,p.id),{...p,title:p.title.trim(),updated:new Date().toISOString()})}
export async function deleteProject(owner:string,id:string){await db.removeItem(key(owner,id))}
