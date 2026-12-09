import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildActiveSeasonContext} from '../assets/active-season-context.mjs';
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8'));
const input={home:read('home-current-season-v1.json'),race:read('playoff_race_v1.json'),guide:read('fellas-central-season-guide-v1.json'),postseason:read('fellas-central-current-postseason-v1.json')};
const ctx=buildActiveSeasonContext(input);
assert.equal(ctx.year,input.home.year);
assert.equal(ctx.regularThroughWeek,input.home.throughWeek);
assert.equal(ctx.managers.length,Object.keys(input.race.teams).length);
for(const mutate of [x=>x.race.verified_through_week--,x=>x.home.games.pop(),x=>x.home.games[0].home=x.home.games[0].away,x=>x.guide[x.home.year].games--,x=>x.race.as_of='2019-01-01']){const x=structuredClone(input);mutate(x);assert.throws(()=>buildActiveSeasonContext(x));}
console.log('PASS: published website season context and stale/missing/mixed season evidence rejection');
