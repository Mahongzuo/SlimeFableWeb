import './january-journal.css';
import {novemberPage} from '../../content/november-book';
import './december-journal.css';
import {mountLevelSound} from '../audio/journal';
import '../i18n/phrases';
import {initLocale} from '../i18n/locale';
import {mountI18n} from '../i18n/apply';
import {beginOuting} from '../game/outing';
import {modeById} from '../../content/daily-modes';
import {bindDesktopShortcuts} from '../ui/desktop-window';
import '../ui/desktop-window.css';
import {levels} from '../../content/levels/registry';
import {isWorkshop} from '../../content/turning-season';
import {isDecemberChapter} from '../templates/december-chapters';
import {isNewyearChapter} from '../../content/chronicle-newyear';
import {isMonthendChapter} from '../templates/monthend-chapters';
import {isYearendChapter} from '../templates/yearend-chapters';
import {isMidwinterChapter} from '../templates/midwinter-chapters';
import {isWinterChapter} from '../templates/winter-chapters';
import {isSecond} from '../templates/season-second';
document.documentElement.dataset.page = 'level';
initLocale();
mountI18n();
bindDesktopShortcuts();
/** level.html?id=MMDD-YYYY → the chapter's template decides which runtime loads. */
const id = new URLSearchParams(location.search).get('id') ?? '';
if(/^01\d{2}-/.test(id))document.body.classList.add('january-journal');
if(/^10\d{2}-/.test(id)){
  document.body.classList.add('october','january-journal');
  void import('./october-journal.css');
}
if(/^12\d{2}-/.test(id))document.body.classList.add('january-journal','december-journal');
const mode = modeById(id);
const spec = levels[id];
if(mode||spec)beginOuting(id,mode?.saveId??id,new URLSearchParams(location.search).has('practice'));
const combatMute=!!mode&&!mode.january&&['defense','rpg','skirmish'].includes(mode.kind);
mountLevelSound(mode?.kind,spec?.template,combatMute);
if(mode||spec)void import('./level-help').then(({installGateHelp})=>installGateHelp(id));
if(id.startsWith('02')&&(spec||mode)){
 document.body.classList.add('february','january-journal');
 void import('./february-journal.css');
}
if(id.startsWith('06')&&(mode||spec)){
  document.body.classList.add('june-play','january-journal','december-play');
  void import('./june-journal.css');
}
if(novemberPage(id)&&!new URLSearchParams(location.search).has('classic')){
  document.body.classList.add('january-journal','december-play','november-journal');
  void import('./november-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else import('./november-field');
}
else if(id.startsWith('08')&&(spec||mode&&['defense','match','skirmish','rpg'].includes(mode.kind))){
  document.body.classList.add('january-journal','august-journal','december-play');
  void import('./august-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else if(id==='0815-1920')import('./explore');
  else import('./august-field');
}
else if((spec||mode)&&id.startsWith('09')){
  document.body.classList.add('january-journal','september','december-play');
  void import('./september-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else import('./september-field');
}
else if((spec||mode)&&id.startsWith('07')){
  document.body.classList.add('july-play','january-journal','december-play');
  void import('./july-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else import('./july-field');
}
else if((spec||mode)&&id.startsWith('03')){
  document.body.classList.add('january-journal','march-journal');
  void import('../i18n/phrase-march');
  void import('./march-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else import('./march-stage');
}
else if((spec||mode)&&id.startsWith('05')){
  document.body.classList.add('may-journal','january-journal','december-play');
  void import('./may-journal.css');
  if(mode?.kind==='defense')import('./january-defense');
  else if(mode?.kind==='match')import('./mode-match');
  else import('./may-field');
}
else if(id.startsWith('02')&&(spec||mode?.kind==='skirmish'||mode?.kind==='rpg'))import('./january-field');
else if(id.startsWith('06')&&(spec?.template==='atlas'||spec?.template==='ability'||mode?.kind==='skirmish'||mode?.kind==='rpg'))import('./june-field');
else if(/^01(1[1-9]|2\d|3[01])-(\d{4}|skirmish)$/.test(id)&&(spec||mode)||mode?.kind==='rpg'&&mode.day.startsWith('01')&&mode.day!=='0101') import('./january-field');
else if (mode?.january && mode.kind==='defense') import('./january-defense');
else if (mode?.kind==='skirmish' && ((mode.day>='1127' && mode.day<='1231') || (mode.day>='0102' && mode.day<='0110'))) import('./season-skirmish');
else if (mode?.january && mode.kind==='skirmish') import('./january-skirmish');
else if (mode?.january && mode.kind==='rpg') import('./january-rpg');
else if (mode?.kind === 'defense') import('./defense');
else if (mode?.kind === 'match') import('./mode-match');
else if (mode?.kind==='skirmish'||mode?.kind==='rpg') import('./battle-preview');
else if (mode) import('./mode-world');
else if (isWorkshop(id)) import('./turning-season');
else if (isNewyearChapter(id)) import('./newyear-chapters');
else if (isMonthendChapter(id)) import('./monthend-chapters');
else if (isYearendChapter(id)) import('./yearend-chapters');
else if (isMidwinterChapter(id)) import('./midwinter-chapters');
else if (isWinterChapter(id)) import('./winter-chapters');
else if (isDecemberChapter(id)) import('./december-chapters');
else if (isSecond(id)) import('./season-second');
else if (spec?.template === 'jan01-seal') import('./jan01-seal');
else if (spec?.template === 'jan01-book') import('./jan01-book');
else if (spec?.template === 'runner') import('./runner');
else if (spec?.template === 'lander') import('./lander');
else if (spec?.template === 'flyby') import('./flyby');
else if (spec?.template === 'landmark') import('./landmark');
else if (spec?.template === 'almanac') import('./almanac');
else if (spec?.template === 'solstice') import('./solstice');
else if (spec?.template === 'folio') import('./folio');
else if (spec?.template === 'ability') import('./ability');
else if (spec?.template === 'chronicle') import('./chronicle');
else if (spec?.template === 'atlas') import('./atlas');
else import('./explore');
