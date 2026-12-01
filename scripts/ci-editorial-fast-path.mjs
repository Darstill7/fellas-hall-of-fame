// Conservative first rollout: only existing, independently tested recap HTML.
import {changedPaths} from './classify-ci-scope.mjs';
import fs from 'node:fs';
const allowed=new Set(['tuesday-hangover/2026-week-11.html','tuesday-hangover/2026-week-12.html']);
let fast=false;
try{
 const paths=changedPaths(process.argv[2]??'',process.argv[3]??'');
 fast=paths.length>0&&paths.every(p=>allowed.has(p));
 console.log('Changed paths:',JSON.stringify(paths));
}catch(e){console.log('Full validation required:',e.message)}
console.log('Editorial-only:',fast);
if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'editorial_only='+fast+'\n');
