// Compare exactly the same calendar weeks on both sides of a schedule swap.
export function compareSchedules(data,team,schedule){
 const rows=[];
 for(const [year,season] of Object.entries(data.years)){
  const own=season.matrix.find(r=>r.team===team&&r.schedule===team);
  const swap=season.matrix.find(r=>r.team===team&&r.schedule===schedule);
  if(!own||!swap)continue;
  const actual=new Map(own.details.map(g=>[g.week,g]));
  const details=swap.details.filter(g=>actual.has(g.week));
  if(!details.length)continue;
  const record=games=>Object.fromEntries(['W','L','T'].map(k=>[k,games.filter(g=>g.result===k).length]));
  const a=record(details.map(g=>actual.get(g.week))),b=record(details);
  rows.push({year:+year,details,actualW:a.W,actualL:a.L,actualT:a.T,altW:b.W,altL:b.L,altT:b.T,change:b.W-a.W+(b.T-a.T)/2});
 }
 return rows;
}
