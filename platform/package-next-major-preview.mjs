// Package all four projections as one atomic, content-checked website data file.
// This command writes only the explicitly supplied staging destination.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [dir,destination,year,week]=process.argv.slice(2);
assert(dir&&destination&&year&&week,'Usage: package-next-major-preview.mjs <bundle-directory> <staging-file> <year> <week>');
const target=path.resolve(destination);
assert(!target.startsWith(path.resolve('data')+path.sep),'Do not overwrite production data in preview packaging');
execFileSync(process.execPath,['scripts/verify-next-major-preview-bundle.mjs',dir,year,week],{stdio:'inherit'});
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const projections=Object.fromEntries(manifest.files.map(f=>[f.name,JSON.parse(fs.readFileSync(path.join(dir,f.name),'utf8'))]));
const bundle={schema:'fellas-next-major-website-bundle-v1',manifest,projections};
const bytes=JSON.stringify(bundle,null,2)+'\n';
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target+'.tmp',bytes,{flag:'wx'});
try{fs.renameSync(target+'.tmp',target)}catch(e){fs.rmSync(target+'.tmp',{force:true});throw e}
console.log('PACKAGED '+createHash('sha256').update(bytes).digest('hex')+' '+Buffer.byteLength(bytes)+' bytes');
