const key=(name,pos)=>pos+name.toLowerCase().replace(/[^a-z]/g,'').replace(/(jr|sr|iii|ii|iv)$/,'');
export function match(board,draft,career,adds){
 const names=new Map(), ids=new Map();
 function add(name,pos,id){
  if(!name||!id)return;
  const k=key(name,pos);
  if(!ids.has(k))ids.set(k,new Set());
  ids.get(k).add(String(id));
  names.set(String(id),name);
 }
 for(const p of career.players)add(p.name,p.position,p.playerId);
 for(const a of adds.rows)for(const p of a.receipt.players||[])add(p.name,p.position,p.id);
 const receipts=new Map(draft.rows.map(r=>[r.year+'-'+r.overall,r.playerId]));
 const picks=board.map(p=>{
  const alias={'Will Fuller V':'William Fuller','Will Fuller':'William Fuller','Kenneth Gainwell':'Kenny Gainwell','Robby Anderson':'Robbie Chosen','Washington Football Team':'Washington Commanders','Hollywood Brown':'Marquise Brown'};
  const options=ids.get(key(alias[p.player]||p.player,p.position));
  const id=receipts.get(p.year+'-'+p.overall)??(options?.size===1?[...options][0]:null);
  if(id)names.set(String(id),p.player);
  const {year,overall,round,player,position,keeper,manager,traded_same_season}=p;
  return {year,overall,round,player,position,keeper,manager,traded_same_season,id:id?String(id):null};
 });
 return {names,picks};
}
export const positions=['QB','RB','WR','TE','DEF'];
export const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
export const roundOf=i=>Math.ceil(i/10);
export const grade=v=>v==null?'—':v>=50?'A':v>=20?'B':v>=-20?'C':v>=-50?'D':'F';
const cents=v=>Math.round(v*100)/100;
// Pool adjacent rounds when a later round outperforms an earlier one.
function costs(rows){
 const blocks=[];
 for(let r=1;r<=15;r++){
  const values=rows.filter(p=>p.round===r).map(p=>p.value);
  if(!values.length)throw Error('Empty draft round');
  let b={values,count:1};
  while(blocks.length&&mean(blocks.at(-1).values)<mean(b.values)){
   const a=blocks.pop();
   b={values:a.values.concat(b.values),count:a.count+b.count};
  }
  blocks.push(b);
 }
 return blocks.flatMap(b=>Array(b.count).fill(cents(mean(b.values))));
}
const display=m=>({Tom:'Thommy',EvansBrandon:'Evans'})[m]||m;
export function select2026(base,extension){
 const n=extension.throughWeek>base.throughWeek?extension:base;
 if(n.year!==2026||n.population!=='all-eligible-nfl-players'||n.scoring!=='half-ppr'||
    !Number.isInteger(n.throughWeek)||n.throughWeek<14||n.throughWeek>18||
    n.sources?.length!==n.throughWeek||!n.sources.every((r,i)=>r.week===i+1&&r.eligible>=200&&(i<14||r.defenses===32))||
    n.complete!==(n.throughWeek===18))throw Error('Invalid 2026 coverage');
 return n;
}
export function evaluate(nfl,board,draft,career,adds){
 const {names,picks}=match(board,draft,career,adds);
 const seasons=nfl.filter(n=>n.scoring==='half-ppr'&&(
  (n.complete===true&&n.throughWeek===(n.year===2020?17:18))||
  (n.year===2026&&n.complete===false&&Number.isInteger(n.throughWeek)&&n.throughWeek>=14&&n.throughWeek<18))).map(({year,throughWeek,players,complete})=>{
  const paid=picks.filter(p=>p.year===year);
  if(paid.length!==150||!throughWeek||new Set(players.map(p=>p.playerId)).size!==players.length)throw Error('Incomplete or duplicate data '+year);
  const pool=players.filter(p=>positions.includes(p.position)&&Number.isFinite(p.points)).map(p=>({...p,scaled:cents(year===2020?p.points*17/16:p.points),player:names.get(p.playerId)||'Sleeper #'+p.playerId}));
  const lines=positions.map(position=>{
   const depth=paid.filter(p=>p.position===position).length;
   const group=pool.filter(p=>p.position===position).sort((a,b)=>b.scaled-a.scaled);
   if(!depth||group.length<depth+3)throw Error('Missing depth '+position);
   const replacement=cents(mean(group.slice(depth,depth+3).map(p=>p.scaled)));
   group.forEach((p,i)=>{
    p.posRank=group.findIndex(x=>x.scaled===p.scaled)+1;
    p.value=cents(p.scaled-replacement);
    p.replacement=replacement;
   });
   return {position,depth,replacement};
  });
  pool.sort((a,b)=>b.value-a.value);
  pool.forEach((p,i)=>p.rank=i&&p.value===pool[i-1].value?pool[i-1].rank:i+1);
  const used=new Set();
  const rows=paid.map(p=>{
   const match=pool.find(x=>x.playerId===p.id&&x.position===p.position);
   if(match&&used.has(p.id))throw Error('Duplicate pick '+year);
   if(match)used.add(p.id);
   return {...match,...p,manager:display(p.manager)};
  });
  return {year,throughWeek,complete,lines,rows,pool};
 });
 for(const year of new Set(picks.map(p=>p.year))){
  if(!seasons.some(s=>s.year===year))seasons.push({year,complete:false,lines:[],pool:[],rows:picks.filter(p=>p.year===year).map(p=>({...p,manager:display(p.manager)}))});
 }
 for(const s of seasons){
  const sample=seasons.filter(o=>o!==s&&o.complete).flatMap(o=>o.rows.filter(p=>p.rank&&!p.keeper));
  s.fraction=s.throughWeek&&!s.complete?s.throughWeek/18:1;
  s.cost=costs(sample).map(v=>Math.max(0,cents(v*s.fraction)));
  s.history=s.cost.map((cost,i)=>({cost,rows:sample.filter(p=>p.round===i+1)}));
  for(const p of s.rows){
   p.cost=s.cost[p.round-1];
   p.delta=p.rank?cents(Math.max(0,p.value)-p.cost):null;
   p.rating=p.delta===null?grade(null):grade(p.delta/s.fraction);
  }
 }
 return seasons;
}
