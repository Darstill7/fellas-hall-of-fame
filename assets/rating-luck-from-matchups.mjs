import {scorePairedWeek} from './paired-week-statistics.mjs';
// All-play evidence derived only from centrally classified regular-season matchups.
export function deriveRatingLuck(ledger,careers){
 const weeks=new Map(),rows=new Map();
 for(const g of ledger.games){
  if(g.stage!=='regular')continue;
  const key=g.year+':'+g.week,group=weeks.get(key)||[];
  group.push(g);weeks.set(key,group);
 }
 for(const [key,group] of weeks){
  const year=key.split(':')[0];
  for(const own of scorePairedWeek(group)){
   const r=rows.get(own.name)||{manager:own.name,games:0,actualWins:0,expectedWins:0,bySeason:{}};
   const s=r.bySeason[year]??={games:0,actualWins:0,expectedWins:0};
   for(const v of [r,s]){v.games++;v.actualWins+=own.actualWins;v.expectedWins+=own.expectedWins}
   rows.set(own.name,r);
  }
 }
 if(rows.size!==Object.keys(careers.managers).length)throw Error('Rating manager coverage mismatch');
 for(const [manager,c] of Object.entries(careers.managers)){
  const r=rows.get(manager);
  if(!r||r.games!==c.games||r.actualWins!==c.w+.5*(c.t??0)||Object.keys(r.bySeason).length!==Object.keys(c.annual).length)throw Error('Rating career evidence mismatch '+manager);
  for(const [year,a] of Object.entries(c.annual)){const s=r.bySeason[year];if(!s||s.games!==a.games||s.actualWins!==a.w+.5*(a.t??0))throw Error('Rating season evidence mismatch '+manager+' '+year)}
 }
 return {schema:'fellas-central-rating-luck-v1',method:'Same-week paired regular-season participants; ties count half; excluded postseason and unpaired rosters',ranked:[...rows.values()].sort((a,b)=>a.manager.localeCompare(b.manager))};
}
