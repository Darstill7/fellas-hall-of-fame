// Generate a research-only website projection from SQLite, never from legacy result snapshots.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const ev=d=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(d).map(r=>JSON.parse(r.payload));
const norm=n=>n==='Tom'?'Thommy':n;
try{
 const defs=ev('consolidatedRecordDefinition'),[taxonomy]=ev('consolidatedRecordTaxonomy');
 const categories=['recoveredRecordCandidate','recoveredPlayerRecord','incumbentExpandedRecord','incumbentLegendaryRecord'].flatMap(ev);
 const index=new Map(categories.map(c=>[taxonomy.aliases[c.id]??c.id,c]));
 assert.equal(index.size,defs.length);
 const profiles=new Map();
 const names=new Map();
 const compact=(r,type)=>{
  // Preserve occurrence context without expanding career aggregates into individual records.
  const evidence=Array.isArray(r.evidence)?r.evidence:(r.evidence?[r.evidence]:[]);
  const single=evidence.length===1?evidence[0]:{};
  const owner=type==='player'?String(r.playerId):norm(r.manager);
  const year=r.year??single.year,week=r.week??single.week,opponent=r.opponent??single.opponent;
  return {owner,...(type==='player'&&r.name?{name:r.name}:{}),...(year?{year}:{}),...(week?{week}:{}),...(opponent?{opponent:norm(opponent)}:{}),...(type==='manager'&&(r.player??r.playerName??(r.playerId?r.name:null))?{player:r.player??r.playerName??r.name}:{}),...(r.playerId?{playerId:String(r.playerId)}:{}),...(single.matchupId?{matchupId:single.matchupId}:{}),...(type==='player'&&single.manager?{manager:norm(single.manager)}:{}),value:r.value,rank:r.rank};
 };
 const records=defs.map(d=>{
  const c=index.get(d.id);assert(c,d.id);
  const marks=c.rankings.map(r=>compact(r,d.ownerType)),holders=marks.filter(r=>r.rank===1),best=new Map();
  for(const r of marks){
   if(d.ownerType==='player'&&r.name)names.set(r.owner,r.name);
   if(!best.has(r.owner))best.set(r.owner,[]);
   if(best.get(r.owner).length===0||best.get(r.owner)[0].rank===r.rank)best.get(r.owner).push(r);
  }
  for(const [owner,a] of best){
   const key=d.ownerType+':'+owner;
   if(!profiles.has(key))profiles.set(key,{ownerType:d.ownerType,owner,records:[]});
   profiles.get(key).records.push({id:d.id,rank:a[0].rank,value:a[0].value,unit:c.unit,marks:a,owned:a[0].rank===1});
  }
  return {id:d.id,title:d.title,family:d.family,ownerType:d.ownerType,aliases:d.aliases,scope:c.scope??'Historical canonical matchup facts; detailed scope review pending.',direction:c.direction,unit:c.unit,entries:c.entries,holders,leaders:marks.filter((r,i)=>i<20||r.rank===1)};
 });
 const ownership=ev('unifiedCandidateOwnership');
 for(const p of profiles.values()){
  const o=ownership.find(x=>x.ownerType===p.ownerType&&x.owner===p.owner);
  p.owned=p.records.filter(r=>r.owned).length;
  assert.equal(p.owned,o?.owned??0,p.owner);
  p.name=p.ownerType==='manager'?p.owner:(names.get(p.owner)??p.owner);p.records.sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));
 }
 const latest=db.prepare("SELECT year,week FROM matchup WHERE stage='regular' ORDER BY year DESC,week DESC LIMIT 1").get();
 const [watchMeta]=ev('managerMilestoneWatchCoverage'),watchManagers=ev('managerMilestoneWatch');
 assert.equal(watchMeta.year,latest.year);assert.equal(watchMeta.week,latest.week);assert.equal(watchManagers.length,10);
 const milestoneWatch={...watchMeta,managers:watchManagers};
 const result={schema:'fellas-unified-record-book-preview-v1',status:'research-only-not-published',latest,milestoneWatch,counts:taxonomy.counts,records,ownership:ownership.map(o=>({...o,name:o.ownerType==='manager'?o.owner:(names.get(o.owner)??o.owner)})),profiles:[...profiles.values()]};
 assert.equal(result.records.length,352);
 assert.equal(new Set(result.records.map(r=>r.id)).size,352);
 const target='data-integrity/unified-record-book-preview-v1.json';
 fs.writeFileSync(target,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({status:'PASS',records:records.length,profiles:profiles.size,bytes:fs.statSync(target).size,latest}));
}finally{db.close()}
