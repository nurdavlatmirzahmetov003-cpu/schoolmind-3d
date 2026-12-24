import React from 'react';
import {Button,Icon} from './UI.jsx';
export default function GameBriefing({title,icon='Gamepad2',steps,onStart}){
 return <section className="card game-briefing"><div className="tour-visual"><Icon name={icon} size={42}/></div><span className="pill blue">ҚЫСҚА НҰСҚАУЛЫҚ</span><h2>{title}</h2><ol className="game-quick-steps">{steps.map(s=><li key={s}>{s}</li>)}</ol><p>Асықпай оқы. Қате жауаптан кейін кеңес алып, қайта байқап көруге болады.</p><Button icon="Play" onClick={onStart}>Түсіндім, бастайық</Button></section>;
}
