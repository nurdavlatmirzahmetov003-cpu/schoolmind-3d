
import React, { useState } from 'react';
import { Button, Icon } from '../components/UI.jsx';
import Scene from '../components/Scene.jsx';
import { GameHud, GameMessage } from './ArcadeUI.jsx';

const stations = {
  base: { name: 'База', x: 13, y: 51, icon: 'Rocket' },
  ridge: { name: 'Жота', x: 36, y: 23, icon: 'Zap' },
  valley: { name: 'Аңғар', x: 36, y: 76, icon: 'MapPin' },
  relay: { name: 'Бекет', x: 62, y: 51, icon: 'Flag' },
  school: { name: 'Мектеп', x: 87, y: 51, icon: 'GraduationCap' },
};
const routes = [
  ['base', 'ridge', 4], ['base', 'valley', 6], ['ridge', 'relay', 1],
  ['valley', 'relay', 3], ['relay', 'school', 2],
];
const cargoes = [
  { id: 'video', label: 'HD бейне', size: 5, icon: 'Volume2' },
  { id: 'text', label: 'Мәтін + сызба', size: 2, icon: 'BookOpen' },
];

export function SignalRover({ finish }) {
  const [cargo, setCargo] = useState(null);
  const [path, setPath] = useState(['base']);
  const [message, setMessage] = useState('');
  const location = path.at(-1);
  const arrived = location === 'school';
  const possible = routes.filter(([from]) => from === location);

  function move(next) {
    if (!cargo) { setMessage('Алдымен роверге жүк таңда.'); return; }
    const connection = possible.find(([, to]) => to === next);
    if (!connection) { setMessage('Ровер белгіленген сызық бойымен ғана қозғалады. Жарық түскен бекетті таңда.'); return; }
    if (cargo.size > connection[2]) {
      setMessage(cargo.size + ' МБ жүк бұл жолға сыймайды. Жол тек ' + connection[2] + ' МБ өткізеді. Кері қайт немесе жүкті ауыстыр.');
      return;
    }
    setPath([...path, next]);
    setMessage(next === 'school' ? 'Пакет мектепке жетті. Оқушылар оны уақыт шектеусіз аша алады.' : stations[next].name + ' станциясына жеттің. Келесі арнаның өткізу шегін тексер.');
  }

  return (
    <div>
      <p className="arc-instruction">Әр жолда өткізе алатын ең үлкен жүк көлемі жазылған. Жүкті базада тие де, белгіленген бағытпен мектепке жет.</p>
      <div className="arc-cargo" aria-label="Жүк таңдауы">
        {cargoes.map(item => (
          <button type="button" key={item.id} className="arc-chip" aria-pressed={cargo?.id === item.id}
            disabled={location !== 'base'} onClick={() => { setCargo(item); setMessage(item.label + ' тиелді. Енді бекетті таңда.'); }}>
            <Icon name={item.icon} size={20} /><b>{item.label}</b><span>{item.size} МБ</span>
          </button>
        ))}
      </div>
      <div className="arc-relay" aria-label="Ровердің байланыс картасы">
        <svg className="arc-relay-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {routes.map(([from, to]) => (
            <line key={from + to} x1={stations[from].x} y1={stations[from].y} x2={stations[to].x} y2={stations[to].y}
              className={path[path.indexOf(from) + 1] === to && path.includes(from) ? 'is-traveled' : ''} />
          ))}
        </svg>
        {routes.map(([from, to, capacity]) => (
          <span className="arc-capacity" key={from + to}
            style={{ left: (stations[from].x + stations[to].x) / 2 + '%', top: (stations[from].y + stations[to].y) / 2 + '%' }}>
            {capacity} МБ
          </span>
        ))}
        {Object.entries(stations).map(([id, node]) => {
          const route = possible.find(([, to]) => to === id);
          return (
            <button type="button" key={id} className={'arc-station' + (location === id ? ' is-current' : '')}
              aria-current={location === id ? 'location' : undefined}
              aria-label={route ? node.name + ', жолдың шегі ' + route[2] + ' МБ' : node.name}
              disabled={arrived || !route}
              style={{ left: node.x + '%', top: node.y + '%' }} onClick={() => move(id)}>
              <Icon name={node.icon} size={22} /><span>{node.name}</span>
            </button>
          );
        })}
      </div>
      <p className="arc-route-log">Өткен жол · {path.map(id => stations[id].name).join(' → ')}</p>
      <GameMessage message={message} positive={arrived} />
      <div className="arc-actions">
        {arrived ? <Button type="button" icon="Send" onClick={finish}>Жеткізуді растау</Button> :
          <Button type="button" variant="ghost" icon="ArrowLeft" disabled={path.length < 2}
            onClick={() => { setPath(path.slice(0, -1)); setMessage('Ровер алдыңғы бекетке қайтты.'); }}>Бір бекетке қайту</Button>}
      </div>
    </div>
  );
}

