// Generate a new recap from an immutable canonical ledger and reviewed editorial copy.
// Usage: node scripts/generate-tuesday-hangover.mjs <edition.json>
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readPostseasonEdition} from './read-postseason-editorial.mjs';
import {postseasonSections} from './render-postseason-editorial.mjs';
const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const {year,week,sourceCommit,title,subtitle,lead,roasts,awards,records,commissioner,standingsNote,teaser}=input;
assert.equal(year,2026);assert(Number.isInteger(week)&&week>=13&&week<=17);
assert(/^[a-f0-9]{40}$/.test(sourceCommit));
const text=(x)=>{assert(typeof x==='string'&&x.trim());return x.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
for(const x of [title,subtitle,lead,standingsNote,teaser])text(x);
const paragraphs=a=>{assert(Array.isArray(a)&&a.length);return a.map(x=>'<p>'+text(x)+'</p>').join('')};
const ledger=JSON.parse(execFileSync('git',['show',sourceCommit+':data/unified_record_book_2016_2026.json'],{encoding:'utf8',maxBuffer:20*1024*1024}));
const post=week>14?readPostseasonEdition(input,'hangover'):null;
const rendered=post?postseasonSections(post.evidence,'hangover'):null;
const regularWeek=Math.min(week,14);
const games=ledger.games.filter(g=>g.year===year&&g.stage==='regular'&&g.week<=regularWeek);
assert.equal(games.length,5*regularWeek);const weekly=games.filter(g=>g.week===week);assert.equal(weekly.length,post?0:5);
const names=[...new Set(games.flatMap(g=>[g.home,g.away]))];assert.equal(names.length,10);
const cents=n=>{assert(Number.isFinite(n));return Math.round(n*100)};
const fmt=n=>(n/100).toFixed(2);
const rows=names.map(name=>{
 const m=games.filter(g=>g.home===name||g.away===name).sort((a,b)=>a.week-b.week);
 assert.deepEqual(m.map(g=>g.week),Array.from({length:regularWeek},(_,i)=>i+1));
 const wins=m.map(g=>{assert(['HOME','AWAY'].includes(g.winner));return g.home===name?g.winner==='HOME':g.winner==='AWAY'});
 let streak=0;for(let i=regularWeek-1;i>=0&&wins[i]===wins.at(-1);i--)streak++;
 return {name,w:wins.filter(Boolean).length,pf:m.reduce((s,g)=>s+cents(g.home===name?g.homeScore:g.awayScore),0),streak:(wins.at(-1)?'W':'L')+streak};
}).sort((a,b)=>b.w-a.w||b.pf-a.pf);
assert(Array.isArray(roasts)&&roasts.length===(post?post.evidence.titleGames.length:5));
const cards=post?rendered.championshipHtml+post.evidence.titleGames.map(g=>{const loser=g.winner===g.home?g.away:g.home;const matching=roasts.filter(r=>r.winner===g.winner&&r.loser===loser);assert.equal(matching.length,1);return '<div class="game"><h3>'+text(matching[0].headline)+'</h3><p class="roast"><span class="roast-label">THE ROAST</span>'+text(matching[0].copy)+'</p></div>'}).join(''):weekly.map(g=>{
 assert(['HOME','AWAY'].includes(g.winner));
 const winner=g.winner==='HOME'?g.home:g.away,loser=g.winner==='HOME'?g.away:g.home;
 const w=cents(g.winner==='HOME'?g.homeScore:g.awayScore),l=cents(g.winner==='HOME'?g.awayScore:g.homeScore);assert(w>l);
 const matching=roasts.filter(r=>r.winner===winner&&r.loser===loser);assert.equal(matching.length,1);const r=matching[0];
 return '<section class="game" data-winner="'+text(winner)+'" data-loser="'+text(loser)+'"><div class="game-top"><span class="kicker">FINAL</span><span class="margin" data-margin>+'+fmt(w-l)+' WIN</span></div><div class="score"><span>'+text(winner)+'</span><b data-win>'+fmt(w)+'</b></div><div class="score"><span>'+text(loser)+'</span><b data-loss>'+fmt(l)+'</b></div><h3>'+text(r.headline)+'</h3><p class="roast"><span class="roast-label">THE ROAST</span>'+text(r.copy)+'</p></section>';
}).join('');
const archive='tuesday-hangover/index.html',slug=year+'-week-'+week,route='tuesday-hangover/'+slug+'.html',root='https://darstill7.github.io/fellas-hall-of-fame/';
assert(!fs.existsSync(route),'Refuse to overwrite an archived edition');
const template=fs.readFileSync('tuesday-hangover/2026-week-12.html','utf8');
const css=template.match(/<style>[\s\S]*?<\/style>/)?.[0];assert(css);
const image=root+'tuesday-hangover/assets/'+slug+'-social.jpg';
const day=new Date(Date.UTC(2026,11,1+(week-12)*7)).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const table=rows.map(r=>'<tr><td>'+text(r.name)+'</td><td>'+r.w+'–'+(regularWeek-r.w)+'</td><td>'+r.streak+'</td><td>'+(r.pf/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'</td></tr>').join('');
const section=(label,id,heading,body)=>'<div class="section-label">'+label+'</div><h2 id="'+id+'">'+heading+'</h2>'+body;
const head='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+text(title)+' | The Tuesday Hangover</title><meta name="description" content="'+text(lead)+'"><link rel="canonical" href="'+root+route+'"><meta property="og:type" content="article"><meta property="og:title" content="'+text(title)+'"><meta property="og:description" content="'+text(teaser)+'"><meta property="og:url" content="'+root+route+'"><meta property="og:image" content="'+image+'"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+image+'">'+css+'<link rel="stylesheet" href="../assets/editorial-reading-v60.css"></head>';
const nav='<details class="edition-contents"><summary>In this edition</summary><nav class="nav" aria-label="Recap sections"><a href="#matchups">The roast</a><a href="#awards">Awards</a><a href="#records">Broken records</a><a href="#editor">Roast the Commissioner</a><a href="#standings">Standings</a></nav></details>';
const body='<body class="editorial-v60 hangover-v60"><header><div class="kicker"><a href="../index.html">THE FELLAS NETWORK</a> / WEEKLY RECAP &amp; ROAST</div><div class="brand"><span>THE TUESDAY</span><strong>HANGOVER</strong></div><small>Sunday’s decisions. Tuesday’s consequences.</small></header><main><article id="edition"><section class="hero"><div class="kicker">Week '+week+' · '+day+'</div><h1>'+text(title)+'<br><em>'+text(subtitle)+'</em></h1><p class="lead">'+text(lead)+'</p></section>'+nav+section('01 / THE DAMAGE REPORT','matchups',post?rendered.roundLabel:'Five games. Ten suspects.',cards)+section('02 / THE HARDWARE','awards','Hangover awards','<div class="game">'+paragraphs(awards)+'</div>')+section('03 / BROKEN RECORDS','records','Broken records','<div class="game">'+paragraphs(records)+'</div>')+section('04 / FFIA','editor','Roast the Commissioner',paragraphs(commissioner))+section('05 / THE TABLE','standings',post?'Final regular-season standings':'Where we stand','<table class="standings"><thead><tr><th>Manager</th><th>W–L</th><th>Streak</th><th>PF</th></tr></thead><tbody id="table">'+table+'</tbody></table><p>'+text(standingsNote)+'</p>'+(post?'<h3>Shitter Bowl</h3>'+rendered.consolationHtml:''))+'<div class="nav"><button id="share">Share recap</button><button id="copy">Copy link</button></div></article></main><footer>Sources: '+(post?'<a href="https://github.com/Darstill7/fellas-hall-of-fame/blob/'+input.evidenceCommit+'/'+post.path+'">reviewed postseason evidence</a> · ':'')+'<a href="https://github.com/Darstill7/fellas-hall-of-fame/blob/'+sourceCommit+'/data/unified_record_book_2016_2026.json">independently verified editorial ledger (edition snapshot; separate from live website cutoff)</a>. <a href="index.html">Hangover archive</a></footer><script type="module" src="share-edition.mjs"></script></body></html>';
const old=fs.readFileSync(archive,'utf8'),anchor='<h1>Recap archive</h1>';assert(old.includes(anchor)&&!old.includes(slug+'.html'));
const updated=old.replace('Read the latest recap →','Read the recap →').replace(anchor,anchor+'<section class="game"><div class="kicker">'+year+' · Week '+week+' · '+day+'</div><h2>'+text(title)+'</h2><p>'+text(teaser)+'</p><a href="'+slug+'.html">Read the latest recap →</a></section>');
// Require the committed social image before making the edition discoverable.
assert(fs.statSync('tuesday-hangover/assets/'+slug+'-social.jpg').size<500000);
fs.writeFileSync(route,head+body,{flag:'wx'});
try{fs.writeFileSync(archive+'.tmp',updated,{flag:'wx'});fs.renameSync(archive+'.tmp',archive)}catch(e){fs.rmSync(route,{force:true});throw e}
console.log('Generated '+route+' from '+sourceCommit);
