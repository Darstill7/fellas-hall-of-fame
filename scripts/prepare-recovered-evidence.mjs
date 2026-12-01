// Reconcile an already-approved scoring week; never change matchup history.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {prepareWeeklyEvidence} from './prepare-weekly-domain-evidence.mjs';
import {verifyWeeklyInputCoverage} from './verify-weekly-input-coverage.mjs';
const week=Number(process.argv[2]),year=2026,league='1340027406009761792';
assert(Number.isInteger(week)&&week>=1&&week<=14);
assert.equal(process.env.FELLAS_APPROVE_WEEKLY_IMPORT,'YES','Review-only import authorization required');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const games=read('data/unified_record_book_2016_2026.json').games.filter(g=>g.year===year&&g.stage==='regular'&&g.week===week);
assert.equal(games.length,5,'Already approved five games required');
const bundle=read('data-integrity/sleeper-sync-candidates/2026-domain-evidence-week'+week+'.json');
const updates=prepareWeeklyEvidence({year,week,league,games},bundle,read);
verifyWeeklyInputCoverage(week,p=>updates[p]??read(p));
for(const [p,d] of Object.entries(updates))fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
console.log('Reconciled Week '+week+': '+bundle.starterWeek.teams.length+' lineups, '+bundle.transactionWindow.count+' transaction receipts, '+bundle.waiverReceipts.length+' waiver claims, '+bundle.acquisitionWeek.tx.length+' acquisitions. Scoring ledger unchanged.');
