
import React, { useEffect, useRef, useState } from 'react';
import { Button, Icon } from '../components/UI.jsx';
import { read, storageFor } from '../guest.js';
import { useGame } from '../store.jsx';
import { GameMessage, OptionButtons } from './ArcadeUI.jsx';
import { GrowthRace, RobotQuest, VolumeWorkshop } from './LearningGames.jsx';
import { CoordinateGates, DataVault, ScoreFactory, SignalRover } from './SystemsGames.jsx';
import { missions } from './missions.js';
import './seven.css';

const base = '#7-masele';
const storageKey = 'quest-seven-arcade-v1';
const games = {
  ranking: GrowthRace, points: VolumeWorkshop, feedback: RobotQuest, connection: SignalRover,
  workload: ScoreFactory, objective: CoordinateGates, privacy: DataVault,
};
const questions = {
  ranking: [
    'Оқушы өткенде 3, бүгін 6 тапсырма орындады. Оның жеке тақтасында қандай көрсеткіш пайдалы?',
    ['Сыныптағы үздіктің аты', '3-тен 6-ға өсуі және келесі мақсаты', 'Тек рейтингтегі орны'], 1,
    'Екі әрекетті салыстырғанда оқушы өз өсімін көріп, келесі мақсатын жоспарлай алады.',
  ],
  points: [
    'Текшенің әр қыры 3 есе ұзарса, оның көлемі қалай өзгереді?',
    ['3 есе өседі', '9 есе өседі', '27 есе өседі'], 2,
    'Текшенің үш өлшемі де 3 есе ұзарды. Сондықтан 3 × 3 × 3 = 27.',
  ],
  feedback: [
    'Оқушы тағы қателесті. Қай әрекет оған шешімін өз бетімен түзетуге көмектеседі?',
    ['Қате қадамды көрсетіп, жаңа ишара беріп, тағы бір мүмкіндік беру', 'Тапсырманы жабу', 'Ұпайын ғана азайту'], 0,
    'Қате қадамды атап, келесі әрекетті көрсету оқушыға не істеу керегін түсіндіреді.',
  ],
  connection: [
    'Оқушы тапсырманы жүктеп алды, бірақ байланыс қайта үзілді. Қай шарт оған көмектеседі?',
    ['30 секундтық таймерді бастау', 'Жүктелген мәтінді уақыт шектеусіз ашық қалдыру', 'HD бейнені қайта жүктеу'], 1,
    'Жеңіл мәтін мен уақыт шектеуінің болмауы байланыс әлсірегенде тапсырманы жалғастыруға көмектеседі.',
  ],
  workload: [
    'Бір дұрыс жауап 10 ұпай. Бейдж 30 ұпайдан беріледі. Төрт дұрыс жауап келгенде жүйе не шығарады?',
    ['30 ұпай және бейдж', '40 ұпай, бейдж жоқ', '40 ұпай және бейдж'], 2,
    '4 × 10 = 40. Бұл 30 ұпайлық межеден жоғары, сондықтан бейдж беріледі.',
  ],
  objective: [
    'Мақсат · Y осімен −2. Бастапқы нүкте (4, 3, 2). Қай нәтиже мақсатқа жеткенді дәлелдейді?',
    ['(4, 1, 2)', '(2, 3, 2)', '(4, 3, 0)'], 0,
    'Тек Y мәні өзгереді. 3 − 2 = 1, ал X пен Z сақталады.',
  ],
  privacy: [
    'Сыныпта бүкіл топтың жетістігін көрсеткің келеді. Қай нұсқа жеке нәтижелерді ашпайды?',
    ['Аты-жөнімен жеке ұпайларды шығару', 'Топтың жиынтық нәтижесін ғана көрсету', 'Телефон нөмірін және ұпайды жариялау'], 1,
    'Жиынтық нәтиже бүкіл топты сипаттайды. Ол жеке оқушының ұпайын көрсетпейді.',
  ],
};

function readBadges(storage) {
  try {
    const saved = JSON.parse(read(storage, storageKey));
    return Array.isArray(saved) ? missions.filter(item => saved.includes(item.id)).map(item => item.id) : [];
  } catch {
    return [];
  }
}

const gameIdFromHash = () => window.location.hash.startsWith(base + '/') ? window.location.hash.slice(base.length + 1) : '';

