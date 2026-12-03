// Research recovery: derived from central matchups only. No published registry mutation.
export const scoringRecordDefinitions = [
 {id:'career-weekly-highs',label:'Most weekly scoring titles',classification:'positive'},
 {id:'career-weekly-lows',label:'Most weekly lowest scores',classification:'shame'},
 {id:'career-top-three-weeks',label:'Most top-three scoring weeks',classification:'positive'},
 {id:'career-bottom-three-weeks',label:'Most bottom-three scoring weeks',classification:'shame'},
 {id:'career-top-three-losses',label:'Most top-three scoring losses',classification:'shame'},
 {id:'career-bottom-three-wins',label:'Most bottom-three scoring wins',classification:'neutral'}
];
const cents=n=>Math.round(n*100);
const compare=(a,b)=>a.year-b.year||a.week-b.week;
export function buildScoringRecordCandidates(ledger,seasonGuide){
 if(ledger.schema!=='fellas-central-matchups-v1')throw Error('Unexpected central matchup schema');
 const groups=new Map(),ids=new Set(),managers=new Set();
 for(const g of ledger.games.filter(g=>g.stage==='regular')){
  if(!g.id||ids.has(g.id)||!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore)||g.home===g.away)throw Error('Invalid regular matchup '+g.id);
  ids.add(g.id);const key=g.year+':'+g.week;
  if(!groups.has(key))groups.set(key,[]);
  for(const [side,other] of [['home','away'],['away','home']]){
   const manager=g[side],points=cents(g[side+'Score']),opponentPoints=cents(g[other+'Score']);
   managers.add(manager);
   groups.get(key).push({manager,year:g.year,week:g.week,matchupId:g.id,points,opponent:g[other],opponentPoints,outcome:points>opponentPoints?'W':points<opponentPoints?'L':'T'});
  }
 }
 const included=[],excluded=[],rows=[];
 for(const [key,week] of groups){
  const year=week[0].year,season=seasonGuide[String(year)];
  if(!season||!Array.isArray(season.standings))throw Error('Missing season membership '+year);
  const expected=new Set(season.standings.map(r=>r.name));
  const actual=new Set(week.map(r=>r.manager));
  if(actual.size!==week.length)throw Error('Duplicate manager-week '+key);
  if(week.some(r=>!expected.has(r.manager)))throw Error('Unknown season manager '+key);
  if(actual.size!==expected.size){excluded.push({year,week:week[0].week,expected:expected.size,actual:actual.size});continue;}
  included.push({year,week:week[0].week});
  for(const r of week){
   const highRank=1+week.filter(s=>s.points>r.points).length,lowRank=1+week.filter(s=>s.points<r.points).length;
   rows.push({...r,highRank,lowRank,aboveMean:r.points*week.length>week.reduce((sum,x)=>sum+x.points,0)});
  }
 }
 const predicates=[r=>r.highRank===1,r=>r.lowRank===1,r=>r.highRank<=3,r=>r.lowRank<=3,r=>r.highRank<=3&&r.outcome==='L',r=>r.lowRank<=3&&r.outcome==='W'];
 const categories=scoringRecordDefinitions.map((d,i)=>{
  const rankings=[...managers].map(manager=>{
   const evidence=rows.filter(r=>r.manager===manager&&predicates[i](r)).sort(compare);
   return {manager,value:evidence.length,evidence};
  }).sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager));
  rankings.forEach((r,i)=>{r.rank=i&&r.value===rankings[i-1].value?rankings[i-1].rank:i+1});
  return {...d,unit:'weeks',direction:'high',rankings,holders:rankings.filter(r=>r.rank===1&&r.value>0).map(r=>r.manager)};
 });
 return {schema:'fellas-record-scoring-candidates-v1',status:'research-not-published',coverage:{regularMatchups:ids.size,included:included.sort(compare),excluded:excluded.sort(compare)},categories,weeklyRows:rows};
}
