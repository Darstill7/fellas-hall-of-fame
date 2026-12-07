// Verify central evidence against source receipts and canonical tables, without writing anything.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadLiveTransactionEvidence} from '../platform/live-transaction-evidence.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const json=JSON.parse;
const payloads=table=>db.prepare('SELECT payload FROM '+table+' ORDER BY rowid').all().map(r=>json(r.payload));
const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(domain).map(r=>json(r.payload));
try {
 const expected=loadLiveTransactionEvidence({identity:payloads('identity'),matchups:payloads('matchup'),transactions:payloads('transaction_fact'),claims:db.prepare('SELECT year,payload FROM waiver_receipt').all().map(r=>({...r,payload:json(r.payload)})),acquisitions:db.prepare('SELECT year,payload FROM acquisition_receipt').all().map(r=>({...r,payload:json(r.payload)}))});
 assert.deepEqual(evidence('liveTransactionObservation'),expected.observations);
 assert.deepEqual(evidence('liveTransactionCandidate'),expected.facts);
 assert.deepEqual(evidence('liveTransactionReconciliation'),[expected.report]);
 for(const [path,sha] of Object.entries(expected.sources))assert.equal(db.prepare('SELECT blob_sha FROM source_registry WHERE path=?').get(path)?.blob_sha,sha,path);
 const cutoff=db.prepare('SELECT max(week) AS week FROM regular_matchup WHERE year=2026').get().week;
 assert.equal(expected.report.finalizedScoringThroughWeek,cutoff);
 for(const [kind,table] of [['completed_transaction','transaction_fact'],['waiver_claim','waiver_receipt'],['acquisition','acquisition_receipt']]){
  for(const r of expected.facts.filter(x=>x.kind===kind))assert(!db.prepare('SELECT id FROM '+table+' WHERE year=? AND id=?').get(r.year,r.id),'Candidate leaked into canonical '+table);
 }
 // Count coverage from the reviewed raw provider windows, not a frozen Week 12/13 total.
 const raw=Object.keys(expected.sources).flatMap(path=>json(fs.readFileSync(path,'utf8')).rawTransactions);
 assert.equal(new Set(raw.map(r=>String(r.transaction_id))).size,raw.length,'Duplicate raw transaction across reviewed windows');
 assert.equal(expected.report.matchedTransactions+expected.report.newTransactions.length,raw.filter(r=>r.status==='complete').length);
 assert.equal(expected.report.matchedWaivers+expected.report.newWaivers.length,raw.filter(r=>r.type==='waiver').length);
 assert.equal(expected.report.matchedAcquisitions+expected.report.newAcquisitions.length,raw.filter(r=>r.status==='complete'&&['free_agent','waiver','add'].includes(r.type)&&Object.keys(r.adds??{}).length>0).length);
 console.log(JSON.stringify({status:'PASS',cutoff,windows:expected.observations.length,candidates:expected.facts.length,additionalSpend:expected.report.additionalCompletedSpend}));
} finally {db.close()}