function ArcadeHall({ completed }) {
  return (
    <>
      <header className="arc-hero">
        <div>
          <span className="arc-label"><Icon name="Gamepad2" size={19} /> 3D MODEL QUEST</span>
          <h1>7 мәселе</h1>
          <p>Оқу платформасындағы жеті мәселені жеті ойын арқылы шеш. Кез келген ойынды таңда, тапсырманы орында және қорытынды сұраққа жауап бер.</p>
        </div>
        <div className="arc-total">
          <span className="arc-label"><Icon name="Trophy" size={18} /> МИССИЯ БЕЛГІЛЕРІ</span>
          <strong>{completed.length}<small> / {missions.length}</small></strong>
          <progress value={completed.length} max={missions.length} aria-label="Аяқталған ойындар" />
          <span>{completed.length === missions.length ? 'Жеті ойынның бәрі аяқталды' : 'Әр ойыннан бір белгі жина'}</span>
        </div>
      </header>
      <div className="arc-hall-heading"><h2>Ойындар картасы</h2><span>Барлығы ашық · Уақыт шектеусіз</span></div>
      <div className="arc-gallery">
        {missions.map((item, index) => (
          <a className="arc-card" href={base + '/' + item.id} key={item.id} style={{ '--arc-accent': item.color }}>
            <div className="arc-card-image">
              <img src={'/seven/' + item.id + '.webp'} width="1200" height="600" alt="" loading={index < 3 ? 'eager' : 'lazy'} decoding="async" />
              <span className="arc-card-number">{String(index + 1).padStart(2, '0')}</span>
              {completed.includes(item.id) && <span className="arc-card-done"><Icon name="Check" size={16} /> Аяқталды</span>}
            </div>
            <div className="arc-card-body">
              <span className="arc-card-kind"><Icon name={item.icon} size={17} /> {item.kind}</span>
              <h3>{item.title}</h3>
              <p>{item.problem}</p>
              <span className="arc-card-arrow"><Icon name="ArrowRight" size={19} /></span>
            </div>
          </a>
        ))}
      </div>
    </>
  );
}

function TransferQuiz({ item, confirm }) {
  const [notice, setNotice] = useState('');
  const [passed, setPassed] = useState(false);
  const [question, options, answer, explanation] = questions[item.id];

  function choose(index) {
    if (index !== answer) {
      setNotice('Ойындағы әрекетіңді еске түсіріп, тағы бір жауап таңда.');
      return;
    }
    setPassed(true);
    setNotice(explanation);
  }

  return (
    <div className="arc-quiz">
      <span className="arc-label"><Icon name="BrainCircuit" size={18} /> ҚЫСҚА ТЕСТ</span>
      <h2 tabIndex={-1} data-arc-heading>Шешімді жаңа жағдайда қолдан</h2>
      <p>{question}</p>
      {!passed && <OptionButtons options={options.map((label, index) => [index, label])} choose={choose} />}
      <GameMessage message={notice} positive={passed} />
      {passed && <Button type="button" icon="Trophy" onClick={confirm}>Миссия белгісін алу</Button>}
    </div>
  );
}

function GameRoom({ item, completed, award }) {
  const [phase, setPhase] = useState('play');
  const [run, setRun] = useState(0);
  const panel = useRef(null);
  const Game = games[item.id];
  const number = missions.indexOf(item) + 1;
  const next = missions.find(game => game.id !== item.id && !completed.includes(game.id));

  useEffect(() => {
    if (phase !== 'play') panel.current?.querySelector('[data-arc-heading]')?.focus();
  }, [phase]);

  return (
    <div className="arc-room" style={{ '--arc-accent': item.color }}>
      <a className="arc-back" href={base}><Icon name="ArrowLeft" size={19} /> Ойындар картасы</a>
      <header className="arc-banner">
        <img src={'/seven/' + item.id + '.webp'} width="1200" height="600" alt="" />
        <div className="arc-banner-text">
          <span className="arc-label"><Icon name={item.icon} size={19} /> {String(number).padStart(2, '0')} / 07 · {item.kind}</span>
          <h1>{item.title}</h1>
          <p>{item.description}</p>
        </div>
      </header>
      <details className="arc-problem">
        <summary><Icon name="Lightbulb" size={19} /><b>Шешілетін мәселе</b><span>{item.problem}</span></summary>
        <p>{item.reason}</p>
      </details>
      <section className="arc-panel" ref={panel} aria-label={item.title + ' ойын алаңы'}>
        {phase === 'play' && <Game key={run} finish={() => setPhase('quiz')} />}
        {phase === 'quiz' && <TransferQuiz item={item} confirm={() => { award(item.id); setPhase('done'); }} />}
        {phase === 'done' && (
          <div className="arc-win">
            <span className="arc-win-medal"><Icon name="Trophy" size={40} /></span>
            <h2 tabIndex={-1} data-arc-heading>Миссия белгісі ашылды!</h2>
            <p>{item.result}</p>
            <div className="arc-actions">
              {next && <a className="btn primary" href={base + '/' + next.id}>Келесі ойын <Icon name="ArrowRight" size={19} /></a>}
              <a className={'btn ' + (next ? 'secondary' : 'primary')} href={base}>Ойындар картасы</a>
              <Button type="button" variant="ghost" icon="RotateCcw" onClick={() => { setRun(run + 1); setPhase('play'); }}>Қайта ойнау</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SevenMissions() {
  const { state } = useGame();
  const storage = storageFor(state.guest);
  const [completed, setCompleted] = useState(() => readBadges(storage));
  const [id, setId] = useState(gameIdFromHash);
  const item = missions.find(game => game.id === id);

  useEffect(() => {
    const navigate = () => setId(gameIdFromHash());
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [id]);

  function award(mission) {
    const earned = readBadges(storage);
    const next = [...new Set([...earned, ...completed, mission])];
    setCompleted(next);
    try { storage?.setItem(storageKey, JSON.stringify(next)); } catch { /* Current session remains playable. */ }
  }

  return (
    <section className="arcade-page" aria-label="7 мәселе">
      {item ? <GameRoom key={item.id} item={item} completed={completed} award={award} /> : <ArcadeHall completed={completed} />}
    </section>
  );
}
