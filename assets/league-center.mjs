const months='January February March April May June July August September October November December'.split(' ');
export function publicationDay(meta){
 const match=meta.match(/\b([A-Za-z]+) (\d{1,2}), (\d{4})\b/);
 if(!match)return null;
 const month=months.indexOf(match[1]),day=Number(match[2]);
 const date=new Date(Date.UTC(Number(match[3]),month,day));
 return month>=0&&day>0&&date.getUTCMonth()===month?date.getTime():null;
}

export function rankStories(stories){
 return stories.filter(s=>Number.isFinite(s?.day)).sort((a,b)=>b.day-a.day)[0];
}

// The dashboard already validates one appearance per manager per completed week.
export function weekResults(history,week){
 const seen=new Set(),games=[];
 for(const [home,rows] of Object.entries(history)){
  if(seen.has(home))continue;
  const game=rows.find(r=>r.week===week);
  const away=game?.opponent;
  const mirror=history[away]?.find(r=>r.week===week);
  if(!game||home===away||seen.has(away)||mirror?.opponent!==home||
     !Number.isFinite(game.pf)||!Number.isFinite(game.pa)||mirror.pa!==game.pf||mirror.pf!==game.pa)
   throw Error('Unverified regular-season game');
  seen.add(home);
  seen.add(away);
  games.push({home,away,homeScore:game.pf,awayScore:game.pa});
 }
 return games;
}
