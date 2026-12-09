// Shadow collection only: never changes canonical data or publishes.
import fs from 'node:fs';
import {loadActiveSeason,activeRegularWeek} from '../platform/active-season.mjs';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {certifyWeeklyObservations} from '../platform/autonomous-weekly-certification.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const policy=loadActiveSeason({read});
const ledger=read('data/unified_record_book_2016_2026.json');
const last=activeRegularWeek(policy,ledger.games);
const replayArg=process.argv.find(a=>a.startsWith('--replay-week='));
const replay=process.argv.includes('--replay-current')||Boolean(replayArg);
const target=replayArg?Number(replayArg.split('=')[1]):last;
if(replay&&(!Number.isInteger(target)||target<1||target>last))throw Error('Invalid archived replay week');
const previousWeek=replay?target-1:last,week=previousWeek+1;
const out=process.env.AUTONOMOUS_OUTPUT_DIR;
if(!out)throw Error('Explicit isolated output directory required');
fs.mkdirSync(out,{recursive:true});
const write=(name,x)=>fs.writeFileSync(path.join(out,name),JSON.stringify(x,null,2)+'\n');
if(week>policy.regularSeasonWeeks){write('status.json',{status:'POSTSEASON_REQUIRED',week});process.exit(0)}
const provider=createSleeperProvider();
const a=await provider.observe(policy,week);
if(a.status==='NOT_FINAL'){if(replay)throw Error('Published replay week not finalized');write('status.json',a);process.exit(0)}
await sleep(policy.minObservationGapMs+1000);
const b=await provider.observe(policy,week);
const result=certifyWeeklyObservations({policy,previousWeek,observations:[a,b]});
write('observations.json',[a,b]);write('status.json',result);
console.log(JSON.stringify(result));
