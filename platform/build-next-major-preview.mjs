// Generate all development projections together from one rebuilt central database.
// Default output is outside production data. No commits, deployment or official ownership changes.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const args=process.argv.slice(2);
if(args.length!==1)throw Error('Usage: node platform/build-next-major-preview.mjs <output-directory>');
const out=path.resolve(args[0]),root=process.cwd();
if(out===root||out===path.join(root,'data')||out.startsWith(path.join(root,'data')+path.sep))throw Error('Preview output must not overwrite production data');
fs.mkdirSync(out,{recursive:true});
const specs=[
 ['scoped-record','fellas-central-scoped-record-preview-v1.json'],
 ['player-record','fellas-central-player-record-preview-v1.json'],
 ['player-career','fellas-central-player-career-preview-v1.json'],
 ['historical-research','fellas-central-historical-research-preview-v1.json']
];
const files=[],docs=[];
for(const [key,name] of specs){
 const generate=()=>execFileSync(process.execPath,['platform/export-fellas-'+key+'-preview.mjs'],{maxBuffer:64*1024*1024});
 const bytes=generate();assert(bytes.equals(generate()),'Non-deterministic '+key);
 const doc=JSON.parse(bytes);assert.equal(doc.status,'development-preview-not-published');docs.push(doc);
 files.push({name,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
 fs.writeFileSync(path.join(out,name+'.tmp'),bytes);
}
const [manager,player,career,historical]=docs;
const year=manager.coverage.year,week=manager.coverage.throughWeek;
assert.equal(player.coverage.ledgerYear,year);assert.equal(player.coverage.ledgerWeek,week);
assert.equal(career.coverage.year,year);assert.equal(career.coverage.throughWeek,week);
assert.equal(historical.coverage.year,year);assert.equal(historical.coverage.throughWeek,week);
assert.equal(manager.officialOwnershipCredits,0);assert.equal(player.managerOwnershipCreditsAdded,0);assert.equal(historical.officialOwnershipCredits,0);
const ids=[...manager.categories,...player.categories,...historical.categories].map(c=>c.id);assert.equal(new Set(ids).size,204);
for(const {name} of files)fs.renameSync(path.join(out,name+'.tmp'),path.join(out,name));
const manifest={schema:'fellas-next-major-preview-manifest-v1',status:'development-preview-not-published',year,throughWeek:week,additionalCategories:ids.length,officialOwnershipCreditsAdded:0,files};
fs.writeFileSync(path.join(out,'manifest.json.tmp'),JSON.stringify(manifest,null,2)+'\n');fs.renameSync(path.join(out,'manifest.json.tmp'),path.join(out,'manifest.json'));
console.log('NEXT MAJOR PREVIEW '+JSON.stringify(manifest));
