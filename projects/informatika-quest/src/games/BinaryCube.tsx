import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh } from 'three'
function Cube({x,onClick,active}:{x:number;onClick:()=>void;active:boolean}){const ref=useRef<Mesh>(null);useFrame((_,d)=>{if(ref.current){ref.current.rotation.x+=d*.25;ref.current.rotation.y+=d*.4}});return <mesh ref={ref} position={[x,0,0]} onClick={onClick}><boxGeometry args={[1.05,1.05,1.05]}/><meshStandardMaterial color={active?'#34e6ab':'#32afee'} emissive={active?'#0b7a55':'#125b80'} emissiveIntensity={.7}/></mesh>}
export default function BinaryScene({bits,toggle}:{bits:number[];toggle:(i:number)=>void}){return <><ambientLight intensity={1.2}/><pointLight position={[2,3,4]} intensity={15} color="#61c2f2"/>{bits.map((b,i)=><Cube key={i} x={(i-1)*1.55} active={!!b} onClick={()=>toggle(i)}/>)}</>}
