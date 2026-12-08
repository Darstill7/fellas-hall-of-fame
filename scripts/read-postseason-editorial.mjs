// Read immutable postseason evidence and verify playoff seeds against final regular-season results.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {validatePostseasonEvidence} from './postseason-editorial-evidence.mjs';
export function readPostseasonEdition(input,kind){
 const {year,week,sourceCommit,evidenceCommit}=input;
 assert.equal(year,2026);assert(Number.isInteger(week)&&week>=15&&week<=17);
 for(const pin of [sourceCommit,evidenceCommit])assert(/^[a-f0-9]{40}$/.test(pin));
 const status=kind==='hangover'?'final':'preview';
 const path='data-integrity/postseason-editorial/2026-week'+week+'-'+status+'.json';
 const read=(pin,p)=>JSON.parse(execFileSync('git',['show',pin+':'+p],{encoding:'utf8',maxBuffer:20*1024*1024}));
 const evidence=read(evidenceCommit,path);assert.equal(evidence.status,status);assert.equal(evidence.week,week);assert.equal(evidence.regularSeasonCommit,sourceCommit);
 validatePostseasonEvidence(evidence);
 const games=read(sourceCommit,'data/unified_record_book_2016_2026.json').games.filter(g=>g.year===year&&g.stage==='regular');
 assert.equal(games.length,70);
 const names=[...new Set(games.flatMap(g=>[g.home,g.away]))];assert.equal(names.length,10);
 const rows=names.map(name=>{
  const own=games.filter(g=>g.home===name||g.away===name).sort((a,b)=>a.week-b.week);
  assert.deepEqual(own.map(g=>g.week),Array.from({length:14},(_,i)=>i+1));
  let w=0,t=0,pf=0;
  for(const g of own){const p=g.home===name?g.homeScore:g.awayScore,q=g.home===name?g.awayScore:g.homeScore;assert(Number.isFinite(p)&&Number.isFinite(q));w+=p>q?1:0;t+=p===q?1:0;pf+=Math.round(p*100)}
  return {name,w,t,pf};
 }).sort((a,b)=>(b.w+b.t/2)-(a.w+a.t/2)||b.pf-a.pf);
 for(let i=0;i<6;i++)assert.equal(evidence.seeds.find(x=>x.seed===i+1).manager,rows[i].name,'Seed differs from final regular season');
 for(let i=0;i<6;i++)if(rows[i+1])assert(rows[i].w+rows[i].t/2!==rows[i+1].w+rows[i+1].t/2||rows[i].pf!==rows[i+1].pf,'Unresolved seeding tiebreak');
 return {evidence,path,rows};
}
