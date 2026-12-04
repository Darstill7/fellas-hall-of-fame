// Original lineup observations remain evidence, not decision-quality grades.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
const slots=['QB','RB','RB','WR','WR','TE','FLEX','FLEX','DEF'];
function positions(p,year){
 const pos=new Set([p.position]);
 // Commissioner-confirmed offensive eligibility for the archived dual-role players.
 if(year===2021&&String(p.id)==='1535'){pos.add('RB');pos.add('WR')}
 if(year===2025&&String(p.id)==='12530')pos.add('WR');
 return pos;
}
const eligible=(p,slot,year)=>{const pos=positions(p,year);return slot==='FLEX'?['RB','WR','TE'].some(x=>pos.has(x)):pos.has(slot)};
const vacant=p=>p.empty===true||String(p.id)==='0';
export function optimalObservedLineup(players,year){
 const dp=new Array(512).fill(-Infinity);dp[0]=0;
 for(const p of players){
  const prev=dp.slice();
  for(let mask=0;mask<512;mask++)if(Number.isFinite(prev[mask]))for(let i=0;i<slots.length;i++)
   if(!(mask&(1<<i))&&eligible(p,slots[i],year))dp[mask|(1<<i)]=Math.max(dp[mask|(1<<i)],prev[mask]+cents(p.points));
 }
 // All slots may be vacant: zero is preferable to negative hindsight points.
 return Math.max(...dp);
}
export function loadLineupEvidence(identity){
 const sources={},rows=[];
 const read=path=>{const b=fs.readFileSync(path);sources[path]=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');return JSON.parse(b)};
 const archive=read('data-integrity/LINEUP_HISTORY_RECEIPT_AUDIT_2020_2025.json');
 const owners=new Map(identity.map(x=>[x.year+':'+x.roster,x.manager]));
 const seen=new Set();
 for(const f of archive.sourceFiles){
  const doc=read(f.path),rosters=Array.isArray(doc)?doc:doc.rosters;
  assert.equal(rosters.length,10,f.path);
  for(const r of rosters){
   const roster=String(r.teamId??r.id),manager=owners.get(f.year+':'+roster),key=[f.year,f.week,roster].join(':');
   assert(manager&&!seen.has(key),key);seen.add(key);
   assert.equal(r.starters.length,9,key);
   const actualPlayers=r.starters.filter(p=>!vacant(p));
   const pool=[...actualPlayers,...r.bench.filter(p=>!vacant(p))];
   assert(pool.every(p=>p.id&&Number.isFinite(p.points)),key+' unscored player');
   assert.equal(new Set(pool.map(p=>String(p.id))).size,pool.length,key+' duplicate player');
   assert(r.starters.every((p,i)=>vacant(p)||eligible(p,slots[i],f.year)),key+' actual slot eligibility');
   const actual=actualPlayers.reduce((n,p)=>n+cents(p.points),0);
   assert.equal(actual,cents(r.points),key+' actual score');
   const optimal=optimalObservedLineup(pool,f.year);
   assert(optimal>=actual&&optimal>0,key+' optimum');
   rows.push({year:f.year,week:f.week,roster,manager,actual:actual/100,optimal:optimal/100,gap:(optimal-actual)/100,accuracy:100*actual/optimal,source:f.path,sourceSha:sources[f.path],vacancies:9-actualPlayers.length,policy:'vacancy-permitted-offensive-eligibility-v1'});
  }
 }
 assert.equal(rows.length,830);
 return {sources,rows};
}
export function buildRecoveredLineupRecords(games,observations){
 const map=new Map();
 for(const g of games.filter(g=>g.stage==='regular'))for(const [manager,opponent,actual,against] of [[g.home,g.away,g.homeScore,g.awayScore],[g.away,g.home,g.awayScore,g.homeScore]])map.set([g.year,g.week,norm(manager)].join(':'),{actual:cents(actual),against:cents(against),opponent:norm(opponent),matchupId:g.id});
 const accepted=[],excluded=[],seen=new Set(),categories=[];
 for(const x of observations){
  const manager=x.year===2023&&x.manager==='JMid'?'Evans':norm(x.manager),key=[x.year,x.week,manager].join(':'),g=map.get(key);
  assert(!seen.has(key),key);seen.add(key);
  if(!g||![x.actual,x.optimal,x.gap,x.accuracy].every(Number.isFinite)||cents(x.actual)!==g.actual||cents(x.optimal)-cents(x.actual)!==cents(x.gap)||x.optimal<=0||x.gap<0){excluded.push({year:x.year,week:x.week,manager,reason:!g?'Outside canonical regular season':x.reason??'Missing or unreconciled observation',source:x.source});continue}
  assert(Math.abs(100*x.actual/x.optimal-x.accuracy)<.001,key);
  accepted.push({manager,year:x.year,week:x.week,actual:g.actual,optimal:cents(x.optimal),gap:cents(x.gap),efficiency:Math.round(x.actual/x.optimal*10000),against:g.against,optimalLineups:Number(cents(x.gap)===0),correctableLosses:Number(g.actual<g.against&&cents(x.optimal)>g.against),evidence:{...g,source:x.source}});
 }
 const scope='Observed historical roster hindsight calculations, 2020–2025; actual scores reconciled to paired regular-season matchups; nine available slots with optional vacancies and known dual eligibility; not pre-lock eligibility, decision skill or causal wins.';
 const add=(id,title,rows,field,direction,unit,qualifier='')=>{
  const rankings=rows.map(r=>({manager:r.manager,...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),value:['pts','%'].includes(unit)?r[field]/100:r[field],evidence:r})).sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0));
  let prior,rank;rankings.forEach((r,i)=>{if(i===0||r.value!==prior)rank=i+1;prior=r.value;r.rank=rank});
  categories.push({id,title,direction,unit,scope:scope+' '+qualifier,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 add('lineup-week-gap-max','Largest observed weekly lineup optimization gap',accepted,'gap','high','pts');
 add('lineup-week-efficiency-min','Lowest observed weekly lineup efficiency',accepted,'efficiency','low','%');
 add('lineup-week-optimum-max','Highest hypothetical observed roster lineup score',accepted,'optimal','high','pts');
 add('lineup-loss-gap-max','Largest observed lineup gap in a loss',accepted.filter(r=>r.actual<r.against),'gap','high','pts');
 for(const [kind,min] of [['season',12],['career',50]]){
  const groups=new Map();for(const r of accepted){const key=kind==='season'?r.year+':'+r.manager:r.manager;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
  const rows=[...groups.values()].filter(a=>a.length>=min).map(a=>({manager:a[0].manager,...(kind==='season'?{year:a[0].year}:{}),weeks:a.length,meanGap:Math.round(a.reduce((n,r)=>n+r.gap,0)/a.length),meanEfficiency:Math.round(a.reduce((n,r)=>n+r.efficiency,0)/a.length),optimalLineups:a.reduce((n,r)=>n+r.optimalLineups,0),correctableLosses:a.reduce((n,r)=>n+r.correctableLosses,0),evidence:a}));
  for(const [direction,suffix] of [['high','max'],['low','min']]){
   add('lineup-'+kind+'-mean-gap-'+suffix,'Observed '+kind+' mean lineup gap',rows,'meanGap',direction,'pts','Minimum '+min+' reconciled weeks.');
   add('lineup-'+kind+'-efficiency-'+suffix,'Observed '+kind+' mean lineup efficiency',rows,'meanEfficiency',direction,'%','Minimum '+min+' reconciled weeks.');
  }
  add('lineup-'+kind+'-optimal-count-max','Most observed optimal lineups in '+kind,rows,'optimalLineups','high','weeks','Minimum '+min+' reconciled weeks.');
  add('lineup-'+kind+'-correctable-loss-count-max','Most losses with observed roster optimum exceeding opponent in '+kind,rows,'correctableLosses','high','losses','Minimum '+min+' reconciled weeks; opponent fixed.');
 }
 assert.equal(categories.length,16);
 return {categories,coverage:{observations:observations.length,accepted:accepted.length,excluded}};
}
