import {initProfile} from './bridge';
import {earned} from './achievements';

// Do not expose QA presets in a Steam account's world.
const url=new URL(location.href);
for(const key of [...url.searchParams.keys()]) {
  if (!['date','from','id','practice','seed','mode','lang','classic','city','scenic'].includes(key)) url.searchParams.delete(key);
}
history.replaceState(null,'',url);
initProfile(earned);
if (location.pathname.endsWith('level.html')) void import('../level/main');
else void import('../main');
