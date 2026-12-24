
import React, { useState } from 'react';
import { Button, Icon } from '../components/UI.jsx';
import Scene from '../components/Scene.jsx';
import { GameHud, GameMessage, OptionButtons } from './ArcadeUI.jsx';

const heats = [
  [['Арман', 6, 6], ['Айша', 2, 5], ['Аян', 4, 5]],
  [['Аян', 3, 4], ['Арман', 5, 6], ['Дана', 1, 4]],
  [['Мирас', 1, 5], ['Дана', 4, 6], ['Айша', 4, 5]],
];

export function GrowthRace({ finish }) {
  const [heat, setHeat] = useState(0);
  const [boost, setBoost] = useState('');
  const [message, setMessage] = useState('');
  const lanes = heats[heat];
  const record = Math.max(...lanes.map(([, before, after]) => after - before));

  function launch(name, before, after) {
    const gain = after - before;
    if (gain !== record) {
      setMessage(name + ' ' + gain + ' тапсырмаға ілгеріледі. Қалған екі жолақтағы айырманы да есепте.');
      return;
    }
    setBoost(name);
    setMessage(name + ' жеке нәтижесін ' + gain + ' тапсырмаға жақсартты. Қуат зымыранға жетті!');
  }

  function next() {
    if (heat === heats.length - 1) { finish(); return; }
    setHeat(heat + 1);
    setBoost('');
    setMessage('');
  }

  return (
    <div className="arc-race">
      <GameHud label="Ұшу айналымы" value={heat + 1} max={heats.length} />
      <p className="arc-instruction">Сандар орындалған тапсырмалар санын көрсетеді. «Бүгін» мәнінен «Бұрын» мәнін азайт. Өсімі ең үлкен зымыранды бас.</p>
      <div className="arc-racetrack">
        {lanes.map(([name, before, after]) => (
          <button type="button" key={name} className={'arc-lane' + (boost === name ? ' is-boosted' : '')} disabled={!!boost}
            aria-label={name + ', бұрын ' + before + ', бүгін ' + after + '. Қуат беру'} onClick={() => launch(name, before, after)}>
            <div className="arc-lane-info"><b>{name}</b><span>Бұрын {before}/6 → Бүгін {after}/6</span></div>
            <span className="arc-flightline" aria-hidden="true">
              <i style={{ left: (before * 100 / 6) + '%' }} />
              <span className="arc-flight-ship" style={{ left: (after * 100 / 6) + '%' }}><Icon name="Rocket" size={24} /></span>
            </span>
          </button>
        ))}
      </div>
      <GameMessage message={message} positive={!!boost} />
      {boost && <Button type="button" icon="ArrowRight" onClick={next}>{heat < heats.length - 1 ? 'Келесі айналым' : 'Бәйгені аяқтау'}</Button>}
    </div>
  );
}

const orders = [
  { name: 'Сенсор қорабы', original: 4, target: 8 },
  { name: 'Мұнараның модулі', original: 6, target: 18 },
];

export function VolumeWorkshop({ finish }) {
  const [order, setOrder] = useState(0);
  const [factor, setFactor] = useState(1);
  const [volume, setVolume] = useState('');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');
  const { name, original, target } = orders[order];
  const edge = original * factor;
  const unit = 2 / Math.max(original, edge);
  const models = [
    { id: 'source', type: 'cube', position: [-1.3, original * unit / 2, 0], scale: Array(3).fill(original * unit), color: '#647be6' },
    { id: 'product', type: 'cube', position: [1.05, edge * unit / 2, 0], scale: Array(3).fill(edge * unit), color: '#0ab49e' },
  ];

  function inspect(event) {
    event.preventDefault();
    if (edge !== target) {
      setMessage('Өлшеуіш ' + edge + ' см көрсетіп тұр. Тапсырысқа ' + target + ' см керек. Масштабты өзгерт.');
    } else if (Number(volume) !== target ** 3) {
      setMessage('Қыр дәл келді. Көлем үшін оның ұзындығын үш рет көбейт: қыр × қыр × қыр.');
    } else {
      setVerified(true);
      setMessage('Сапа тексерісінен өтті. ' + target + ' × ' + target + ' × ' + target + ' = ' + target ** 3 + ' см³.');
    }
  }

  function next() {
    if (order === orders.length - 1) { finish(); return; }
    setOrder(order + 1);
    setFactor(1);
    setVolume('');
    setVerified(false);
    setMessage('');
  }

  return (
    <div>
      <GameHud label="Тапсырыс" value={order + 1} max={orders.length} />
      <div className="arc-board-grid">
        <div className="arc-model">
          <Scene objects={models} selected="product" description="Бастапқы текше мен масштабталатын дайын үлгі" />
          <div className="arc-model-caption"><span>Бастапқы · {original} см</span><strong>Өлшеуіш · {edge} см</strong></div>
        </div>
        <form className="arc-console" onSubmit={inspect}>
          <h3>{name}</h3>
          <p>Тапсырыс қыры · <strong>{target} см</strong></p>
          <label>Масштаб · ×{factor}
            <input type="range" min="1" max="4" step="1" value={factor} disabled={verified}
              onChange={event => { setFactor(Number(event.target.value)); setMessage(''); }} />
          </label>
          <label>Дайын үлгінің көлемі (см³)
            <input type="number" min="1" max="32768" step="1" required value={volume} disabled={verified}
              onChange={event => { setVolume(event.target.value); setMessage(''); }} />
          </label>
          {verified
            ? <Button type="button" icon="ArrowRight" onClick={next}>{order < orders.length - 1 ? 'Келесі тапсырыс' : 'Тапсырыстарды тапсыру'}</Button>
            : <Button type="submit" icon="ScanSearch">Сапасын тексеру</Button>}
        </form>
      </div>
      <GameMessage message={message} positive={verified} />
    </div>
  );
}

