import fs from 'node:fs';import assert from 'node:assert/strict';
const js=fs.readFileSync('assets/manager-profile-tabs.mjs','utf8'),css=fs.readFileSync('assets/manager-portfolio-v54.css','utf8');
for(const slug of ['birch','jmid','kuhl','mitch','scott','stew','stilly','stover','tom','tony'])assert(fs.readFileSync('managers/'+slug+'/index.html','utf8').includes('manager-profile-tabs.mjs'),slug);
assert(js.includes("classList.add('franchise-v60')"));assert(js.includes('if(records)profileSnapshot.append(records)'));assert(js.includes("tradeAnchor.href='../../analytics/trade-museum.html?manager='"));assert(js.includes('revealProfileHash(topics)'));assert(js.includes("profile-section-switcher"));assert(css.includes('.manager-home-hub-grid{grid-template-columns:1fr!important}'));
console.log('PASS: shared franchise redesign, direct record ownership and trade grades, preserved topic controllers');
