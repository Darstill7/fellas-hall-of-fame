// Read-only inventory of recovered candidates against the actual unified ownership view.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildUnifiedOwnershipPreview} from '../assets/combined-record-ownership.mjs';
import {buildWeeklySpecialistCollections} from '../assets/weekly-specialist-records.mjs';
import {buildNextRecordEligibility} from '../platform/next-record-publication-eligibility.mjs';
import {reviewChampionshipKeeperDefinitions} from '../platform/championship-keeper-record-review.mjs';
import {reviewFrontOfficeDefinitions} from '../platform/front-office-record-review.mjs';
import {recordCategoryLabels} from '../assets/manager-record-ownership.mjs';
const read=name=>JSON.parse(fs.readFileSync('data/'+name,'utf8'));
const certified=read('fellas-central-certified-matchup-records-v1.json');
const unified=buildUnifiedOwnershipPreview({
 archive:read('expanded_records_verified_v1.json'),certified,
 legendary:read('legendary_records_2016_2025_v1.json'),postseason:read('postseason_records_verified_v1.json'),
 establishedLabels:recordCategoryLabels,weekly:buildWeeklySpecialistCollections(read('fellas-central-matchups-v1.json')),
 fortune:read('fellas-central-fortune-v1.json'),trade:read('championship_trade_awards_2020_2025_v1.json'),
 revenge:read('playoff_trade_revenge_2020_2025_v1.json'),names:read('fellas-central-career-v1.json').managers.map(m=>m.manager),
 guide:read('fellas-central-season-guide-v1.json'),currentMembers:read('current-rosters-v1.json').teams.map(t=>t.manager)
});
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(domain).map(r=>JSON.parse(r.payload));
try{
 const manager=evidence('recoveredRecordCandidate'),player=evidence('recoveredPlayerRecord');
 const audit=evidence('recoveredRecordPublicationAudit');
 const registry=new Map(evidence('recoveredRecordRegistry').map(r=>[r.id,r]));
 const published=new Map(unified.categories.map(c=>[c.id,c]));
 const verified=new Set(certified.categories.map(c=>c.id));
 const auditById=new Map(audit.map(r=>[r.id,r]));
 const groups=[[0,72,'matchup'],[72,173,'front-office'],[173,228,'championship-keeper'],[228,252,'transaction'],[252,257,'waiver-production'],[257,273,'lineup']];
 assert.equal(manager.length,273);assert.equal(player.length,19);assert.equal(auditById.size,292);
 assert.equal(published.size,154);assert.equal(verified.size,70);
 const normalize=n=>n==='Tom'?'Thommy':n;
 const normTitle=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const rows=[...manager,...player].map((c,i)=>{
  const ownerType=i<manager.length?'manager':'player',family=ownerType==='player'?'player-championship':groups.find(([start,end])=>i>=start&&i<end)[2];
  const old=auditById.get(c.id);assert(old&&old.ownerType===ownerType,c.id);
  const alias=ownerType==='manager'&&registry.get(c.id)?.disposition==='alias-existing-definition'?registry.get(c.id).canonicalId:null;
  const same=ownerType==='manager'?published.get(c.id):null;
  const target=alias?published.get(alias):same;
  const candidateHolders=[...new Set(c.holders.map(r=>ownerType==='player'?r.playerId:normalize(r.manager)))].sort();
  let disposition='held-semantic-and-evidence-review';
  if(verified.has(c.id)){assert(same,c.id);disposition='certified-published';}
  else if(alias){assert(target,c.id);disposition='certified-alias-no-credit';}
  else if(same)disposition='held-existing-id-review';
  else if(!c.entries)disposition='held-no-eligible-observations';
  if(disposition.startsWith('certified'))assert.deepEqual(candidateHolders,[...new Set(target.holders.map(normalize))].sort(),c.id);
  const titleMatches=ownerType==='manager'?[...published.values()].filter(p=>normTitle(p.title)===normTitle(c.title)&&p.id!==c.id).map(p=>p.id):[];
  return {id:c.id,title:c.title,ownerType,family,entries:c.entries,holderCount:candidateHolders.length,scope:c.scope??null,direction:c.direction??null,unit:c.unit??null,disposition,canonicalId:target?.id??null,titleMatches,priorReasons:old.reasons};
 });
 assert.equal(new Set(rows.map(r=>r.id)).size,292);
 assert.equal(rows.filter(r=>r.disposition==='certified-published').length,70);
 assert.equal(rows.filter(r=>r.disposition==='certified-alias-no-credit').length,2);
 assert.equal(rows.filter(r=>r.disposition.startsWith('held')).length,220);
 assert(rows.filter(r=>r.ownerType==='player').every(r=>r.disposition.startsWith('held')));
 const summary={};
 for(const r of rows){const g=summary[r.family]??={total:0,dispositions:{}};g.total++;g.dispositions[r.disposition]=(g.dispositions[r.disposition]??0)+1;}
 const frontOfficeReview=reviewFrontOfficeDefinitions(manager.slice(72,173));
 const championshipKeeperReview=reviewChampionshipKeeperDefinitions(manager.slice(173,228));
 const result={championshipKeeperReview,frontOfficeReview,schema:'fellas-next-record-review-inventory-v1',status:'research-only',publishedOwnershipCategories:published.size,coverage:certified.coverage,summary,rows};
 result.eligibility=buildNextRecordEligibility(result);
 result.officialOwnership={coverage:unified.coverage,categories:unified.categories,rows:unified.rows};
 console.log(JSON.stringify(result,null,2));
}finally{db.close()}
