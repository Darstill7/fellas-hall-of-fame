// Validate the canonical inventory, full ranking integrity and ownership without generator imports.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const ev=d=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(d).map(r=>JSON.parse(r.payload));
try{
 const defs=ev('consolidatedRecordDefinition'),[taxonomy]=ev('consolidatedRecordTaxonomy');
 const categories=['recoveredRecordCandidate','recoveredPlayerRecord','incumbentExpandedRecord','incumbentLegendaryRecord'].flatMap(ev);
 assert.equal(defs.length,352);assert.equal(categories.length,352);
 const dmap=new Map(defs.map(d=>[d.id,d])),seen=new Set(),expected=new Map();
 const normalize=n=>n==='Tom'?'Thommy':n;
 for(const c of categories){
  const id=taxonomy.aliases[c.id]??c.id,d=dmap.get(id);assert(d,id);assert(!seen.has(id),id);seen.add(id);
  assert.equal(c.rankings.length,c.entries,id);assert(c.rankings.length,id);
  let rank=0,prior;
  for(const [i,r] of c.rankings.entries()){
   assert(Number.isFinite(r.value),id);
   if(i){assert(c.direction==='low'?r.value>=prior:r.value<=prior,id+' ordering')}
   if(i===0||r.value!==prior)rank=i+1;
   assert.equal(r.rank,rank,id+' ranking');prior=r.value;
  }
  assert.deepEqual(c.holders,c.rankings.filter(r=>r.rank===1),id+' holder occurrences');
  const byOwner=new Map();
  for(const h of c.holders){
   const owner=d.ownerType==='player'?String(h.playerId):normalize(h.manager);
   assert(owner&&owner!=='undefined',id);byOwner.set(owner,(byOwner.get(owner)??0)+1);
  }
  for(const [owner,occurrences] of byOwner){
   const key=d.ownerType+':'+owner;if(!expected.has(key))expected.set(key,[]);
   expected.get(key).push({id,sourceCategoryId:c.id,family:d.family,value:c.holders[0].value,unit:c.unit,occurrences,shared:byOwner.size>1});
  }
 }
 assert.equal(seen.size,defs.length);
 const portfolios=ev('unifiedCandidateOwnership'),[coverage]=ev('unifiedCandidateOwnershipCoverage');
 assert.equal(coverage.calculatedDefinitions,352);assert.deepEqual(coverage.incumbentOnlyDefinitions,[]);
 assert.equal(portfolios.length,expected.size);
 for(const p of portfolios){
  const a=expected.get(p.ownerType+':'+p.owner);assert(a,p.owner);
  a.sort((x,y)=>x.id.localeCompare(y.id));assert.deepEqual(p.records,a,p.owner);
  assert.equal(p.owned,a.length,p.owner);assert.equal(p.shared,a.filter(r=>r.shared).length,p.owner);assert.equal(p.sole,a.filter(r=>!r.shared).length,p.owner);
 }
 for(const type of ['manager','player']){
  const a=portfolios.filter(p=>p.ownerType===type).sort((x,y)=>y.owned-x.owned);
  for(const p of a)assert.equal(p.rank,1+a.filter(x=>x.owned>p.owned).length,p.owner);
 }
 const games=db.prepare("SELECT * FROM matchup WHERE stage='regular'").all();
 const teams=games.flatMap(g=>[{manager:normalize(g.home),year:g.year,week:g.week,score:g.home_score,against:g.away_score},{manager:normalize(g.away),year:g.year,week:g.week,score:g.away_score,against:g.home_score}]);
 const map=new Map(categories.map(c=>[c.id,c]));
 const check=(id,rows,value,low=false)=>{
  const scores=rows.map(value),v=(low?Math.min:Math.max)(...scores),sig=r=>JSON.stringify([normalize(r.manager),r.year??null,r.week??null]);
  const c=map.get(id);assert(c,id);assert(c.holders.every(h=>h.value===v),id+' independent value');
  assert.deepEqual(c.holders.map(sig).sort(),rows.filter(r=>value(r)===v).map(sig).sort(),id+' independent occurrences');
 };
 check('highest-score',teams,r=>r.score);check('lowest-score',teams,r=>r.score,true);
 check('highest-score-loss',teams.filter(r=>r.score<r.against),r=>r.score);
 check('lowest-score-win',teams.filter(r=>r.score>r.against),r=>r.score,true);
 const round=x=>Math.round(x*100)/100;
 for(const [id,win,low] of [['biggest-win',true,false],['narrowest-win',true,true],['biggest-defeat',false,false],['narrowest-defeat',false,true]])check(id,teams.filter(r=>win?r.score>r.against:r.score<r.against),r=>round(Math.abs(r.score-r.against)),low);
 check('giant-slayer-win',teams.filter(r=>r.score>r.against),r=>r.against);
 console.log(JSON.stringify({status:'PASS',definitions:seen.size,portfolios:portfolios.length,independentIncumbentSingleGameChecks:9,managerLeaders:portfolios.filter(p=>p.ownerType==='manager').map(({owner,owned,sole,shared,rank})=>({owner,owned,sole,shared,rank}))}));
}finally{db.close()}
