import { initials } from '../utils/score'
export default function Avatar({name,src,size=52}:{name:string;src:string|null;size?:number}){return src?<img className="avatar" style={{width:size,height:size}} src={src} alt={`${name} аватары`}/>:<div className="avatar initials" style={{width:size,height:size,fontSize:size*.3}}>{initials(name)}</div>}
