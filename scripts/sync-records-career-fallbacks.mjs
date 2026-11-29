// Compatibility entrypoint: former embedded fallback sync is now a read-only
// central projection parity gate. Never recreate independent HTML statistics.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
for(const file of ['analytics/records.html','analytics/records-archive.html']){
 const html=fs.readFileSync(file,'utf8');
 assert(!/<script id="(?:book-data|records-data)" type="application\\/json">/.test(html),'Retired statistical embed '+file);
 assert(html.includes('league-data.mjs'),'Missing shared data access '+file);
}
for(const script of ['scripts/test-central-records-archive.mjs','scripts/test-primary-record-book.mjs','scripts/verify-canonical-history.mjs'])execFileSync(process.execPath,[script],{stdio:'inherit'});
console.log('Career records central parity PASS: both record books; no embedded fallback writes.');
