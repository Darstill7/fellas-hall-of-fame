import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL('../data/'+name, import.meta.url), 'utf8'));
const cents = n => { assert.equal(typeof n,'number'); assert(Number.isFinite(n)); return Math.round(n*100); };
const years = [2020,2021,2022,2023,2024,2025];

export function validatePunishmentAwards(placements, receipts) {
  assert.deepEqual(placements.seasons.map(s=>s.year).sort(), years);
  assert.deepEqual(receipts.seasons.map(s=>s.year).sort(), years);
  const expected = new Map();
  for (const season of placements.seasons) {
    const year = season.year;
    const receipt = receipts.seasons.find(s=>s.year===year);
    const bowl = receipt.shitterBowl;
    assert.equal(bowl.weeks.length,2,year+' consolation weeks');
    assert.equal(bowl.weeks[1],bowl.weeks[0]+1,year+' consecutive weeks');
    assert.equal(season.finishers.length,10,year+' finishers');
    assert.equal(new Set(season.finishers.map(f=>f.manager)).size,10,year+' unique finishers');
    assert.deepEqual(season.finishers.map(f=>f.rank).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
    assert.deepEqual(season.finishers.map(f=>[f.rank,f.manager]).sort((a,b)=>a[0]-b[0]),receipt.finalPlacements.map(f=>[f.place,f.manager]).sort((a,b)=>a[0]-b[0]),year+' official placements');
    assert.equal(bowl.standings.length,4,year+' entrants');
    assert.equal(new Set(bowl.standings.map(r=>r.manager)).size,4,year+' unique entrants');
    assert.deepEqual(bowl.standings.map(r=>r.officialFinish).sort((a,b)=>a-b),[7,8,9,10]);
    const scored = bowl.standings.map(row=>{
      assert.equal(row.weeklyScores.length,2,year+' '+row.manager+' scores');
      assert.equal(season.finishers.find(f=>f.manager===row.manager)?.rank,row.officialFinish);
      const total = row.weeklyScores.reduce((sum,n)=>sum+cents(n),0);
      assert.equal(cents(row.total),total,year+' '+row.manager+' cumulative total');
      return {manager:row.manager,total};
    }).sort((a,b)=>a.total-b.total);
    assert(scored[0].total<scored[1].total,year+' unresolved punishment tie');
    assert.equal(bowl.manager,scored[0].manager,year+' receipt winner');
    assert.equal(cents(bowl.points),scored[0].total,year+' receipt total');
    assert.equal(season.shitterOfTheYear,scored[0].manager,year+' projected award');
    const manager = scored[0].manager;
    expected.set(manager,[...(expected.get(manager)||[]),year]);
  }
  const participants = new Set(placements.seasons.flatMap(s=>s.finishers.map(f=>f.manager)));
  assert.equal(placements.managers.length,participants.size);
  assert.deepEqual(placements.managers.map(m=>m.manager).sort(),[...participants].sort());
  for(const manager of placements.managers) assert.deepEqual([...manager.shitterYears].sort(),(expected.get(manager.manager)||[]).sort(),manager.manager+' award history');
  return expected;
}

const placements = read('fellas_final_placements_2020_2025.json');
const receipts = read('sleeper_postseason_placement_receipts_2020_2025.json');
validatePunishmentAwards(placements,receipts);
// Mutation check: a prior rank-10 assignment must fail even with unchanged receipts.
const stale = structuredClone(placements);
stale.seasons.find(s=>s.year===2020).shitterOfTheYear = stale.seasons.find(s=>s.year===2020).finishers.find(f=>f.rank===10).manager;
assert.throws(()=>validatePunishmentAwards(stale,receipts),/projected award/);
console.log('PASS: six punishment awards, 24 cumulative totals, 60 official placements, manager histories and stale-award mutation.');
