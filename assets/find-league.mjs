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
 ['Trade review','trade-museum-review.html','matrix explanations provisional grades'],
 ['Manager player histories','franchise-encyclopedia.html','franchise favorites pickups starter points'],
 ['Schedule swap','schedule-matrix.html','what if opponent schedule luck'],
 ['Lineup review','manager-lineup-research.html','start sit efficiency coaching'],
 ['Keeper decisions','keeper-decision-research.html','keeper starts production'],
 ['Draft returns','draft-intelligence.html','rounds steals draft value picks'],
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
const matchupLink=(year,week,manager,stage)=>'../seasons/weekly-matchup-archive.html?'+new URLSearchParams({year,week,manager,stage});
export function archivedPlayoffs(ledger){
 return ledger.games.filter(g=>g.stage!=='regular').sort((a,b)=>b.year-a.year||b.week-a.week).map(g=>{
  const {year,week,home,away,homeScore,awayScore}=g;
  if(![homeScore,awayScore].every(Number.isFinite))throw Error('Missing archived score');
  const scope=g.stage==='consolation'?'Consolation':g.stage==='championship_bracket'?'Title bracket':'Postseason';
  return {kind:'Games',year,week,title:home+' '+homeScore.toFixed(2)+' – '+away+' '+awayScore.toFixed(2),
   detail:year+' · Week '+week+' · '+scope+(g.twoWeekAggregate||g.twoWeekPlayoff?' · multi-week round':''),
   words:aliases(home)+' '+aliases(away)+' postseason playoffs '+scope,
   href:matchupLink(year,week,home,'postseason')};
 });
}
export function gamesIndex(ledger){
 return ledger.games.filter(g=>g.stage==='regular').sort((a,b)=>b.year-a.year||b.week-a.week).map(g=>{
  const {home,away,year,week,homeScore,awayScore}=g;
  if(![homeScore,awayScore].every(Number.isFinite)||![year,week].every(Number.isInteger)||!home||!away)throw Error('Incomplete game');
  const name=[home,away].find(n=>league.managers.includes(n));
  return {kind:'Games',title:home+' '+homeScore.toFixed(2)+' – '+away+' '+awayScore.toFixed(2),
   detail:year+' · Week '+week,words:aliases(home)+' '+aliases(away)+' regular season',
   href:name?profile(name)+gameHash(g):matchupLink(year,week,home,'regular'),year,week};
 });
}
export function playerIndex(career){
 return career.players.map(p=>{
  if(!p.playerId||!p.name||!Number.isFinite(p.points)||!Array.isArray(p.seasons))throw Error('Incomplete player');
  return {kind:'Players',title:p.name,words:p.position+' '+'player profile',
   years:p.seasons.map(s=>s.year),detail:p.position+' · '+p.starts+' regular-season starts · '+p.points.toFixed(2)+' pts',
   href:'../labs/player-directory-preview.html?player='+encodeURIComponent(p.playerId)};
 });
}
export function tradesIndex(matrix){
 const groups=new Map();
 for(const r of matrix.rows){
  if(!groups.has(r.id))groups.set(r.id,[]);
  groups.get(r.id).push(r);
 }
 return [...groups].map(([id,rows])=>{
  const {year,transactionWeek:week}=rows[0];
  if(!id||rows.length<2||rows.some(r=>r.year!==year||r.transactionWeek!==week))throw Error('Incomplete trade');
  const owners=rows.map(r=>r.manager).join(' ↔ ');
  return {kind:'Trades',year,week,title:owners+' · '+rows.map(r=>r.received||'Other assets').join(' / '),
   detail:year+' · Week '+week+' · Matrix grades · '+rows.map(r=>r.manager+' '+(r.candidate?.grade||'withheld')).join(' · ')+(rows.some(r=>r.provisional)?' · provisional':''),
   words:rows.map(r=>aliases(r.manager)+' '+r.sent).join(' ')+' trade museum matrix',
   href:'trade-museum.html?trade='+encodeURIComponent(id)};
 }).sort((a,b)=>b.year-a.year||b.week-a.week);
}
export function playoffIndex(board){
 return [...board.rounds].reverse().flatMap(round=>round.games.map(g=>{
  const final=round.status==='final';
  if(final){
   if(!Number.isInteger(board.throughWeek)||round.week>board.throughWeek||![g.homeScore,g.awayScore].every(Number.isFinite)||
     g.homeScore===g.awayScore||g.winner!==(g.homeScore>g.awayScore?g.home:g.away))throw Error('Unconfirmed final');
  }else if(round.status!=='preview')throw Error('Unknown playoff state');
  const stage=['First round','Semifinals','Championship'][round.week-15];
  return {kind:'Games',year:board.year,week:round.week,
   title:final?g.home+' '+g.homeScore.toFixed(2)+' – '+g.away+' '+g.awayScore.toFixed(2):g.home+' vs '+g.away,
   detail:board.year+' · Week '+round.week+' · '+stage+' · '+(final?'Final':'Scores pending'),
   words:aliases(g.home)+' '+aliases(g.away)+' playoff bracket '+stage,href:'playoff-race.html'};
 }));
}
const fold=s=>s.normalize('NFKD').replace(/[\u0300-\u036f’'‘.]/g,'').toLowerCase();
export function find(rows,query,kind='All'){
 const tokens=fold(query).replace(/\b(?:wk|week|w)\s*(\d+)\b/g,' week$1 ').split(/\s+/).filter(t=>t&&!['vs','v','at'].includes(t));
 return rows.filter(r=>{
  if(kind!=='All'&&r.kind!==kind)return false;
  const text=fold(r.title+' '+r.words+' '+r.kind);
  return tokens.every(t=>/^week\d+$/.test(t)?r.week===Number(t.slice(4)):/^\d{4}$/.test(t)?r.year===Number(t)||r.years?.includes(Number(t)):text.includes(t));
 });
}
