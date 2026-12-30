// Only artifacts produced in the current clean checkout are eligible.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,lstatSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const roster='data/current-rosters-v1.json';
const rosterSet=[roster,'data/keeper_ownership_snapshot_2026_v1.json',
 'data-integrity/roster-faab-observation-2026.json','data/fellas-central-roster-budget-2026.json'];
const board='data/fellas-central-shitter-bowl-2026.json';
const result=/^data-integrity\/postseason-editorial\/2026-week(?:1[567]-final|1[67]-preview)\.json$/;
const activity=/^data-integrity\/reviewed-live-transaction-evidence\/2026-week1[567]\.json$/;

export function checkScope(mode,files){
 assert(['postseason','roster'].includes(mode));
 assert(files.length>0,'Empty release');
 const paths=new Set(files.map(f=>f.path));
 assert.equal(paths.size,files.length);
 for(const {path,status} of files){
  if(mode==='postseason'){
   assert(path===board?status==='M':result.test(path)&&status==='A','Unexpected or rewritten playoff file '+path);
  }else{
   assert(rosterSet.includes(path)?status==='M':activity.test(path)&&['M','A'].includes(status),'Unexpected roster file '+path);
  }
 }
 if(mode==='postseason')assert(paths.has(board)&&paths.size>1,'Require both projection and new evidence');
 else assert(rosterSet.filter(p=>!p.includes('keeper_')).every(p=>paths.has(p)),'Incomplete roster release');
}

export function meaningful(before,after,now){
 const old=Date.parse(before.collectedAt),fresh=Date.parse(after.collectedAt);
 assert(fresh>old&&fresh<=now&&now-fresh<15*60000,'Outdated roster candidate');
 return fresh-old>=86400000||!isDeepStrictEqual(before.teams,after.teams);
}

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trimEnd();
export function inspect(mode){
 const raw=git('diff','--cached','--name-status','--no-renames','-z').split('\0');
 const files=[];
 for(let i=0;i<raw.length-1;i+=2)files.push({status:raw[i],path:raw[i+1]});
 checkScope(mode,files);
 assert.equal(git('status','--porcelain','--untracked-files=all').split('\n').length,files.length,'Unexpected working tree');
 git('diff','--exit-code');
 for(const {path} of files){
  assert(lstatSync(path).isFile()&&git('ls-files','-s','--',path).startsWith('100644 '));
  JSON.parse(readFileSync(path,'utf8'));
 }
 if(mode==='roster'){
  const before=JSON.parse(git('show','HEAD:'+roster));
  const after=JSON.parse(readFileSync(roster));
  if(!meaningful(before,after,Date.now())&&!files.some(f=>activity.test(f.path)))return 'UNCHANGED';
 }
 return 'VERIFIED';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(inspect(process.argv[2]));
