import {fellasLeague as league} from './league-config.mjs';
import {gameHash} from './profile-navigation.mjs';

const pages=[
 ['Scores','../index.html#league-scores','scoreboard weekly results games schedule semifinals'],
 ['Standings','../index.html#league','league table median records'],
 ['Playoffs','playoff-race.html','bracket seeds shitter bowl'],
 ['Record Book','records.html','records history leaders all time stats'],
 ['Front Office','front-office.html','management tools roster moves'],
 ['GM Report','gm-report.html','general manager grades rankings report cards'],
 ['Draft history','drafts.html','picks keepers draft classes'],
 ['Trade Museum','trade-museum.html','trades deals receipts grades'],
 ['Trade lineage','trade-lineage.html','trade tree assets'],
 ['Keeper tracker','keeper-tracker.html','keepers costs'],
 ['Rivalry War Room','rivalry-war-room.html','rivalries head to head'],
 ['Player directory','../labs/player-directory-preview.html','players research preview'],
 ['Season archive','../seasons/','seasons history champions'],
 ['Hall of Fame','../hall/','titles trophies champions'],
 ['Tuesday Hangover','../tuesday-hangover/','stories columns recap news'],
 ['Weekly Shitter','../weekly-shitter/','stories columns preview news']
];
const profile=name=>'../managers/profile.html?manager='+encodeURIComponent(name);
const aliases=name=>[name,...Object.keys(league.aliases).filter(a=>league.aliases[a]===name)].join(' ');
export const directory=[
 ...pages.map(([title,href,words])=>({title,href,words,kind:'Tools & stories'})),
 ...league.managers.flatMap(name=>[
  {kind:'Managers',title:name,words:aliases(name)+' profile career',href:profile(name)},
  {kind:'Managers',title:name+' · GM grades',words:aliases(name)+' report decisions',href:profile(name)+'#gm'},
  {kind:'Managers',title:name+' · Records',words:aliases(name)+' record book',href:profile(name)+'#records'}
 ])
];
export function gamesIndex(ledger){
 return ledger.games.filter(g=>g.stage==='regular').sort((a,b)=>b.year-a.year||b.week-a.week).map(g=>{
  const {home,away,year,week,homeScore,awayScore}=g;
  if(![homeScore,awayScore].every(Number.isFinite)||![year,week].every(Number.isInteger)||!home||!away)throw Error('Incomplete game');
  const name=[home,away].find(n=>league.managers.includes(n));
  return {kind:'Games',title:home+' '+homeScore.toFixed(2)+' – '+away+' '+awayScore.toFixed(2),
   detail:year+' · Week '+week,words:aliases(home)+' '+aliases(away)+' regular season',
   href:name?profile(name)+gameHash(g):null,year,week};
 });
}
export function find(rows,query,kind='All'){
 const tokens=query.toLowerCase().replace(/\b(?:wk|week|w)\s*(\d+)\b/g,' week$1 ').split(/\s+/).filter(t=>t&&!['vs','vs.','v','at'].includes(t));
 return rows.filter(r=>{
  if(kind!=='All'&&r.kind!==kind)return false;
  const text=(r.title+' '+r.words+' '+r.kind).toLowerCase();
  return tokens.every(t=>/^week\d+$/.test(t)?r.week===Number(t.slice(4)):/^\d{4}$/.test(t)?r.year===Number(t):text.includes(t));
 });
}
