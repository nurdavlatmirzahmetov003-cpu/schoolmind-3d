import records from './sampleTen.json'
export const sampleTen=records
export const sampleClassId='quest-sample-class-10'
export const publicSite='https://informatika-quest-studio.example.com'
export const sampleFor=(id:string)=>sampleTen.find(s=>s.id===id)
export const sampleLink=(id:string)=>{const s=sampleFor(id);if(!s)throw Error('Үлгі студент табылмады.');return publicSite+'/#/join/'+s.token}
export function readSampleQR(text:string){let u:URL;try{u=new URL(text.trim())}catch{throw Error('Студенттің QR сілтемесі қажет.')}if(u.origin!==publicSite)throw Error('Бұл Quest студентінің сілтемесі емес.');const match=/^#\/join\/([a-f0-9]{48})$/.exec(u.hash);const s=match?sampleTen.find(s=>s.token===match[1]):null;if(!s)throw Error('QR сілтемесі жарамсыз.');return s}
