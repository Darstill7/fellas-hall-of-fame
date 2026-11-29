import fs from 'node:fs';
import assert from 'node:assert/strict';
import {baseline,utility} from './research-trade-grading-v2.mjs';
export const weights={production:60/95*100,lineup:30/95*100,other:5/95*100};
export const maxKeeperBonus=5;
// Candidate weights recovered from prior project discussion; component calibration not certified.
export function weightedGrade(components, blockers=[], keeperBonus=0) {
 if(!Number.isFinite(keeperBonus)||keeperBonus<0||keeperBonus>maxKeeperBonus)throw Error('invalid keeper bonus');
 const missing=Object.keys(weights).filter(k=>!Number.isFinite(components[k])||components[k]<0||components[k]>100);
 const known=Object.keys(weights).filter(k=>!missing.includes(k));
 const earned=known.reduce((s,k)=>s+weights[k]*components[k]/100,0);
 const unknownWeight=missing.reduce((s,k)=>s+weights[k],0);
 const round=x=>Math.round(x*100)/100;
 return {score:missing.length||blockers.length?null:round(Math.min(100,earned+keeperBonus)),baseScore:missing.length||blockers.length?null:round(earned),keeperBonus,possibleRange:[round(Math.min(100,earned+keeperBonus)),round(Math.min(100,earned+unknownWeight+keeperBonus))],missing,blockers,officialGrade:null};
}
const input=JSON.parse(fs.readFileSync('data-integrity/trade-grading-v2/2025-research-input.json','utf8'));
const ownership=JSON.parse(fs.readFileSync('data-integrity/trade-grading-v2/2025-ownership-input.json','utf8'));
const archive=JSON.parse(fs.readFileSync('data/player_starts_2025.json','utf8'));
const b=baseline(archive.weeks,2025);
const pos=new Map();
for(const w of archive.weeks)for(const t of w.teams)for(const p of t.players) {
 const id=String(p[0]); if(pos.has(id)&&pos.get(id)!==p[2])throw Error('ambiguous position '+id);pos.set(id,p[2]);
}
const editorial={
 '1273856224776962053':{Stew:'C+',Kuhl:'A'},
 '1274473433362604032':{JMid:'D+',Stew:'A-'},
 '1276026193660899328':{Stilly:'B',Stew:'A'},
 '1276326233327570944':{Thommy:'B+',Stover:'D'},
 '1276373761972527104':{Stew:'B+',Birch:'D'},
 '1294424036499025920':{Stilly:'D',Stover:'B-'},
 '1294402688213057536':{Stilly:'A-',JMid:'B+',Thommy:'A-'},
 '1294724519813988352':{Stew:'B',Kuhl:'B+'}
};
// Explicit experimental calibration, not fitted to editorial grades.
// Rate per remaining regular-season week avoids rewarding early trades solely for duration.
// Package differential compares actual receiving-side returns, NOT legal no-trade alternatives.
const round=x=>Math.round(x*100)/100;
const clamp=x=>Math.max(0,Math.min(100,x));
const labels={'1273856224776962053':'Henry–Collins','1276326233327570944':'Addison–Evans','1276373761972527104':'Johnston–Tuten','1276026193660899328':'Chase–Gibbs','1274473433362604032':'Henderson–Jones/Charbonnet','1294724519813988352':'Henry return','1294402688213057536':'Three-team','1294424036499025920':'Thomas–Diggs'};
export function competitiveProxy(cases,window) {
 // Observed sensitivity, never causal wins. Zero observed cases is not evidence of zero improvement.
 const regular=cases.filter(c=>c.stage==='regular'&&c.margin>0&&c.points>=c.margin);
 const bracket=cases.filter(c=>['quarterfinal','semifinal','final','championship'].includes(c.stage)&&c.margin>0&&c.points>=c.margin);
 const distinct=xs=>new Set(xs.map(c=>c.week)).size;
 const regularCount=distinct(regular),bracketCount=distinct(bracket);
 // Candidate anchors: neutral 75, plus up to 25 for observed margin sensitivity.
 // Regular score reaches 100 at 1 sensitive game per 3 eligible weeks;
 // bracket score reaches 100 at two observed sensitive wins.
 const regularScore=75+25*Math.min(1,3*regularCount/window);
 const bracketScore=75+25*Math.min(1,bracketCount/2);
 const contribution=.15*regularScore+.15*bracketScore;
 return {regularCount,bracketCount,regularScore:round(regularScore),bracketScore:round(bracketScore),lineupKnown:round(contribution),lineupRange:[round(contribution),round(contribution+70)],lineupIllustration:round(contribution+70*.75),causalWins:null,excludedConsolation:cases.filter(c=>c.stage==='consolation').length};
}
assert.equal(competitiveProxy([{week:16,stage:'semifinal',margin:7.98,points:14}],4).bracketCount,1);
assert.equal(competitiveProxy([{week:15,stage:'consolation',margin:.12,points:12.5}],4).bracketCount,0);
assert.equal(competitiveProxy([{week:8,stage:'regular',margin:8,points:7}],4).regularCount,0);
assert.equal(competitiveProxy([{week:8,stage:'regular',margin:8,points:9},{week:8,stage:'regular',margin:8,points:10}],4).regularCount,1);
const report=input.matched.map((t,idx)=>({id:t.id,sides:t.managers.map(manager=>{
 const rows=t.weeks.filter(w=>w.week<=14).flatMap(w=>w.sides.filter(s=>s.manager===manager).flatMap(s=>s.assets.map(a=>({week:w.week,id:String(a.id),position:pos.get(String(a.id)),points:a.points}))));
 const keys=rows.map(r=>r.week+':'+r.id);assert.equal(new Set(keys).size,keys.length);
 const u=utility(rows,b);
 const blockers=['production score calibration not validated','legal alternate lineup evidence incomplete','other asset valuation not calibrated'];
 if(t.id==='1294402688213057536'&&manager==='Thommy')blockers.push('9.30 postseason paired-point discrepancy');
 return {manager,regularPoints:Math.round(rows.reduce((s,r)=>s+r.points,0)*100)/100,starts:rows.length,starterQuartileSurplus:u.starterQuartileUtility,missingBaseline:u.missing,pairedPoints:t.totals.find(s=>s.manager===manager)?.points,editorialCandidate:editorial[t.id][manager],weighted:weightedGrade({},blockers)};
})}));
// Source-confirmed retention only; bonus size is a candidate, not keeper surplus valuation.
const keeperAttribution={
 '1273856224776962053':{Kuhl:['7569']},
 '1276026193660899328':{Stew:['9221']},
 '1294402688213057536':{Stilly:['7547'],JMid:['7564']}
};
const rosterByManager={Stilly:1,JMid:2,Thommy:3,Stew:4,Kuhl:9,Stover:8,Birch:10};
export function keeperExtra(picks) {
 return Math.min(maxKeeperBonus, picks.filter(p=>p.isKeeper===true).length*2);
}
// Observed starter-use proxy, not medical availability. Exit week excluded unless
// a source-observed start establishes exposure. Incoming transaction week included
// only when observed; strict subsequent weeks form the denominator otherwise.
const exitWeek={'2025-11-13':11,'2025-11-12':11,'2025-10-16':7,'2025-12-10':15};
export function exposure(spells,rows,startWeek) {
 let playerWeeks=0;
 for(const p of spells){
   const end=p.end?exitWeek[p.end.date]:15;
   if(end===undefined)throw Error('unmapped exit date '+p.end.date);
   const observed=new Set(rows.filter(r=>r.id===String(p.playerId)).map(r=>r.week));
   for(let w=startWeek;w<=14;w++)if((w>startWeek&&w<end)||observed.has(w))playerWeeks++;
 }
 return {playerWeeks,starts:rows.length,usage:playerWeeks?rows.length/playerWeeks:null};
}
export function letter(score){
 if(score===null)return null;
 for(const [cut,grade] of [[97,'A+'],[93,'A'],[90,'A-'],[87,'B+'],[83,'B'],[80,'B-'],[77,'C+'],[73,'C'],[70,'C-'],[67,'D+'],[63,'D'],[60,'D-']])if(score>=cut)return grade;
 return 'F';
}
// Other assets: neutral 75 for explicitly verified player-only deals.
// Net FAAB is scored relative to the season budget; no assumption of zero on missing data.
// Pick values must be supplied in calibrated FAAB-equivalent units or remain unknown.
export function assetScore({verified=false,netFaab=null,budget=null,netPickValue=null}={}){
 if(!verified||!Number.isFinite(netFaab)||!Number.isFinite(netPickValue)||!Number.isFinite(budget)||budget<=0)return null;
 return clamp(75+100*(netFaab+netPickValue)/budget);
}
assert.equal(assetScore(),null);
assert.equal(assetScore({verified:true,netFaab:0,netPickValue:0,budget:100}),75);
assert.equal(assetScore({verified:true,netFaab:-5,netPickValue:0,budget:100}),70);
assert.equal(assetScore({verified:true,netFaab:20,netPickValue:0,budget:100}),95);
assert.equal(assetScore({verified:true,netFaab:null,netPickValue:0,budget:100}),null);
const txWeek={'1273856224776962053':2,'1276326233327570944':3,'1276373761972527104':3,'1276026193660899328':3,'1274473433362604032':3,'1294724519813988352':11,'1294402688213057536':11,'1294424036499025920':11};
for(const [idx,t] of report.entries()){
 const window=15-txWeek[t.id];
 for(const s of t.sides){
  const peers=t.sides.filter(x=>x!==s);
  const differential=s.starterQuartileSurplus-peers.reduce((v,x)=>v+x.starterQuartileSurplus,0)/peers.length;
  const rate=s.starterQuartileSurplus/window;
  const netScore=clamp(75+3*differential/window);
  const rateScore=clamp(65+3*rate);
  // 15% availability and 10% ownership-normalized return remain unknown:
  // starts alone do not establish healthy availability or exposure by player.
  const productionKnown=0.5*netScore+0.25*rateScore;
  const productionRange=[round(productionKnown),round(productionKnown+25)];
  const cases=input.impact.filter(c=>c.trade===labels[t.id]&&c.manager===s.manager);
  const regular=cases.filter(c=>c.stage==='regular').length;
  const bracket=cases.filter(c=>['quarterfinal','semifinal','final','championship'].includes(c.stage)).length;
  // Sensitivity counts are descriptive only, not wins caused or lineup improvement.
  // Midpoint assumes neutral missing components for illustration, never certification.
  const evidence=input.matched.find(x=>x.id===t.id);
  const observed=evidence.weeks.filter(w=>w.week<=14).flatMap(w=>w.sides.filter(x=>x.manager===s.manager).flatMap(x=>x.assets.map(a=>({...a,week:w.week,id:String(a.id)}))));
  const spells=ownership.spells.filter(x=>x.trade===t.id&&String(x.roster)===String(rosterByManager[s.manager]));
  assert.ok(spells.length);
  assert.ok(observed.every(a=>spells.some(p=>String(p.playerId)===a.id)));
  const e=exposure(spells,observed,txWeek[t.id]);
  assert.ok(e.usage===null||e.usage<=1);
  const usageScore=e.usage===null?null:clamp(50+50*e.usage);
  const ownershipScore=e.playerWeeks?clamp(65+5*s.starterQuartileSurplus/e.playerWeeks):null;
  const productionComplete=productionKnown+.15*(usageScore??50)+.10*(ownershipScore??50);
  // Observable positional starter improvement proxy: acquired player versus
  // contemporaneous lower-quartile starter. Not a legal alternate lineup.
  const starterProxy=clamp(75+4*(s.starts?s.starterQuartileSurplus/s.starts:0));
  // Positional fit proxy: observed fraction of acquired starts exceeding baseline.
  const positive=observed.filter(a=>{const v=b[a.week]?.[pos.get(a.id)]?.points;return Number.isFinite(v)&&a.points>v;}).length;
  const fitProxy=s.starts?clamp(50+50*positive/s.starts):50;
  // Depth proxy measures distinct acquired players actually used, not bench depth.
  const used=new Set(observed.map(a=>a.id)).size;
  const depthProxy=clamp(50+50*used/spells.length);
  const productionMid=productionComplete;
  s.exposureCalibration={...e,usageScore,ownershipScore,status:'OBSERVED_USAGE_NOT_HEALTH_OR_KICKOFF_ELIGIBILITY'};
  s.rosterProxy={starterProxy,fitProxy,depthProxy,positiveStarts:positive,distinctUsed:used,acquiredPlayers:spells.length,status:'OBSERVED_STARTER_PROXY_NOT_COUNTERFACTUAL'};
  const competitive=competitiveProxy(cases,window);
  const ids=keeperAttribution[t.id]?.[s.manager]??[];
  const keeperPicks=input.keeperPicks.filter(p=>ids.includes(String(p.playerId))&&String(p.selectionTeamId)===String(rosterByManager[s.manager]));
  assert.equal(keeperPicks.length,ids.length);
  const bonus=keeperExtra(keeperPicks);
  const lineupProxy=competitive.lineupKnown+.40*starterProxy+.25*fitProxy+.05*depthProxy;
  const other=assetScore(); // normalized transaction response omitted FAAB transfers
  const scenario=(asset,keeper=bonus)=>round(Math.min(100,(60*productionMid+30*lineupProxy+5*asset)/95+keeper));
  const illustrativeBase=round((60*productionMid+30*lineupProxy+5*(other??75))/95);
  s.assetCalibration={score:other,status:'FAAB_TRANSFER_EVIDENCE_MISSING',scenarioOnly:75};
  s.sensitivity={assetLow:scenario(0),assetNeutral:scenario(75),assetHigh:scenario(100),withoutKeeper:scenario(75,0),withMaximumKeeper:scenario(75,5)};
  s.sensitivity.letters=[letter(s.sensitivity.assetLow),letter(s.sensitivity.assetHigh)];
  const illustrative=round(Math.min(100,illustrativeBase+bonus));
  s.keeperCalibration={bonus,confirmedPicks:keeperPicks.map(p=>({id:p.playerId,name:p.playerName,round:p.round})),status:'CANDIDATE_RETENTION_BONUS_NOT_NET_DRAFT_SURPLUS',unverifiedEligibilityDoesNotPenalize:true};
  s.weighted=weightedGrade({},s.weighted.blockers,bonus);
  s.lineupCalibration={...competitive,lineupProxy:round(lineupProxy),unknownComponents:{starterImprovement:40,positionalFit:25,depth:5},status:'EXPERIMENTAL_SENSITIVITY_NOT_LEGAL_LINEUP_GAIN'};
  s.calibration={window,differential:round(differential),surplusPerWeek:round(rate),netScore:round(netScore),rateScore:round(rateScore),productionRange,regularSensitiveGames:regular,championshipBracketSensitiveGames:bracket,illustrativeBaseScore:illustrativeBase,illustrativeScore:illustrative,illustrativeLetter:letter(illustrative),productionProxy:round(productionComplete),otherAssetScore:other,otherAssetIllustration:75,fullScoreRange:[round(Math.min(100,(60*productionKnown+30*competitive.lineupRange[0])/95+bonus)),round(Math.min(100,(60*(productionKnown+25)+30*competitive.lineupRange[1]+500)/95+bonus))],assumptions:['75 neutral net anchor; 65 zero-return rate anchor; 3 points per surplus point/week','Usage and ownership are observed starter proxies, not health or eligibility','Lineup uses starter proxies rather than legal alternatives; other assets assumed 75 only in illustration; keeper retention is optional extra credit','Three-team peer average is exploratory, not bilateral opportunity cost']};
 }
}
assert.equal(report.length,8);
assert.equal(letter(97),'A+');assert.equal(letter(59),'F');assert.equal(letter(null),null);
assert.equal(exposure([{playerId:'a',end:null}],[{week:11,id:'a'}],11).playerWeeks,4);
assert.equal(exposure([{playerId:'a',end:{date:'2025-11-12'}}],[{week:10,id:'a'}],3).playerWeeks,7);
assert.equal(report.flatMap(t=>t.sides).filter(s=>Number.isFinite(s.calibration.productionProxy)&&Number.isFinite(s.lineupCalibration.lineupProxy)).length,17);
assert.equal(report.flatMap(t=>t.sides).reduce((n,s)=>n+s.lineupCalibration.regularCount,0),17);
assert.equal(report.flatMap(t=>t.sides).reduce((n,s)=>n+s.lineupCalibration.bracketCount,0),1);
assert.equal(report.flatMap(t=>t.sides).reduce((n,s)=>n+s.lineupCalibration.excludedConsolation,0),4);
assert.equal(report.flatMap(t=>t.sides).length,17);
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.missingBaseline.length).length,0);
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.weighted.officialGrade!==null).length,0);
assert.equal(weightedGrade({production:80,lineup:90,other:100}).score,84.21);
assert.equal(weightedGrade({production:100,lineup:100,other:100}).score,100);
assert.equal(weightedGrade({production:100,lineup:100,other:100},[],5).score,100);
assert.equal(weightedGrade({production:80,lineup:90,other:100},[],2).score,86.21);
assert.equal(keeperExtra([]),0);
assert.equal(keeperExtra([{isKeeper:true},{isKeeper:true},{isKeeper:true}]),5);
assert.throws(()=>weightedGrade({},[],-1));
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.keeperCalibration.bonus>0).length,4);
assert.deepEqual(weightedGrade({production:80}).possibleRange,[50.53,87.37]);
assert.equal(weightedGrade({production:80}).score,null);
assert.equal(weightedGrade({production:80,lineup:90,other:100},['unverified']).score,null);
assert.equal(weightedGrade({production:101}).missing.length,3);
assert.equal(report.flatMap(t=>t.sides).filter(s=>Number.isFinite(s.calibration.illustrativeScore)).length,17);
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.assetCalibration.score===null).length,17);
assert.ok(report.flatMap(t=>t.sides).every(s=>s.sensitivity.assetLow<=s.sensitivity.assetNeutral&&s.sensitivity.assetNeutral<=s.sensitivity.assetHigh));
console.log(JSON.stringify({status:'RESEARCH_ONLY',weights,maxKeeperBonus,report,officialGrades:0},null,2));
