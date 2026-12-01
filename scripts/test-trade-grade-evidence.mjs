import assert from 'node:assert/strict';
import {recountTradeEvidence} from '../platform/trade-grade-evidence.mjs';
const t={year:2026,id:'x',providerWeek:1,sides:[{manager:'A',rosterId:'1',incoming:[{id:'p',name:'Player'}],outgoing:[{id:'q',name:'Other'}],faabIn:0,faabOut:0,picksIn:[],picksOut:[]}]};
const starts=[1,2,3,4].flatMap(week=>Array.from({length:10},(_,i)=>({year:2026,week,roster:String(i+1),playerId:i===0?'p':'q'+i,position:'RB',points:i===0?20:10})));
const args={trades:[t],starts,ownership:[{year:2026,tradeId:'x',roster:'1',playerId:'p',firstExit:{id:'exit',week:3}}],coverage:[1,2,3,4].map(week=>({year:2026,week,teams:10})),games:[{year:2026,week:4,stage:'regular'}],transactions:[],keepers:[]};
const [r]=recountTradeEvidence(args);assert.equal(r.points,20);assert.equal(r.utility,10);assert.equal(r.exposure,1);assert.equal(r.boundaryStarts,2);assert.equal(r.officialGrade,null);
const [unknown]=recountTradeEvidence({...args,ownership:[{...args.ownership[0],firstExit:{id:'unknown'}}]});assert.equal(unknown.exposure,null);assert(unknown.issues.length);
assert.throws(()=>recountTradeEvidence({...args,ownership:[]}),/Missing ownership/);
console.log('PASS: common trade evidence boundaries, baseline, unresolved exit and no official grade');

const [preseason]=recountTradeEvidence({...args,trades:[{...t,completedAt:'2026-08-31T12:00:00Z'}]});assert.equal(preseason.points,40);assert.equal(preseason.exposure,2);assert.equal(preseason.assets[0].boundaries[0].disposition,'SUPPORTED_INCLUDED');

const historic={...args,trades:[{...t,year:2021,providerWeek:6,completedAt:'2021-10-13T16:00:00Z'}],starts:starts.map(p=>({...p,year:2021,week:p.week+5})),ownership:[{...args.ownership[0],year:2021,firstExit:{id:'exit',week:8}}],coverage:args.coverage.map(c=>({...c,year:2021,week:c.week+5})),games:[{year:2021,week:9,stage:'regular'}],timing:{historical_first_game_dates:{2021:{6:'2021-10-14'}}}};assert.equal(recountTradeEvidence(historic)[0].starts,2);assert.equal(recountTradeEvidence({...historic,trades:[{...historic.trades[0],completedAt:'2021-10-14T12:00:00Z'}]})[0].starts,1);

const timed={...historic,timing:{historical_kickoff_bounds:{2021:{6:{first:'2021-10-14T20:20',last:'2021-10-18T20:15'}}}}};
assert.equal(recountTradeEvidence({...timed,trades:[{...historic.trades[0],completedAt:'2021-10-14T23:59:00Z'}]})[0].starts,2);
assert.equal(recountTradeEvidence({...timed,trades:[{...historic.trades[0],completedAt:'2021-10-15T00:20:00Z'}]})[0].starts,1);
assert.equal(recountTradeEvidence({...timed,trades:[{...historic.trades[0],completedAt:'2021-10-19T01:00:00Z'}]})[0].assets[0].boundaries[0].disposition,'SUPPORTED_EXCLUDED');
