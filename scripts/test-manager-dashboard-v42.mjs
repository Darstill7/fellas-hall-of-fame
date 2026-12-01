import assert from 'node:assert/strict';
import {buildManagerDashboard,buildSeasonTrajectory,buildUpcomingSchedule,careerMilestones} from '../assets/manager-dashboard-v42.mjs';
const names=['Stilly','Thommy','Mitch','Stew','Scott','Tony','Birch','Kuhl','JMid','Stover'];
const games=Array.from({length:5},(_,i)=>({year:2026,week:1,stage:'regular',home:names[2*i],away:names[2*i+1],homeScore:120,awayScore:100}));
const rows=names.map((name,i)=>({name,w:i%2?0:1,l:i%2?1:0,t:0,pf:i%2?100:120,pa:i%2?120:100}));
const guide={'2026':{summary:'Through Week 1',standings:rows}};
const core={completedThrough:{year:2026,week:1},managers:{Stilly:{w:11,l:9,t:0,games:20,annual:{2026:{w:1,l:0,t:0}},h2h:{Thommy:{w:5,l:3,t:0,games:8}}}}};
const race={verified_through_week:1,teams:{Stilly:{w:1,l:0,pf:120}},scenarios:{6:{Stilly:{playoff_pct:70,top2_pct:30}}},fixtures:{2:games.map(g=>[g.home,g.away==='Thommy'?'Tom':g.away])}};
let checks=0;const check=(a,b)=>{assert.deepEqual(a,b);checks++};
const d=buildManagerDashboard(core,guide,race,'Stilly');
check(d.week,1);check(d.season.scoringRank,1);check(d.career.winPct,.55);check(d.playoff,{playoff:70,bye:30});
check(buildManagerDashboard(core,guide,{...race,verified_through_week:0},'Stilly').playoff,null);
check(buildManagerDashboard(core,guide,{...race,scenarios:{6:{Stilly:{playoff_pct:20,top2_pct:30}}}},'Stilly').playoff,null);
const t=buildSeasonTrajectory({games},guide,'Stilly',1);check(t.streak,'W1');check(t.leagueAverage,110);check(t.recentAverage,120);
assert.throws(()=>buildSeasonTrajectory({games:games.slice(1)},guide,'Stilly',1));checks++;
assert.throws(()=>buildSeasonTrajectory({games:games.map((g,i)=>i?g:{...g,homeScore:121})},guide,'Stilly',1));checks++;
check(buildUpcomingSchedule(core,guide,race,'Stilly',1),[{week:2,opponent:'Thommy',record:{w:5,l:3,t:0}}]);
check(buildUpcomingSchedule(core,guide,{...race,verified_through_week:0},'Stilly',1),[]);
check(buildUpcomingSchedule(core,guide,{...race,fixtures:{2:Array(5).fill(['Stilly','Tom'])}},'Stilly',1),[]);
check(careerMilestones(68),{target:70,remaining:2});check(careerMilestones(70),{target:80,remaining:10});
console.log('MANAGER DASHBOARD 4.2 PASS '+JSON.stringify({checks}));

// Future season fixture: the published season, not a literal year, controls the dashboard.
const futureGuide={2027:guide[2026]};
const futureCore={...core,completedThrough:{year:2027,week:1},managers:{Stilly:{...core.managers.Stilly,annual:{2027:core.managers.Stilly.annual[2026]}}}};
assert.equal(buildManagerDashboard(futureCore,futureGuide,race,'Stilly').week,1);
assert.equal(buildSeasonTrajectory({games:games.map(g=>({...g,year:2027}))},futureGuide,'Stilly',1).streak,'W1');
assert.throws(()=>buildManagerDashboard(core,futureGuide,race,'Stilly'),/Mixed core and season years/);
console.log('PASS: next-season dashboard and mismatched year rejection');

const {resultRuns,openingLosses,currentResultStreak}=await import('../assets/streak-statistics.mjs');
const sample=[{week:1,result:'L'},{week:2,result:'L'},{week:3,result:'T'},{week:4,result:'W'},{week:6,result:'W'}];
assert.equal(openingLosses(sample),2);
assert.equal(openingLosses(sample.slice(1)),0);
assert.equal(currentResultStreak(sample),'W1');
assert.equal(resultRuns(sample).length,4);
assert.throws(()=>resultRuns([sample[0],sample[0]]),/Duplicate/);
console.log('PASS: streak gaps, ties, opening-week coverage and duplicate rejection');
