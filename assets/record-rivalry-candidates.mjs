// Deterministic research candidate calculations from canonical regular-season games.
const cents=n=>Math.round(n*100);
const chronological=(a,b)=>a.year-b.year||a.week-b.week||a.id.localeCompare(b.id);
export const rivalryDefinitions=[
 {id:'rival-meeting-win-streak',label:'Longest winning streak against one rival',unit:'wins',classification:'positive',minimumMeetings:5,directed:true},
 {id:'rival-one-point-games',label:'Most meetings decided by one point or less',unit:'games',classification:'neutral',minimumMeetings:5,directed:false},
 {id:'rival-combined-points',label:'Most combined points in a rivalry series',unit:'points',classification:'neutral',minimumMeetings:5,directed:false}
];
export function buildRivalryRecordCandidates(ledger){
 if(ledger.schema!=='fellas-central-matchups-v1')throw Error('Unexpected central matchup schema');
 const pairs=new Map(),ids=new Set(),appearances=new Set();
 for(const g of ledger.games.filter(g=>g.stage==='regular')){
  if(!g.id||ids.has(g.id)||!g.home||!g.away||g.home===g.away||!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore))throw Error('Invalid regular matchup '+g.id);
  ids.add(g.id);
  for(const m of [g.home,g.away]){const k=JSON.stringify([g.year,g.week,m]);if(appearances.has(k))throw Error('Duplicate regular-season appearance '+k);appearances.add(k);}
  const managers=[g.home,g.away].sort(),key=JSON.stringify(managers);
  if(!pairs.has(key))pairs.set(key,{managers,games:[]});
  pairs.get(key).games.push(g);
 }
 const pool=[[],[],[]];
 const receipt=g=>({matchupId:g.id,year:g.year,week:g.week,home:g.home,away:g.away,homeScore:g.homeScore,awayScore:g.awayScore});
 let eligible=0;
 for(const {managers,games} of pairs.values()){
  if(games.length<5)continue;
  eligible++;games.sort(chronological);
  for(const manager of managers){
   const opponent=managers.find(m=>m!==manager);
   let run=[],best=[];
   for(const g of games){
    const mine=cents(manager===g.home?g.homeScore:g.awayScore),theirs=cents(manager===g.home?g.awayScore:g.homeScore);
    if(mine>theirs){run.push(g);if(run.length>best.length)best=[...run];}else run=[];
   }
   pool[0].push({manager,opponent,managers:[manager],value:best.length,meetings:games.length,evidence:best.map(receipt)});
  }
  const close=games.filter(g=>{const d=Math.abs(cents(g.homeScore)-cents(g.awayScore));return d>0&&d<=100});
  pool[1].push({managers,value:close.length,meetings:games.length,evidence:close.map(receipt)});
  pool[2].push({managers,value:games.reduce((sum,g)=>sum+cents(g.homeScore)+cents(g.awayScore),0)/100,meetings:games.length,evidence:games.map(receipt)});
 }
 const categories=rivalryDefinitions.map((definition,i)=>{
  const rankings=pool[i].sort((a,b)=>b.value-a.value||JSON.stringify(a.managers).localeCompare(JSON.stringify(b.managers))||String(a.opponent??'').localeCompare(String(b.opponent??'')));
  rankings.forEach((r,j)=>{r.rank=j&&r.value===rankings[j-1].value?rankings[j-1].rank:j+1});
  const holders=rankings.filter(r=>r.rank===1&&r.value>0).map(r=>({managers:r.managers,...(r.opponent?{opponent:r.opponent}:{})}));
  return {...definition,direction:'high',rankings,holders};
 });
 return {schema:'fellas-record-rivalry-candidates-v1',status:'research-not-published',coverage:{regularMatchups:ids.size,rivalryPairs:pairs.size,eligiblePairs:eligible},categories};
}
