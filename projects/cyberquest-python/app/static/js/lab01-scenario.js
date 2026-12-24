import {socialReference} from './lab01-social-workspace.js?v=6';
import {boardReference} from './lab01-board-reference.js?v=2';
import {bankReference} from './lab01-bank-reference.js?v=2';

const files = [
  {id:'bank', name:'Kaspi атындағы SMS', kind:'Хабарлама', icon:'mail', desc:'8 900 ₸ төлем туралы күмәнді SMS келді.', last:'report'},
  {id:'call', name:'Бейтаныс қоңырау', kind:'Телефон', icon:'call', desc:'Өзін банк қызметкері деп таныстырған адам SMS кодын сұрайды.', last:'block'},
  {id:'telegram', name:'Telegram-дағы жалған дос', kind:'Мессенджер', icon:'telegram', desc:'Танысыңыздың атын қолданған аккаунт ақша сұрады.', last:'report'},
];

const actions = {
  bank: {inspect:'SMS сілтемесінің мекенжайы тексерілді.', compare:'Төлемдер тарихы ашылды.', no_match:'Сәйкес төлем табылмады.', report:'Күмәнді SMS туралы оқу шағымы тіркелді.'},
  call: {answer:'Қоңырау қосылды.', decline:'Қоңырау қабылданбады.', hangup:'Қоңырау аяқталды.', callback:'Банктің ресми арнасы тексерілді.', block:'Нөмір бұғатталды.'},
  telegram: {profile:'Аккаунт профилі тексерілді.', verify:'Бұрынғы чаттан жауап алынды.', block:'Жалған аккаунт бұғатталды.', report:'Жалған Telegram аккаунты туралы оқу шағымы тіркелді.'},
};

const prevention = {
  bank: {
    signs: 'Таныс атауды қолданған SMS сізді асықтырып, төлемді сілтеме арқылы тоқтатуды сұрайды.',
    steps: ['SMS-тегі сілтемені ашпай, банк қолданбасын өзіңіз іске қосыңыз.', 'Төлемнің сомасы мен уақытын тарихтан тексеріңіз. Растау кодын, PIN немесе карта деректерін сұраған адамға бермеңіз.', 'Күмәнді SMS туралы банкке қолданбаның ішінен хабарлаңыз.'],
    urgent: 'Карта дерегін беріп қойсаңыз немесе күмәнді операция көрінсе, банкке ресми арна арқылы дереу хабарласып, картаны бұғаттаңыз.',
  },
  call: {
    signs: 'Қоңырау шалушы өзін банк қызметкері деп таныстырып, күмәнді әрекетті тексеру үшін бір реттік SMS кодын сұрайды.',
    steps: ['Кодты айтпай, қоңырауды аяқтаңыз.', 'Банктің қолданбасын немесе ресми байланыс арнасын өзіңіз ашып, сұраныстың бар-жоғын тексеріңіз.', 'Күдікті нөмірді телефон журналынан бұғаттаңыз.'],
    urgent: 'Кодты айтып қойсаңыз, SMS-те аталған қызметке ресми арна арқылы хабарласып, аккаунтты қорғауға көмек сұраңыз.',
  },
  telegram: {
    signs: 'Таныс ат пен суретке ұқсас жаңа аккаунт әдеттен тыс ақша сұрап, асықтырады.',
    steps: ['Жаңа профильдің пайдаланушы атын бұрынғы чатпен салыстырыңыз.', 'Танысыңызға бұрын сөйлескен чаттан жазыңыз немесе сақтаулы нөміріне қоңырау шалыңыз.', 'Жалған аккаунтты бұғаттап, мессенджер ішінде шағым жіберіңіз.'],
    urgent: 'Ақша аударып қойсаңыз, банкке дереу хабарласыңыз. Қауіп туралы танысыңызға бұрынғы чатынан айтыңыз.',
  },
};

export const caseActionLabel = (id, action) => actions[id]?.[action] || 'Әрекет тексерілді.';
export const completedCases = records => files.filter(file => records[file.id]?.includes(file.last)).length;

export function scenarioView(records, screen, options, {icon, esc}) {
  const {feedback, showHint, muted, soundAvailable, replays, preview} = options;
  const file = files.find(item => item.id === screen);
  const act = (id, label, glyph, tone = '') =>
    `<button type="button" class="case-act ${tone}" data-l1-action="case-act" data-l1-value="${id}">${icon(glyph)}<span>${label}</span></button>`;
  const view = (id, label, glyph, tone = '') =>
    `<button type="button" class="case-act ${tone}" data-l1-action="case-view" data-l1-value="${id}">${icon(glyph)}<span>${label}</span></button>`;
  const title = (value, tag) => `<header class="case-heading"><span>${tag}</span><h1 tabindex="-1" data-social-focus>${value}</h1></header>`;

  const list = steps => `<ol class="case-safety-list">${steps.map(step => `<li>${step}</li>`).join('')}</ol>`;
  const guideLink = () => view('guide', 'Алдын алу', 'shield');
  if (screen === 'guide') {
    return `<section class="case-workbench case-guide">
      <div class="case-navigation">${view('board','Барлық істер','arrow','is-back')}</div>
      ${title('Алаяқтықтың алдын алу','LAB-01 · Есте сақтаңыз')}
      <div class="case-guide-list">${files.map(item => {
        const tips = prevention[item.id];
        return `<details data-case="${item.id}"><summary>${icon(item.icon)}<span>${item.name}</span>${icon('chevron')}</summary>
          <div class="case-guide-content"><p>${tips.signs}</p>${list(tips.steps)}
            <p class="case-guide-urgent"><b>Әрекетті орындап қойсаңыз</b> ${tips.urgent}</p>
            ${view(item.id,'Іске өту','arrow','is-main')}
          </div>
        </details>`;
      }).join('')}</div>
    </section>`;
  }
  if (!file) return boardReference(files, records, replays, {icon});
  if (screen === 'bank') return bankReference(records.bank, options, prevention.bank, {icon, esc});
  return socialReference(file,records[file.id],options,prevention[file.id],{icon,esc});
}
