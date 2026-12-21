import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
const root=fs.mkdtempSync(resolve(tmpdir(),'fellas-rounds-')),dir=root+'/data-integrity/postseason-editorial/';
const path='data-integrity/postseason-editorial/2026-week15-preview.json';
const preview=JSON.parse(fs.readFileSync(path));
try{
fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(root+'/data');
fs.cpSync('data-integrity/season-close',root+'/data-integrity/season-close',{recursive:true});
fs.copyFileSync(path,root+'/'+path);
function run(ok=true){
 const proc=spawnSync(process.execPath,[resolve('scripts/build-2026-shitter-bowl.mjs')],{cwd:root,encoding:'utf8'});
 assert.equal(proc.status===0,ok,proc.stderr);
 return JSON.parse(fs.readFileSync(root+'/data/fellas-central-shitter-bowl-2026.json'));
}
const snapshots=[run()];
assert(snapshots[0].rows.every(r=>r.total===null));
const d=structuredClone(preview);
const game=(home,away)=>({home,away,homeScore:90,awayScore:85,winner:home});
for(const week of [15,16,17]){
 d.status='final';d.week=week;d.round=['opening','semifinal','final'][week-15];
 d.titleGames=week===15?[game('Tony','Stilly'),game('Birch','JMid')]:week===16?[game('Mitch','Birch'),game('Stew','Tony')]:[game('Mitch','Stew')];
 if(week>15)d.byes=[];
 d.shitterBowl.forEach((r,i)=>{const points=[[0,10,100,100],[10.01,0.01,100,100],[0,0,100,100]][week-15][i];r.weeks.push({week,points});r.cumulativePoints+=points});
 if(week>15){
  const next=structuredClone(d);
  next.status='preview';
  next.titleGames=next.titleGames.map(({home,away})=>({home,away}));
  next.shitterBowl.forEach(row=>{row.weeks.pop();row.cumulativePoints=row.weeks.reduce((s,w)=>s+w.points,0)});
  fs.writeFileSync(dir+'2026-week'+week+'-preview.json',JSON.stringify(next));
  const forecast=run();
  assert.equal(forecast.throughWeek,week-1);
  snapshots.push(forecast);
 }
 const file=dir+'2026-week'+week+'-final.json';
 fs.writeFileSync(file,JSON.stringify(d));
 const board=run();snapshots.push(board);assert.equal(board.throughWeek,week);assert.equal(board.lowest.length,week===15?1:2);
 const changed=structuredClone(d);
 if(week>15)changed.priorRounds[0].games[0].homeScore+=1;
 else [changed.titleGames[0].away,changed.titleGames[1].away]=[changed.titleGames[1].away,changed.titleGames[0].away];
 fs.writeFileSync(file,JSON.stringify(changed));run(false);
 const copy=structuredClone(d);copy.shitterBowl[0].cumulativePoints+=1;
 fs.writeFileSync(file,JSON.stringify(copy));run(false);
 if(week>15){copy.shitterBowl[0].weeks[0].points+=1;fs.writeFileSync(file,JSON.stringify(copy));run(false)}
 fs.writeFileSync(file,JSON.stringify(d));d.priorRounds.push({week,games:d.titleGames});
}
if(process.env.FELLAS_TEST_ROUNDS)fs.writeFileSync(process.env.FELLAS_TEST_ROUNDS,JSON.stringify(snapshots));
console.log('PASS preview, zero, Weeks 15–17, shared low, inconsistent totals, altered earlier results');
}finally{fs.rmSync(root,{recursive:true});}
