import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
// Pinned upstream schedule; no moving branch, runtime provider calls or guessed dates.
const source="https://raw.githubusercontent.com/nflverse/nfldata/363112443ef4c9bf141c40563d3cce8967ad8f48/data/games.csv";
const raw=fs.readFileSync(process.argv[2],'utf8');
function csv(line){return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m=>m[1]===undefined?m[2]:m[1].replace(/""/g,'"'));}
const lines=raw.trim().split(/\r?\n/),headers=csv(lines.shift());
const idx=Object.fromEntries(headers.map((h,i)=>[h,i]));
for(const k of ['season','week','game_type','gameday','game_id','gametime'])assert(Object.hasOwn(idx,k),'Missing source column '+k);
const dates={},evidence={},kickoffBounds={};
for(const line of lines){const c=csv(line),year=Number(c[idx.season]),week=Number(c[idx.week]),day=c[idx.gameday];if(year<2020||year>2025||c[idx.game_type]!=='REG'||week<1||week>14)continue;assert(/^\d{4}-\d{2}-\d{2}$/.test(day));dates[year]??={};evidence[year]??={};kickoffBounds[year]??={};const clock=c[idx.gametime];assert(/^\d{2}:\d{2}$/.test(clock),'Invalid kickoff clock '+c[idx.game_id]);const stamp=day+'T'+clock;const b=kickoffBounds[year][week]??={first:stamp,last:stamp,firstGame:c[idx.game_id],lastGame:c[idx.game_id]};if(stamp<b.first){b.first=stamp;b.firstGame=c[idx.game_id];}if(stamp>b.last){b.last=stamp;b.lastGame=c[idx.game_id];}if(!dates[year][week]||day<dates[year][week]){dates[year][week]=day;evidence[year][week]=[c[idx.game_id]];}else if(day===dates[year][week])evidence[year][week].push(c[idx.game_id]);}
for(let year=2020;year<=2025;year++)for(let week=1;week<=14;week++)assert(dates[year]?.[week],'Missing schedule '+year+'/'+week);
assert.equal(dates[2021][6],'2021-10-14');assert.equal(dates[2021][8],'2021-10-28');assert.equal(dates[2022][6],'2022-10-13');
fs.writeFileSync(process.argv[3],JSON.stringify({schema:'historical-first-game-dates-v1',scope:'2020–2025 NFL regular-season weeks 1–14; first and last scheduled kickoff in Eastern Time; same-day ordering only outside these bounds',source,attribution:'nflverse / Lee Sharpe, nfldata',sha256:crypto.createHash('sha256').update(raw).digest('hex'),dates,evidence,kickoffBounds},null,2)+'\n');
console.log('PASS: pinned historical first-game dates for 84 season-weeks');
