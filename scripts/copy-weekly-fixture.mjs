import fs from 'node:fs';import path from 'node:path';
// Generated databases and temporary fixture files are rebuilt, not copied.
// Keep every archived input, source code and published projection.
export function copyWeeklyFixture(root,tmp){
 for(const dir of ['data','data-integrity','platform','scripts','assets']){
  fs.cpSync(path.join(root,dir),path.join(tmp,dir),{recursive:true,filter:p=>!/(?:\.sqlite(?:-wal|-shm|-journal)?|\.tmp)$/.test(p)});
 }
}
