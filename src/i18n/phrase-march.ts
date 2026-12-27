import {addPhrases} from './locale';
import {marchPilots} from '../../content/march-pilots';
import {exhibits} from '../../content/march-stages';

const keepsakes=[
 'Museum opening ticket|Chang’e 1 lunar map|Rail test token|Yellowstone spring plaque',
 'Shanghai literary launch tag|Genetics chart|Delta wing tag|Teaching notebook',
 'Program 863 bookmark|Shijian 1 louver|Tuning fork charm|Paris castanets program',
 'Heritage stele rubbing|Mountain road plaque|Peace globe token|Venetian bow bookmark',
 '105° E cloud chart|Volunteer flower|Seven satellite token|Mercator brass ruler',
 'Tang silk tally|Opera mask tag|Fiber optics park plaque|Carrara chisel tag',
 'Swallow journal tag|87.5° E beam card|Copper coil 174465|Jingwu plaque',
 'Karst scroll|TV university pass|Silver wing charm|March 8 flower badge',
 'Purple Mountain ticket|Bubble chamber negative|BeiDou 54 badge|108-minute flight badge',
 'Waigaoqiao bronze plaque|Spring cradle charm|Dam nameplate|Nine-ring light curve',
 'Provisional charter woodcut|Entangled photon card|Lintong Pit 1 tag|La Fenice ticket',
 'Pine sapling tag|Patent law seal|Eighteen satellite tag|Web proposal sketch',
 'Triangular formation tag|Diplomatic ribbon|Long March 8A badge|Tunnel milestone',
 'Yangtze channel buoy|Pi counting rods|1956 space ruler|Relativity pocket watch',
 'Maglev ticket|Porcelain token|Long March 6A charm|Brass balance weight',
 'Twelve-year plan tag|Hua’s number theory notes|Kuaizhou launcher tag|Auburn rocket tag',
 'TV test card|Museum foundation rubbing|Wenchang transport tag|Solar cell satellite',
 'Science conference badge|Nanning–Kunming rail plaque|Railway sketch|Spacewalk tether',
 'IPv6 fiber token|Chen’s theorem draft|River gauge plaque|Light curve tag',
 'Relay dish badge|Sanxingdui mask tag|1896 dragon stamp|Doll’s House door ring',
 'Rainbow Bridge ticket|Encyclopedia bookmark|Firefighting tag|Fugue pipe bookmark',
 'Bamboo weir token|Sports pioneer badge|Haiyang launch tag|Factory gate film ticket',
 'Dragon postal cover|Oars and waves score|China–Egypt star chart|Isobar tag',
 'Watch spring tag|Two rivers lantern tag|1949 spring badge|Microscope slide',
 'Shenzhou 3 cabin tag|Rosewood abacus bead|Xiangshan willow tag|Huygens star chart',
 'Golden lotus bookmark|Twin radar contour map|Robot arm badge|Ode to Joy bookmark',
 'Desert poplar plaque|Railway badge|Upper stage token|Theatre Day ticket',
 'Capital axis plan|Mulberry paper tag|Silk Road compass|Lights-out star charm',
 'Terracotta clay seal|Twin railway ticket|Aden boarding pass|Mercury crater negative',
 'BeiDou global badge|Caliper token|Shiploader plaque|Starry palette',
 'FAST cable tag|Yellow River score|2008 torch charm|1889 tower rivet'
];
const map:Record<string,string>={};
for(const s of marchPilots){
 const k=['defense','match','skirmish','rpg'].indexOf(s.kind);
 map[s.souvenir]=keepsakes[Number(s.day.slice(2))-1].split('|')[k];
}
for(const e of Object.values(exhibits))for(const [,zh,en] of e.steps)map[zh]=en;
addPhrases(map);
