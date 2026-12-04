// Reconcile documented champion-side trade contributions to canonical trade and lineup facts.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n==='EvansBrandon'?'Evans':n;
const cents=n=>Math.round(n*100);
export function loadChampionshipAcquisitionEvidence(){
 const path='data/championship_trade_impact_receipts_2020_2025_v1.json',bytes=fs.readFileSync(path),doc=JSON.parse(bytes);
 return {sources:{[path]:crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')},rows:doc.qualifiedPlayoffReceipts};
}
export function buildChampionshipAcquisitionRecords(boxes,trades,observations){
 const rows=[],excluded=[],seen=new Set(),categories=[];
 for(const r of observations){
  const manager=norm(r.champion),round=r.round==='championship'?'final':r.round;
  const b=boxes.find(x=>x.year===r.year&&x.round===round&&x.manager===manager&&x.week===r.week);
  const t=trades.find(x=>x.year===r.year&&x.id===r.tradeId);
  const side=t?.sides.find(s=>norm(s.manager)===manager);
  if(!b||!side||!(t.providerWeek<b.week)){excluded.push({receipt:r,reason:'Unmatched canonical trade or championship lineup'});continue}
  assert.equal(cents(b.score-b.opponentScore),cents(r.margin));
  for(const p of r.players){
   const matches=side.incoming.filter(a=>a.name===p.name);
   const starter=b.starters.find(s=>s.name===p.name&&s.position===p.position&&cents(s.points)===cents(p.points));
   if(matches.length!==1||!starter){excluded.push({receipt:r,player:p,reason:'Unmatched incoming player or starter'});continue}
   const playerId=matches[0].id,key=[r.year,round,manager,playerId].join(':');
   assert(!seen.has(key),'Ambiguous acquisition attribution '+key);seen.add(key);
   rows.push({manager,year:r.year,week:r.week,round,playerId,player:p.name,tradeId:r.tradeId,value:cents(p.points),margin:cents(r.margin),matchupId:b.matchupId});
  }
 }
 const scope='Documented 2020–2025 champion semifinal/final starter contributions matched to locked receiving-side trade receipts; not comprehensive ownership continuity or causal wins.';
 const group=(a,keys)=>{const m=new Map();for(const r of a){const k=JSON.stringify(keys.map(k=>r[k]));if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()].map(v=>({manager:v[0].manager,year:v[0].year,points:v.reduce((n,r)=>n+r.value,0),starts:v.length,evidence:v}))};
 const add=(id,title,a,field,unit='pts')=>{
  const rankings=a.map(r=>({manager:r.manager,year:r.year,value:unit==='pts'?r[field]/100:r[field],evidence:r.evidence??[r]})).sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager)||a.year-b.year);
  let prev,rank;rankings.forEach((r,i)=>{if(i===0||r.value!==prev)rank=i+1;prev=r.value;r.rank=rank});
  categories.push({id,title,direction:'high',unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 const byTrade=group(rows,['manager','year','tradeId']);
 add('championship-run-trade-points','Most championship-run points from one documented trade',byTrade,'points');
 add('championship-run-trade-starts','Most championship-run starts from one documented trade',byTrade,'starts','starts');
 add('championship-run-player-points','Most championship-run points from one traded-in player',group(rows,['manager','year','playerId']),'points');
 for(const round of ['semifinal','final']){
  const a=rows.filter(r=>r.round===round),label=round==='final'?'championship':round;
  add('champion-'+label+'-trade-points','Most acquired starter points from one trade in champion '+label,group(a,['manager','year','tradeId']),'points');
  add('champion-'+label+'-trade-player-points','Highest traded-in starter score in champion '+label,a,'value');
  const g=group(a,['manager','year','round']);
  add('champion-'+label+'-all-trade-points','Most combined traded-in starter points in champion '+label,g,'points');
  add('champion-'+label+'-trade-starts','Most documented traded-in starters in champion '+label,g,'starts','starts');
 }
 add('close-final-traded-player-points','Highest traded-in starter score in title victory by five or fewer',rows.filter(r=>r.round==='final'&&r.margin<=500),'value');
 assert.equal(categories.length,12);
 return {categories,coverage:{matched:rows.length,excluded}};
}
