// Render reviewed preview copy, without manufacturing transactions or projections.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const {year,week,issue,sourceCommit,title,subtitle,lead,teaser,sections,matchups,managers,shitter}=d;
const esc=x=>{assert(typeof x==='string'&&x.trim());return x.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
assert.equal(year,2026);assert.equal(week,14);assert.equal(issue,5);assert(/^[a-f0-9]{40}$/.test(sourceCommit));
const slug='issue-'+String(issue).padStart(2,'0'),dir='weekly-shitter/',route=dir+slug+'.html',root='https://darstill7.github.io/fellas-hall-of-fame/';
assert(!fs.existsSync(route),'Archived issue cannot be overwritten');
const ledger=JSON.parse(execFileSync('git',['show',sourceCommit+':data/unified_record_book_2016_2026.json'],{encoding:'utf8',maxBuffer:20*1024*1024}));
const games=ledger.games.filter(g=>g.year===year&&g.stage==='regular'&&g.week<week);
assert.equal(games.length,5*(week-1),'Previous week must be complete');
for(let w=1;w<week;w++){const g=games.filter(x=>x.week===w);assert.equal(g.length,5);assert.equal(new Set(g.flatMap(x=>[x.home,x.away])).size,10);assert(g.every(x=>['HOME','AWAY'].includes(x.winner)&&Number.isFinite(x.homeScore)&&Number.isFinite(x.awayScore)))}
const names=[...new Set(games.flatMap(g=>[g.home,g.away]))].sort();assert.equal(names.length,10);
assert(Array.isArray(matchups)&&matchups.length===5);assert.deepEqual(matchups.flatMap(x=>[x.home,x.away]).sort(),names);
assert(Array.isArray(managers)&&managers.length===10);assert.deepEqual(managers.map(x=>x.name).sort(),names);
assert(names.includes(shitter.name));
assert(['Sleeper','Flaim normalized Sleeper'].includes(d.scheduleSource)&&['Sleeper','Flaim normalized Sleeper'].includes(d.transactionSource),'Reviewed schedule and transaction evidence required');
assert(/^\d{4}-\d{2}-\d{2}T/.test(d.snapshotAt)&&Number.isFinite(Date.parse(d.snapshotAt)));
assert(Array.isArray(d.evidence)&&d.evidence.length>=2);
for(const x of d.evidence){assert(typeof x.label==='string'&&/^https:\/\//.test(x.url));assert(['api.sleeper.app','github.com'].includes(new URL(x.url).hostname))}
const ids=['games','deadline','roast','records','playoffs','seating','lines','closing'];
assert.deepEqual(Object.keys(sections).sort(),ids.sort());
const labels={games:'Power shift',deadline:'Trade Desk',roast:'Writer receipts',records:'History is watching',playoffs:'Playoff race',seating:'Report cards',lines:'Sportsbook',closing:'Final Flush'};
const order=['games','deadline','roast','records','playoffs','seating','lines','closing'];
const paragraphs=a=>{assert(Array.isArray(a)&&a.length);return a.map(x=>'<p>'+esc(x)+'</p>').join('')};
const managerCards=managers.map(m=>'<div class="callout"><h3>'+esc(m.name)+'</h3><p>'+esc(m.copy)+'</p></div>').join('');
const matchupCards=matchups.map(m=>{assert([m.home,m.away].includes(m.pick));return '<section class="match-card"><h3>'+esc(m.home)+' vs. '+esc(m.away)+'</h3><div class="match-analysis"><strong>Matchup analysis</strong><p>'+esc(m.copy)+'</p></div><div class="pick"><strong>Editorial pick: '+esc(m.pick)+'</strong><p>'+esc(m.line)+'</p></div></section>'}).join('');
const article=order.map(id=>'<h2 id="'+id+'" class="feature-heading">'+esc(sections[id].heading)+'</h2>'+paragraphs(sections[id].paragraphs)+(id==='seating'?managerCards:id==='lines'?matchupCards:id==='closing'?'<h3>Shitter of the Week: '+esc(shitter.name)+'</h3><p>'+esc(shitter.copy)+'</p>':'')).join('');
const template=fs.readFileSync(dir+'issue-04.html','utf8'),css=template.match(/<style>[\s\S]*?<\/style>/)?.[0];assert(css);
const image=root+dir+'assets/'+slug+'-social.jpg',url=root+route;
const date=new Date(Date.UTC(2026,11,10)).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const head='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | The Weekly Shitter</title><meta name="description" content="'+esc(teaser)+'"><link rel="canonical" href="'+url+'"><meta property="og:type" content="article"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(teaser)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+image+'"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+image+'">'+css+'<link rel="stylesheet" href="../assets/editorial-reading-v60.css"></head>';
const nav='<details class="edition-contents"><summary>In this edition</summary><nav class="story-nav" aria-label="Article sections">'+order.map(id=>'<a href="#'+id+'">'+labels[id]+'</a>').join('')+'</nav></details>';
const evidence=d.evidence.map(x=>'<a href="'+esc(x.url)+'">'+esc(x.label)+'</a>').join(' · ');
const body='<body class="editorial-v60 shitter-v60"><a class="skip" href="#story">Skip to article</a><header class="mast"><div class="mast-utility"><div class="mast-utility-inner"><a href="../index.html">THE FELLAS NETWORK</a><a href="index.html">ALL ISSUES ↗</a></div></div><div class="mast-editorial"><div class="mast-name"><a class="mast-title" href="index.html"><span>THE WEEKLY</span><strong>SHITTER</strong></a><div class="mast-subline">THE FELLAS’ MOST UNRELIABLE RELIABLE NEWS SOURCE</div></div><div class="mast-edition">ISSUE <strong>'+String(issue).padStart(2,'0')+'</strong></div></div></header><main><div class="hero"><div class="lead"><div class="feature-line"><span>WEEK '+week+' EDITION</span></div><h1>'+esc(title)+' <em>'+esc(subtitle)+'</em></h1><p class="dek">'+esc(lead)+'</p><div class="byline"><span><strong>THE SHITTER</strong> / Senior Correspondent<br>'+date+'</span><div class="tools"><button id="share" type="button">Share article</button><button id="copy" type="button">Copy link</button></div></div></div><section class="editorial-cover"><img src="assets/'+slug+'-social.jpg" alt="'+esc(title)+'" style="width:100%;height:auto;display:block"></section>'+nav+'<article class="story" id="story"><div class="callout reading-note">Final statistics through Week '+(week-1)+'. Reviewed preview snapshot: '+esc(d.snapshotAt)+'. Picks and lines are editorial estimates, not provider projections. Lineups can change.</div>'+article+'<div class="foot"><p>Fictional satire. Sources: <a href="https://github.com/Darstill7/fellas-hall-of-fame/blob/'+sourceCommit+'/data/unified_record_book_2016_2026.json">independently verified editorial ledger snapshot</a> · '+evidence+'</p><a href="index.html">All issues</a></div></article></div></main><script type="module" src="../tuesday-hangover/share-edition.mjs"></script></body></html>';
const archive=dir+'index.html',old=fs.readFileSync(archive,'utf8');
const latest=old.match(/<h2>Latest edition<\/h2>(<a class="story"[\s\S]*?<\/a>)<h2>Previously, on The Weekly Shitter<\/h2>/);assert(latest);
const previous=latest[1].match(/href="([^"]+)"[\s\S]*?<div class="eyebrow">([\s\S]*?)<\/div><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p>/);assert(previous);
const card='<a class="story" href="'+slug+'.html"><div class="story-main"><div class="art"><img src="assets/'+slug+'-social.jpg" alt="'+esc(title)+'"></div><div class="story-info"><div class="eyebrow">Issue '+String(issue).padStart(2,'0')+' · '+date+' · Week '+week+'</div><h3>'+esc(title)+'</h3><p>'+esc(teaser)+'</p><span class="go">READ THE ISSUE →</span></div></div></a>';
const older='<a class="older" href="'+previous[1]+'" style="margin-bottom:18px"><div class="eyebrow">'+previous[2]+'</div><h3>'+previous[3]+'</h3><p>'+previous[4]+'</p></a>';
assert(fs.statSync(dir+'assets/'+slug+'-social.jpg').size<500000);
fs.writeFileSync(route,head+body,{flag:'wx'});
try{fs.writeFileSync(archive+'.tmp',old.replace(latest[0],'<h2>Latest edition</h2>'+card+'<h2>Previously, on The Weekly Shitter</h2>'+older),{flag:'wx'});fs.renameSync(archive+'.tmp',archive)}catch(e){fs.rmSync(route,{force:true});throw e}
console.log('Generated '+route);