const modules = [
  { id: 'score', name: 'Ұпайды есептеу', detail: 'Әр дұрыс жауапқа 10 ұпай', icon: 'Zap' },
  { id: 'manual', name: 'Қолмен көшіру', detail: 'Әр нәтижені қайта теру', icon: 'Copy' },
  { id: 'publish', name: 'Жеке есеп шығару', detail: 'Ұпай мен бейджді көрсету', icon: 'Send' },
  { id: 'load', name: 'Жауаптарды алу', detail: 'Дұрыс жауап санын оқу', icon: 'Download' },
  { id: 'badge', name: 'Бейдж беру', detail: '30 ұпайдан бастап', icon: 'Trophy' },
];
const pipeline = ['load', 'score', 'badge', 'publish'];
const batches = [['Орбита-07', 4], ['Вектор-12', 2], ['Куб-19', 3], ['Модуль-21', 5]];

export function ScoreFactory({ finish }) {
  const [queue, setQueue] = useState([]);
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');

  function run() {
    if (queue.length < pipeline.length) { setMessage('Конвейердің төрт ұясын толтыр.'); return; }
    const mistake = pipeline.findIndex((id, index) => queue[index] !== id);
    if (mistake >= 0) {
      const tips = [
        'Алғашқы модуль дұрыс жауап санын оқуы керек.',
        'Жауап саны оқылған соң, ұпайды есепте.',
        'Бейдж ережесін есептелген ұпайға қолдан.',
        'Ең соңында жеке есепті шығар.',
      ];
      setMessage(tips[mistake]);
      return;
    }
    setRows(batches.slice(0, 3));
    setMessage('Үш нәтиже автоматты есептелді. Енді жаңадан келген жұмысты өткізіп көр.');
  }

  return (
    <div>
      <p className="arc-instruction">Төрт әрекетті басу ретімен конвейерге қой. Бір дұрыс жауап 10 ұпай береді. 30 ұпайдан бастап «Модельші» бейджі ашылады.</p>
      <ol className="arc-pipeline" aria-label="Конвейер ұялары">
        {pipeline.map((_, index) => {
          const item = modules.find(module => module.id === queue[index]);
          return <li key={index} className={item ? 'is-filled' : ''}><span>{index + 1}</span>{item?.name || 'Бос ұя'}</li>;
        })}
      </ol>
      {!rows.length && <>
        <div className="arc-modules">
          {modules.map(item => (
            <button className="arc-chip" type="button" key={item.id} disabled={queue.includes(item.id) || queue.length === pipeline.length}
              onClick={() => { setQueue([...queue, item.id]); setMessage(''); }}>
              <Icon name={item.icon} size={20} /><b>{item.name}</b><span>{item.detail}</span>
            </button>
          ))}
        </div>
        <div className="arc-actions">
          <Button type="button" icon="Zap" onClick={run}>Конвейерді іске қосу</Button>
          <Button type="button" variant="ghost" icon="RotateCcw" disabled={!queue.length}
            onClick={() => { setQueue(queue.slice(0, -1)); setMessage(''); }}>Соңғы модульді алу</Button>
        </div>
      </>}
      {!!rows.length && <>
        <div className="arc-table-wrap">
          <table className="arc-table">
            <thead><tr><th scope="col">Оқушы</th><th scope="col">Дұрыс</th><th scope="col">Ұпай</th><th scope="col">Бейдж</th></tr></thead>
            <tbody>{rows.map(([name, correct]) => (
              <tr key={name}><th scope="row">{name}</th><td>{correct}</td><td>{correct * 10}</td><td>{correct >= 3 ? 'Модельші' : '—'}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="arc-actions">{rows.length === 3
          ? <Button type="button" icon="Upload" onClick={() => { setRows(batches); setMessage('Модуль-21 нәтижесі автоматты қосылды. 5 дұрыс жауап → 50 ұпай → «Модельші».'); }}>Жаңа жұмысты қабылдау</Button>
          : <Button type="button" icon="CircleCheck" onClick={finish}>Жүйені тапсыру</Button>}
        </div>
      </>}
      <GameMessage message={message} positive={!!rows.length} />
    </div>
  );
}

const gates = [
  { name: 'X қақпасы', start: [1, 2, 0], target: [4, 2, 0], axis: 'X', shift: '+3', budget: 3 },
  { name: 'Z қақпасы', start: [4, 2, 0], target: [4, 2, 2], axis: 'Z', shift: '+2', budget: 2 },
];

export function CoordinateGates({ finish }) {
  const [gate, setGate] = useState(0);
  const [moves, setMoves] = useState([]);
  const [passed, setPassed] = useState(false);
  const [message, setMessage] = useState('');
  const current = gates[gate];
  const position = moves.at(-1) || current.start;
  const model = { id: 'runner', type: 'cube', position: position.map(value => value * .55), color: '#19bda4' };
  const target = { type: 'cube', position: current.target.map(value => value * .55), scale: [1.15, 1.15, 1.15] };

  function move(axis, step) {
    setMoves([...moves, position.map((value, index) => index === axis ? value + step : value)]);
    setMessage('');
  }

  function scan() {
    if (!position.every((value, index) => value === current.target[index])) {
      setMessage('Қақпа жабық. ' + current.axis + ' осімен ғана жүр. Қажет болса, соңғы қадамды кері ал.');
      return;
    }
    setPassed(true);
    setMessage('Қақпа ашылды. Текше (' + position.join(', ') + ') нүктесіне дәл жетті.');
  }

  function next() {
    if (gate === gates.length - 1) { finish(); return; }
    setGate(gate + 1);
    setMoves([]);
    setPassed(false);
    setMessage('');
  }

  return (
    <div>
      <GameHud label="Қақпа" value={gate + 1} max={gates.length} />
      <div className="arc-board-grid">
        <div className="arc-model">
          <Scene objects={[model]} target={target} selected="runner" axes description={'Текше орны (' + position.join(', ') + ')'} />
          <div className="arc-model-caption">
            <span>Басы ({current.start.join(', ')})</span><strong>Текше ({position.join(', ')})</strong>
          </div>
        </div>
        <div className="arc-console">
          <h3>{current.name}</h3>
          <p>Мақсат · {current.axis} бойымен {current.shift}. Қалған осьтер сол күйінде қалады.</p>
          <GameHud label="Жасалған қадам" value={moves.length} max={current.budget} />
          <div className="arc-axes" aria-label="Текшені жылжыту">
            {['X', 'Y', 'Z'].map((label, index) => (
              <div key={label}><b>{label}</b>
                <button type="button" aria-label={label + ' азайту'} disabled={passed || moves.length >= current.budget} onClick={() => move(index, -1)}>−</button>
                <output>{position[index]}</output>
                <button type="button" aria-label={label + ' арттыру'} disabled={passed || moves.length >= current.budget} onClick={() => move(index, 1)}>+</button>
              </div>
            ))}
          </div>
          <div className="arc-actions">
            {passed ? <Button type="button" icon="ArrowRight" onClick={next}>{gate === 0 ? 'Келесі қақпа' : 'Миссияны аяқтау'}</Button> : <>
              <Button type="button" icon="Scan" onClick={scan}>Қақпаны тексеру</Button>
              <Button type="button" variant="ghost" icon="RotateCcw" disabled={!moves.length}
                onClick={() => { setMoves(moves.slice(0, -1)); setMessage(''); }}>Бір қадам кері</Button>
            </>}
          </div>
        </div>
      </div>
      <GameMessage message={message} positive={passed} />
    </div>
  );
}

const records = [
  { id: 'full-name', label: 'Толық аты-жөні', sample: 'Айша Үлгіқызы', target: 'vault', hint: 'Толық аты-жөні оқушыны анықтайды. Оны тек оқушының жеке көрінісіне сақта.' },
  { id: 'alias', label: 'Бүркеншік ат', sample: 'Орбита-07', target: 'public', hint: 'Ойынға арналған бүркеншік атты ортақ тақтаға қоюға болады.' },
  { id: 'phone', label: 'Телефон нөмірі', sample: 'Үлгі: +7 ••• ••• •• ••', target: 'discard', hint: 'Бұл ойында телефон нөмірінің қажеті жоқ. Оны жинама.' },
  { id: 'grade', label: 'Жеке тест ұпайы', sample: '40 ұпай', target: 'vault', hint: 'Жеке тест нәтижесі оқушының өз экранына тиесілі.' },
  { id: 'group', label: 'Топтың жиынтық нәтижесі', sample: 'Топ 12 модель құрастырды', target: 'public', hint: 'Топтық жиынтықтан жеке оқушыны тану мүмкін емес. Оны ортақ тақтаға қой.' },
  { id: 'address', label: 'Үй мекенжайы', sample: 'Үлгі мекенжай', target: 'discard', hint: 'Ойын үшін үй мекенжайы сұралмайды. Оны жинама.' },
];
const bins = [
  { id: 'public', title: 'Ортақ тақта', icon: 'Globe2' },
  { id: 'vault', title: 'Жеке сейф', icon: 'LockKeyhole' },
  { id: 'discard', title: 'Жинамау', icon: 'Trash2' },
];

export function DataVault({ finish }) {
  const [selected, setSelected] = useState('full-name');
  const [placed, setPlaced] = useState({});
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(false);
  const count = Object.keys(placed).length;
  const sorted = count === records.length;

  function place(bin) {
    const record = records.find(item => item.id === selected);
    if (!record) { setMessage('Алдымен дерек карточкасын таңда.'); setAccepted(false); return; }
    if (record.target !== bin) { setMessage(record.hint); setAccepted(false); return; }
    const next = { ...placed, [record.id]: bin };
    setPlaced(next);
    setSelected(records.find(item => !next[item.id])?.id || '');
    setAccepted(true);
    setMessage('«' + record.label + '» дұрыс сұрыпталды.');
  }

  return (
    <div>
      <GameHud label="Сұрыпталған карточка" value={count} max={records.length} />
      <p className="arc-instruction">Карточканы, сосын оның қайда баруы керегін таңда. Мұнда оқу үшін жасалған үлгі деректер қолданылады.</p>
      <div className="arc-records" aria-label="Дерек карточкалары">
        {records.map(record => (
          <button type="button" className="arc-chip" key={record.id} aria-pressed={selected === record.id}
            disabled={!!placed[record.id]} onClick={() => { setSelected(record.id); setMessage(''); }}>
            <Icon name={placed[record.id] ? 'Check' : 'Copy'} size={18} /><b>{record.label}</b><span>{record.sample}</span>
          </button>
        ))}
      </div>
      <div className="arc-bins" aria-label="Деректерді орналастыру">
        {bins.map(bin => (
          <button type="button" key={bin.id} disabled={sorted} className={'arc-bin arc-bin-' + bin.id} onClick={() => place(bin.id)}>
            <Icon name={bin.icon} size={24} /><b>{bin.title}</b><small>{Object.values(placed).filter(id => id === bin.id).length} карточка</small>
          </button>
        ))}
      </div>
      {sorted && <div className="arc-public-preview"><b>Ортақ тақтадағы көрініс</b>
        <ul>{records.filter(record => placed[record.id] === 'public').map(record => <li key={record.id}>{record.sample}</li>)}</ul>
      </div>}
      <GameMessage message={message} positive={accepted} />
      {sorted && <Button type="button" icon="ShieldCheck" onClick={finish}>Сейфті бекіту</Button>}
    </div>
  );
}
