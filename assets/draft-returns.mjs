import {normalizeManager as manager} from './league-config.mjs';

export function draftReturns(board,draft,starts,trades){
 const year=2026,c=starts.coverage;
 if(c.year!==year||c.throughWeek!==14||!c.currentComplete||c.remainingRegularWeeks!==0)throw Error('Incomplete regular season');
 const historical=board.filter(p=>p.year<year&&p.status==='OPEN');
 // Use the lowest observed completed-season surplus in each higher grade.
 const bands=['A+','A','B','C','D'].map(g=>[g,Math.min(...historical.filter(p=>p.grade===g).map(p=>p.surplus))]);
 const grade=value=>bands.find(([,min])=>value>=min)?.[0]||'F';
 if(!bands.every(([,min])=>Number.isFinite(min))||historical.some(p=>grade(p.surplus)!==p.grade))throw Error('Invalid grade bands');
 const receipts=new Map(draft.rows.filter(p=>p.year===year&&p.provider==='sleeper').map(p=>[p.overall,p]));
 const ids=new Set();
 const rows=board.filter(p=>p.year===year).map(p=>{
  const r=receipts.get(p.overall),owner=manager(p.manager);
  if(!r?.playerId||ids.has(r.playerId)||manager(r.manager)!==owner||r.round!==p.round||r.keeper!==p.keeper||(r.receipt.playerName||r.receipt.player)!==p.player||!Number.isFinite(p.baseline))throw Error('Unverified pick '+p.overall);
  ids.add(r.playerId);
  const games=(starts.starts[r.playerId]||[]).filter(([y,w,m])=>y===year&&w>=1&&w<=c.throughWeek&&starts.managers[m]===owner);
  const points=games.reduce((sum,g)=>sum+g[4],0)/100;
  const deals=[];
  for(const t of trades.filter(t=>t.year===year)){
   const side=t.sides.find(s=>manager(s.manager)===owner&&s.outgoing.some(a=>String(a.id)===String(r.playerId)));
   if(!side)continue;
   deals.push({week:t.week,partner:t.sides.filter(s=>s!==side).map(s=>s.manager).join(', '),
    incoming:side.assets,package:side.outgoing.length>1||!!side.faabOut||!!side.picksOut?.length,
    grade:side.grade,provisional:side.provisional,href:'trade-museum.html?manager='+encodeURIComponent(owner)+'&trade='+encodeURIComponent(t.id)});
  }
  if(p.traded_same_season&&!deals.length)throw Error('Missing trade receipt');
  const status=p.keeper?'KEEPER':deals.length?'TRADED':'OPEN';
  const surplus=status==='OPEN'?Math.round((points-p.baseline)*100)/100:null;
  return {year,round:p.round,overall:p.overall,manager:owner,player:p.player,position:p.position,playerId:r.playerId,
   keeper:p.keeper,status,grade:status==='OPEN'?grade(surplus):status,surplus,reg_starts:games.length,
   reg_starter_points:points,traded_same_season:!!deals.length,deals};
 });
 if(ids.size!==150||receipts.size!==150)throw Error('Incomplete draft');
 return rows.sort((a,b)=>a.overall-b.overall);
}
