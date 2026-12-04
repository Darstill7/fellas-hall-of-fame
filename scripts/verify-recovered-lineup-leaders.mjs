// Independent greedy weighted transversal-matroid audit: augmenting-path matching,
// not the production bitmask dynamic program. Optional vacancies permit skipping negatives.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const q=(s,...a)=>db.prepare(s).all(...a);
const ev=d=>q('SELECT payload FROM evidence WHERE domain=?',d).map(r=>JSON.parse(r.payload));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const norm=n=>n==='Tom'?'Thommy':n;
const cents=x=>Math.round(x*100);
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const slots=['QB','RB','RB','WR','WR','TE','FLEX','FLEX','DEF'];
const eligible=(p,s,y)=>{const pos=[p.position];if(y===2021&&String(p.id)==='1535')pos.push('RB','WR');if(y===2025&&String(p.id)==='12530')pos.push('WR');return s==='FLEX'?pos.some(x=>['RB','WR','TE'].includes(x)):pos.includes(s)};
function optimum(pool,year){
 const matched=Array(9).fill(null);
 function augment(p,seen){for(let i=0;i<9;i++){if(seen.has(i)||!eligible(p,slots[i],year))continue;seen.add(i);if(!matched[i]||augment(matched[i],seen)){matched[i]=p;return true}}return false}
 for(const p of [...pool].filter(p=>cents(p.points)>0).sort((a,b)=>cents(b.points)-cents(a.points)||String(a.id).localeCompare(String(b.id))))augment(p,new Set());
 return sum(matched.filter(Boolean),p=>cents(p.points));
}
try{
 const owners=new Map(q('SELECT year,roster,manager FROM identity').map(r=>[r.year+':'+r.roster,norm(r.manager)]));
 const games=new Map();
 for(const g of q("SELECT * FROM matchup WHERE stage='regular' AND year BETWEEN 2020 AND 2025"))for(const [m,a,b] of [[g.home,g.home_score,g.away_score],[g.away,g.away_score,g.home_score]])games.set([g.year,g.week,norm(m)].join(':'),{actual:cents(a),against:cents(b)});
 const archive=read('data-integrity/LINEUP_HISTORY_RECEIPT_AUDIT_2020_2025.json'),observations=ev('recoveredLineupObservation'),byKey=new Map(observations.map(r=>[[r.year,r.week,r.roster].join(':'),r]));
 const rows=[],seen=new Set();let excluded=0;
 for(const f of archive.sourceFiles){const d=read(f.path);for(const r of Array.isArray(d)?d:d.rosters){
  const roster=String(r.teamId??r.id),k=[f.year,f.week,roster].join(':'),manager=owners.get(f.year+':'+roster);assert(manager&&!seen.has(k));seen.add(k);
  const starter=r.starters.filter(p=>!p.empty&&String(p.id)!=='0'),pool=[...starter,...r.bench.filter(p=>!p.empty&&String(p.id)!=='0')];
  assert.equal(new Set(pool.map(p=>String(p.id))).size,pool.length,k);
  const actual=sum(starter,p=>cents(p.points)),optimal=optimum(pool,f.year),o=byKey.get(k);
  assert(o,k);assert.equal(actual,cents(o.actual),k+' actual');assert.equal(optimal,cents(o.optimal),k+' independent optimum');assert.equal(actual,cents(r.points),k);
  const g=games.get([f.year,f.week,manager].join(':'));if(!g){excluded++;continue}
  assert.equal(g.actual,actual,k);assert(optimal>=actual&&optimal>0,k);
  rows.push({manager,year:f.year,week:f.week,actual,against:g.against,optimal,gap:optimal-actual,efficiency:Math.round(actual/optimal*10000),optimalCount:Number(actual===optimal),correctable:Number(actual<g.against&&optimal>g.against)});
 }}
 assert.equal(seen.size,830);assert.equal(rows.length,820);assert.equal(excluded,10);assert.equal(games.size,820);
 const candidates=new Map(ev('recoveredRecordCandidate').map(c=>[c.id,c])),checks=[],failures=[];
 function check(id,a,f,low=false){
  const value=(low?Math.min:Math.max)(...a.map(f)),sig=r=>JSON.stringify([r.manager,r.year??null,r.week??null]),expected=a.filter(r=>f(r)===value).map(sig).sort(),c=candidates.get(id);assert(c,id);
  const actual=c.holders.map(sig).sort();
  if(c.holders.some(r=>r.value!==value)||JSON.stringify(expected)!==JSON.stringify(actual))failures.push({id,value,expected,actual,candidateValue:c.holders[0]?.value});
  checks.push({id,value,holders:expected});
 }
 check('lineup-week-gap-max',rows,r=>r.gap/100);check('lineup-week-efficiency-min',rows,r=>r.efficiency/100,true);check('lineup-week-optimum-max',rows,r=>r.optimal/100);check('lineup-loss-gap-max',rows.filter(r=>r.actual<r.against),r=>r.gap/100);
 for(const [kind,min] of [['season',12],['career',50]]){
  const m=new Map();for(const r of rows){const k=kind==='season'?r.year+':'+r.manager:r.manager;if(!m.has(k))m.set(k,[]);m.get(k).push(r)}
  const a=[...m.values()].filter(v=>v.length>=min).map(v=>({manager:v[0].manager,...(kind==='season'?{year:v[0].year}:{}),gap:Math.round(sum(v,r=>r.gap)/v.length)/100,efficiency:Math.round(sum(v,r=>r.efficiency)/v.length)/100,optimalCount:sum(v,r=>r.optimalCount),correctable:sum(v,r=>r.correctable)}));
  for(const low of [false,true]){const suffix=low?'min':'max';check('lineup-'+kind+'-mean-gap-'+suffix,a,r=>r.gap,low);check('lineup-'+kind+'-efficiency-'+suffix,a,r=>r.efficiency,low)}
  check('lineup-'+kind+'-optimal-count-max',a,r=>r.optimalCount);check('lineup-'+kind+'-correctable-loss-count-max',a,r=>r.correctable);
 }
 assert.equal(checks.length,16);console.log(JSON.stringify({status:failures.length?'FAIL':'PASS',observations:seen.size,accepted:rows.length,excluded,checks,failures}));assert.deepEqual(failures,[]);
}finally{db.close()}
