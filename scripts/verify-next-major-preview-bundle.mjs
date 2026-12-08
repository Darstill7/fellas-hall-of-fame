// Verify a complete coordinated preview bundle against the independently approved week.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [dir,yearArg,weekArg]=process.argv.slice(2),year=Number(yearArg),week=Number(weekArg);
assert(dir&&Number.isInteger(year)&&year>=2020&&Number.isInteger(week)&&week>=1&&week<=14,'Expected output directory, season and completed regular week');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
assert.equal(manifest.schema,'fellas-next-major-preview-manifest-v1');
assert.equal(manifest.status,'development-preview-not-published');
assert.equal(manifest.year,year);assert.equal(manifest.throughWeek,week);
assert.equal(manifest.additionalCategories,204);assert.equal(manifest.officialOwnershipCreditsAdded,0);
const expected=['fellas-central-scoped-record-preview-v1.json','fellas-central-player-record-preview-v1.json','fellas-central-player-career-preview-v1.json','fellas-central-historical-research-preview-v1.json'];
assert.deepEqual(manifest.files.map(f=>f.name).sort(),expected.sort());
for(const f of manifest.files){
 const bytes=fs.readFileSync(path.join(dir,f.name));assert.equal(bytes.length,f.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
 const doc=JSON.parse(bytes);
 assert.equal(doc.status,manifest.status);
 assert.equal(doc.coverage.year??doc.coverage.ledgerYear,year);assert.equal(doc.coverage.throughWeek??doc.coverage.ledgerWeek,week);
}
console.log('PASS complete coordinated preview bundle through '+year+' Week '+week);
