import {deriveRatingLuck} from '../assets/rating-luck-from-matchups.mjs';
// Formula integrity and reproducibility checks for the living all-time rating.
// Run: node scripts/verify-fellas-rating.mjs
import fs from 'node:fs';
import {makeRatings,WEIGHTS} from '../assets/fellas-rating-model.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const projection=read('data/fellas-central-career-v1.json');
const careers={...projection.core,regularSeasonGames:projection.regularSeasonGames};
const inputs={guide:read('data/fellas-central-season-guide-v1.json'),careers,luck:deriveRatingLuck(read('data/fellas-central-matchups-v1.json'),careers),endings:read('data/manager_verified_season_endings_v1.json'),playoffBrackets:[...read('data/verified_espn_playoff_brackets_2016_2019.json').seasons,...read('data/verified_sleeper_playoff_brackets_2020_2025.json').seasons]};
const rows=makeRatings(inputs);
const fail=msg=>{throw Error(msg)};
if(rows.length!==14||new Set(rows.map(x=>x.name)).size!==14)fail('Current franchises must be unique and total 10');
if(WEIGHTS.playoffs!==10||WEIGHTS.titles!==30)fail('Success-first rings and playoff emphasis drifted');
if(Object.values(WEIGHTS).reduce((a,b)=>a+b,0)!==100)fail('Rating component maximum is not 100');
for(const [i,r] of rows.entries()){
 if(r.rank!==i+1||!Number.isFinite(r.score)||r.score<0||r.score>100)fail('Invalid rank or range for '+r.name);
 if(Math.round(r.score*10)!==r.score*10)fail('Score must be one decimal '+r.name);
 if(Math.abs(Object.values(r.breakdown).reduce((a,b)=>a+b,0)-r.score)>.41)fail('Component-to-total parity '+r.name);
 if(i&&rows[i-1].score<r.score)fail('Rank ordering broken');
}
const tom=rows.find(x=>x.name==='Thommy');
if(!tom.qualifiedYears.includes(2016)||!tom.qualifiedYears.includes(2024))fail('Verified playoff qualification missing for Thommy');
if(!rows.find(x=>x.name==='Stilly').qualifiedYears.includes(2022))fail('Stilly 2022 verified playoff qualification missing');
if(tom.titleYears.join(',')!=='2016,2017,2018,2024')fail('Thommy championship evidence changed');
if(tom.sevenYearTitles!==1)fail('Thommy must have exactly one championship in 2019–2025');
const recency=.25+.75*Math.pow(.5,0/3.5),old=.25+.75*Math.pow(.5,9/3.5);
if(!(old<recency&&old>.25))fail('Aging championship curve broken');
if(!rows.find(x=>x.name==='Scott').titleYears.includes(2025))fail('2025 champion missing');
const page=fs.readFileSync('analytics/power-ratings.html','utf8');
const ui=fs.readFileSync('assets/fellas-rating-page.mjs','utf8');
if(!page.includes('Eight bounded components')||!page.includes('Verified playoff appearances <strong>10</strong>')||!page.includes('Recent competitive form <strong>5</strong>')||!page.includes('Scoring dimensions</small>'))fail('Public rating method text is stale');
if(!ui.includes("playoffs:'Playoffs'")||!ui.includes("'espnBrackets'")||!ui.includes("'sleeperBrackets'"))fail('Rating UI not sourcing verified playoff brackets');
if(!page.includes('id="ranking"')||!page.includes('fellas-rating-page.mjs')||!ui.includes('makeRatings')||!ui.includes('fellas-rating-model.mjs'))fail('Rating page not connected to canonical model');
console.log('Fellas ratings PASS: '+rows.map(r=>r.name+' '+r.score.toFixed(1)).join(' | '));

const stover=rows.find(x=>x.name==='Stover');
if(!stover||!stover.titleYears.includes(2022)||stover.breakdown.finals<=0)fail('Stover championship must count toward championship-game appearances');
for(const rating of rows)if(rating.titleYears.length&&rating.breakdown.finals<=0)fail('Champion has zero finals-appearance score: '+rating.name);
console.log('Finals-appearance rating credits championship winners PASS');
