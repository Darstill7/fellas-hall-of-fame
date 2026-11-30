// Rebuild read-only historical receipt projections from SQLite; never overwrite the original sources.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const json=JSON.parse;
const evidence=domain=>json(db.prepare('SELECT payload FROM evidence WHERE domain=? AND ordinal=0').get(domain).payload);
const draftRows=db.prepare('SELECT * FROM draft_receipt ORDER BY year,CAST(receipt_key AS INTEGER)').all();
const meta=evidence('espnDraftMetadata'),seasonMeta=evidence('espnDraftSeasonMetadata');
const espn={...meta,seasons:Object.fromEntries(Object.entries(seasonMeta).map(([year,m])=>[year,{...m,playerPicks:draftRows.filter(r=>r.provider==='espn'&&r.year===Number(year)).map(r=>json(r.payload))}]))};
const draft={schema:'fellas-central-draft-receipts-v1',scope:'Original receipt evidence only; not draft grades or keeper eligibility',seasons:[...new Set(draftRows.map(r=>r.year))],rows:draftRows.map(r=>({provider:r.provider,year:r.year,receiptKey:r.receipt_key,roster:r.roster,manager:r.manager,playerId:r.player_id,overall:r.overall,round:r.round,keeper:r.keeper===null?null:Boolean(r.keeper),pickOrderVerified:Boolean(r.pick_order_verified),receipt:json(r.payload)}))};
const keepers={schema:'fellas-central-keeper-selections-v1',scope:'Recorded original selections only; not future eligibility, ownership or decision grades',rows:db.prepare('SELECT * FROM recorded_keeper_selection ORDER BY year,manager,round').all().map(r=>({year:r.year,manager:r.manager,roster:r.roster,playerId:r.player_id,overall:r.overall,round:r.round,player:json(r.payload).player??json(r.payload).playerName}))};
const legacyTracker={schema:'fellas-keeper-tracker-v1',season:2026,status:'recorded_keepers_not_next_season_declarations',source:'Central SQLite original draft receipts',managers:db.prepare("SELECT payload FROM evidence WHERE domain='keeperSelections' ORDER BY ordinal").all().map(x=>{const m=json(x.payload);return {manager:m.manager,keepers:keepers.rows.filter(r=>r.year===2026&&r.manager===m.manager).map(r=>({player:r.player,round2026:r.round}))}})};
const coverage=db.prepare('SELECT payload FROM waiver_receipt_coverage ORDER BY year').all().map(r=>json(r.payload));
const waiverRows=db.prepare('SELECT * FROM waiver_receipt ORDER BY year,week,id').all();
const waiver={schema:'fellas-central-waiver-receipts-v1',scope:'Archived provider claim windows only; failed bids are not spending; no skill grades',coverage,totals:{complete:0,failed:0,spend:0},managerSeasons:[],rows:waiverRows.map(r=>({year:r.year,managers:json(r.managers),receipt:json(r.payload)}))};
const byManager=new Map();
for(const r of waiver.rows){
 const tx=r.receipt;
 assert.equal(r.managers.length,1,'Claim allocation requires exactly one recorded claimant');
 const manager=r.managers[0],key=JSON.stringify([r.year,manager]),s=byManager.get(key)||{year:r.year,manager,complete:0,failed:0,spend:0,failedAttemptedBidTotal:0};
 if(tx.status==='complete'){s.complete++;s.spend+=tx.bid;waiver.totals.complete++;waiver.totals.spend+=tx.bid}else{s.failed++;s.failedAttemptedBidTotal+=tx.bid;waiver.totals.failed++}
 byManager.set(key,s);
}
waiver.managerSeasons=[...byManager.values()].sort((a,b)=>a.year-b.year||a.manager.localeCompare(b.manager));
const acquisitionRows=db.prepare('SELECT * FROM acquisition_receipt ORDER BY year,week,id').all();
const acquisitionCoverage=db.prepare('SELECT payload FROM acquisition_receipt_coverage ORDER BY year').all().map(r=>json(r.payload));
const acquisitions={schema:'fellas-central-acquisition-receipts-v1',scope:'Archived acquisitions only; missing drops and full ownership windows are not inferred',coverage:acquisitionCoverage,rows:acquisitionRows.map(r=>({year:r.year,manager:r.manager,roster:r.roster,bid:r.bid,receipt:json(r.payload)}))};
const managerAcquisitions={version:'seasonal-acquisition-coverage-v1',status:'observational_not_skill_rating',method:'Distinct manager/year/player-ID pickups from archived recorded add and waiver events; later starting appearances counted only after recorded transaction week. Reacquisitions are not distinct pickups.',years:acquisitionCoverage.map(r=>r.year),incompleteYear:Math.max(...acquisitionCoverage.map(r=>r.year)),rows:db.prepare(`
 WITH events AS (SELECT a.year,a.manager,a.roster,a.week,CAST(json_extract(p.value,'$.id') AS TEXT) AS player_id
 FROM acquisition_receipt a,json_each(a.payload,'$.players') p),
 distinct_players AS (SELECT year,manager,roster,player_id,min(week) AS first_week,count(*) AS events FROM events GROUP BY year,manager,roster,player_id)
 SELECT d.year,d.manager,count(*) AS distinctPlayerAdds,
 sum(CASE WHEN EXISTS(SELECT 1 FROM starter s WHERE s.year=d.year AND s.roster=d.roster AND s.player_id=d.player_id AND s.week>d.first_week) THEN 1 ELSE 0 END) AS withLaterRecordedStarts,
 sum(d.events-1) AS repeatedEventRows
 FROM distinct_players d GROUP BY d.year,d.manager ORDER BY d.year,d.manager
 `).all().map(r=>({...r}))};
