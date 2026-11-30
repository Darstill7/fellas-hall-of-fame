// Statistical honors only; preserve subjective and archived awards separately.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
export const build=function build(games,guide){
 const cents=x=>Math.round(x*100);
 const awards=[];
 const winners=(rows,metric,reverse=false)=>{if(!rows.length)throw Error('Empty awards pool');const value=(reverse?Math.min:Math.max)(...rows.map(metric));return {value,holders:rows.filter(r=>metric(r)===value)}};
 for(const year of Object.keys(guide).map(Number).sort((a,b)=>a-b)){
  const season=guide[year],rows=games.filter(g=>g.year===year&&g.stage==='regular').sort((a,b)=>a.week-b.week||a.id.localeCompare(b.id));
  if(!rows.length||rows.length!==season.games)throw Error('Incomplete award coverage '+year);
  const scores=rows.flatMap(g=>[[g.home,g.away,g.homeScore],[g.away,g.home,g.awayScore]].map(([manager,opponent,points])=>({manager,opponent,week:g.week,points,matchupId:g.id})));
  const standings=season.standings.map(s=>({manager:s.name,w:s.w,l:s.l,t:s.t,games:s.games,pf:s.pf,pa:s.pa}));
  const margins=rows.map(g=>({matchupId:g.id,week:g.week,home:g.home,away:g.away,homeScore:g.homeScore,awayScore:g.awayScore,winner:g.homeScore===g.awayScore?null:g.homeScore>g.awayScore?g.home:g.away,margin:Math.abs(cents(g.homeScore)-cents(g.awayScore))/100}));
  const throughWeek=Math.max(...rows.map(g=>g.week));
  const record=winners(standings,s=>(s.w+s.t/2)/s.games);
  // Record co-leaders are distinct from the points-based reconstructed standings ordering.
  awards.push({year,status:season.champion===null?'provisional':'complete',throughWeek,regularGames:rows.length,champion:season.champion,awards:{bestRecord:record,pointsKing:winners(standings,s=>cents(s.pf)),pointsAgainstLeader:winners(standings,s=>cents(s.pa)),highestWeek:winners(scores,s=>cents(s.points)),lowestWeek:winners(scores,s=>cents(s.points),true),biggestBlowout:winners(margins,m=>cents(m.margin)),closestFinish:winners(margins,m=>cents(m.margin),true),closestVictory:winners(margins.filter(m=>m.margin>0),m=>cents(m.margin),true)}});
 }
 return {schema:'fellas-central-statistical-awards-v1',scope:'Regular-season statistical honors; exact co-holders retained; scoring eras not normalized; ongoing season provisional; subjective awards excluded. Points and margins comparison values are integer hundredths.',seasons:awards};
};
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const games=db.prepare("SELECT payload FROM regular_matchup").all().map(r=>JSON.parse(r.payload));
db.close();
const guide=JSON.parse(fs.readFileSync('data/fellas-central-season-guide-v1.json','utf8'));
const doc=build(games,guide);
for(const season of doc.seasons){
 assert.equal(season.champion,guide[season.year].champion);
 assert.equal(season.regularGames,guide[season.year].games);
 assert.equal(season.awards.highestWeek.value,Math.round(guide[season.year].seasonHigh.points*100));
 assert.equal(season.awards.biggestBlowout.value,Math.round(guide[season.year].biggestWin.margin*100));
 assert.equal(season.awards.closestVictory.value,Math.round(guide[season.year].closestWin.margin*100));
}
const target='data/fellas-central-statistical-awards-v1.json',out=JSON.stringify(doc)+'\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),out,'Statistical award projection drift');else fs.writeFileSync(target,out);
console.log('PASS: central statistical awards across '+doc.seasons.length+' seasons');
