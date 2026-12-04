// Read-only review command. Observations are explicit input paths, not a second canonical feed.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {reconcileLiveTransactions} from './reconcile-live-transactions.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const files=process.argv.slice(2);
assert(files.length,'Provide reviewed observation JSON paths');
const ledger=read('data/unified_record_book_2016_2026.json');
const finalizedWeek=Math.max(0,...ledger.games.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
const result=reconcileLiveTransactions({finalizedWeek,transactions:read('data-integrity/keeper-2026-transaction-source-v1.json').rows,waivers:read('data-integrity/faab-provider-receipts-2026.json').receipts,acquisitions:read('data/acquisitions_2026.json').weeks.flatMap(w=>w.tx),observations:files.map(read)});
console.log(JSON.stringify(result,null,2));