db.close();
const read=p=>json(fs.readFileSync(p,'utf8'));
assert.deepEqual(espn,read('data/espn_draft_boards_named_2016_2019.json'),'ESPN receipt reconstruction differs from original');
assert.deepEqual(draft.rows.filter(r=>r.year===2025).map(r=>r.receipt),read('data-integrity/fellas-2025-provider-draft-pick-ids-v1.json').picks);
assert.deepEqual(draft.rows.filter(r=>r.year===2026).map(r=>r.receipt),read('data/fellas_2026_sleeper_draft_board_verified_v1.json').picks);
for(const year of [2025,2026])assert.equal(keepers.rows.filter(r=>r.year===year).length,20);
for(const s of coverage){
 const source=read('data-integrity/faab-provider-receipts-'+s.year+'.json');
 const rows=waiver.rows.filter(r=>r.year===s.year).map(r=>r.receipt);
 const byId=new Map(rows.map(r=>[r.id,r]));
 assert.equal(rows.length,source.receipts.length);
 for(const r of source.receipts)assert.deepEqual(byId.get(r.id),r);
 assert.equal(s.throughWeek,source.weeks.length);
}
for(const key of ['complete','failed','spend'])assert.equal(waiver.totals[key],coverage.reduce((n,s)=>n+s[key],0));
for(const s of acquisitionCoverage){const source=read('data/acquisitions_'+s.year+'.json').weeks.flatMap(w=>w.tx);const rows=acquisitions.rows.filter(r=>r.year===s.year);const byId=new Map(rows.map(r=>[r.receipt.id,r.receipt]));assert.equal(rows.length,source.length);for(const r of source)assert.deepEqual(byId.get(r.id),r);}
assert.deepEqual(managerAcquisitions.rows.filter(r=>r.year<2026),read('data/manager_acquisition_by_season_v1.json').rows.filter(r=>r.year<2026),'Historical acquisition summary parity');
const outputs={'espn-draft-board':espn,'draft-receipts':draft,'waiver-receipts':waiver,'keeper-selections':keepers,'keeper-tracker':legacyTracker,'acquisition-receipts':acquisitions,'manager-acquisition-seasons':managerAcquisitions};
for(const [name,doc] of Object.entries(outputs)){
 // Full draft receipts remain a validated research artifact until committed and certified.
 if(process.argv.includes('--published-only')&&name==='draft-receipts')continue;
 const file='data/fellas-central-'+name+'-v1.json',out=JSON.stringify(doc)+'\n';
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),out,'Historical receipt projection drift '+name);
 else if(!process.argv.includes('--validate-only'))fs.writeFileSync(file,out);
}
console.log('PASS: '+draft.rows.length+' draft receipts; '+waiver.totals.complete+' successful / '+waiver.totals.failed+' failed waiver claims; $'+waiver.totals.spend+' spend');