const incidents = [
  {
    title: 'Масштабтау модулі', brief: 'Робот 8 см қырды 3 есе үлкейтуі керек. Ол 11 см деп жауап берді.',
    evidence: 'Роботтың есебі · 8 + 3 = 11',
    hints: [['ban', 'Қате. Терминалды жап.'], ['coordinates', 'Y осін тексер.'], ['multiply', 'Қырға 3 қосып қойдың. 3 есе үлкейту үшін 8-ді 3-ке көбейт.']],
    correctHint: 'multiply', retry: 'Роботқа дұрыс ұзындықты таңдауға көмектес.',
    options: [['11', '11 см'], ['24', '24 см'], ['64', '64 см']], answer: '24',
    correction: '8 × 3 = 24 см. Робот қосу амалын көбейтуге ауыстырды.',
    tip: 'Өлшемді 3 есе өзгерту үшін 8 × 3 амалын тексер.',
  },
  {
    title: 'Координата модулі', brief: 'Бастапқы нүкте (2, 4, 1). Робот X осімен +2 жылжуы керек, бірақ (2, 6, 1) нүктесіне барды.',
    evidence: 'Роботтың есебі · Y: 4 + 2 = 6',
    hints: [['axis', '2 бірлікті Y-ке қосып қойдың. X-ті өзгерт, Y және Z-ті сол күйінде қалдыр.'], ['ban', 'Қате. Басынан баста.'], ['multiply', 'Барлық координатаны 2-ге көбейт.']],
    correctHint: 'axis', retry: 'Роботты дұрыс нүктеге бағытта.',
    options: [['all', '(4, 6, 3)'], ['y', '(2, 6, 1)'], ['x', '(4, 4, 1)']], answer: 'x',
    correction: 'Робот (4, 4, 1) нүктесіне жетті. Тек X мәні өзгерді.',
    tip: 'X = 2 + 2. Y мен Z бастапқы 4 және 1 мәндерін сақтайды.',
  },
];

export function RobotQuest({ finish }) {
  const [incident, setIncident] = useState(0);
  const [phase, setPhase] = useState('diagnose');
  const [message, setMessage] = useState('');
  const current = incidents[incident];

  function diagnose(hint) {
    if (hint !== current.correctHint) {
      setMessage('Робот осы хабарламадан қатесін қалай түзету керегін таба алмады. Оның есептеу жолын қайта қара.');
      return;
    }
    setPhase('retry');
    setMessage('Ишара жеткізілді. Робот қайта жауап бере алады.');
  }

  function retry(answer) {
    if (answer !== current.answer) { setMessage(current.tip); return; }
    setPhase('fixed');
    setMessage(current.correction);
  }

  function next() {
    if (incident === incidents.length - 1) { finish(); return; }
    setIncident(incident + 1);
    setPhase('diagnose');
    setMessage('');
  }

  return (
    <div>
      <GameHud label="Жөндеу терминалы" value={incident + 1} max={incidents.length} />
      <div className="arc-board-grid arc-robot-grid">
        <div className={'arc-robot ' + phase}>
          <Icon name="Bot" size={74} />
          <span>{phase === 'fixed' ? 'МОДУЛЬ ЖӨНДЕЛДІ' : phase === 'retry' ? 'ҚАЙТА ТЕКСЕРУ' : 'АҚАУ ТАБЫЛДЫ'}</span>
          <code>{current.evidence}</code>
        </div>
        <div className="arc-console">
          <h3>{current.title}</h3>
          <p>{current.brief}</p>
          {phase === 'diagnose' && <><b>Роботқа қандай ишара жібересің?</b><OptionButtons options={current.hints} choose={diagnose} /></>}
          {phase === 'retry' && <><b>{current.retry}</b><OptionButtons options={current.options} choose={retry} /></>}
          {phase === 'fixed' && <Button type="button" icon="ArrowRight" onClick={next}>{incident === 0 ? 'Келесі терминал' : 'Жөндеуді аяқтау'}</Button>}
        </div>
      </div>
      <GameMessage message={message} positive={phase === 'fixed'} />
    </div>
  );
}
