// Verify the 44-category Record Holders search remains source-backed and accessible.
// Run: node scripts/test-record-holder-search.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../analytics/record-holders.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../assets/record-holders-page.mjs',import.meta.url),'utf8');
const count=(s,re)=>(s.match(re)||[]).length;
assert.equal(count(html,/id="record-category-query"/g),1,'One search input is required');
assert.equal(count(html,/id="record-category-results-count"/g),1,'Search result count is required');
assert(html.includes('<label for="record-category-query">'),'Search needs a visible label');
assert(html.includes('type="search"'),'Search must use native search input');
assert(html.includes('aria-controls="expanded-record-categories"'),'Search target linkage missing');
assert(html.includes('role="status" aria-live="polite"'),'Announce counts without refocusing');
assert(html.includes('id="record-family-nav"'),'Existing family navigation must remain');
assert(html.includes('id="expanded-record-categories"'),'Existing 44-category results must remain');
assert(js.includes("expanded.categoryCount!==44"),'44 verified category validation removed');
assert(js.includes("category.leaders.filter(r=>r.rank===1)"),'Verified record ownership filtering removed');
assert(js.includes("const searchableCategory=c=>"),'Search index must be built from source categories');
assert(js.includes("selectedFamily==='All'||c.group===selectedFamily"),'Search must compose with group filtering');
assert(js.includes("parts.every(part=>searchableCategory(c).includes(part))"),'Keyword filtering missing');
assert(js.includes("queryInput.addEventListener('input',drawExpanded)"),'Search input not wired');
assert(js.includes("button.dataset.family=group"),'Family-state reset cannot work');
assert(js.includes("record-category-empty"),'No-results state missing');
assert(js.includes("clear.addEventListener('click'"),'Search reset action missing');
assert(js.includes("exact.href='expanded-records.html?group='"),'Full ranked evidence link missing');
assert(js.includes("const winners=category.leaders.filter(r=>r.rank===1)"),'Tied first-place holders omitted');
assert(js.includes("for(const name of new Set(winners.map(r=>displayName(r.manager))))owners.append(detail(displayName(name),displayName(name)))"),
 'All tied record-owner links must remain after shared identity normalization');
assert(js.includes("const displayName=name=>identity.label(name)??name"),
 'Record labels must use the shared identity resolver and preserve unmatched historical labels');
assert(js.includes('loadManagerIdentity()'),
 'Shared identity registry must be loaded before rendering record owners');
assert(html.includes('44 expanded regular-season'),'Archive source-scope explanation removed');
console.log('PASS: Record Holders source-backed search, family filters, ties and evidence links preserved');

 // Synthetic seasons exercise future eligibility without editing historical evidence.
 const {completedRecordSeasons,buildRecordCategories,findOwnedRecords}=await import('../assets/manager-record-ownership.mjs');
 const fixtureArchive={asOf:'2091',managers:[{manager:'Fixture A',annual:[{year:2090,w:10},{year:2091,w:14}]}]};
 const fixtureGuide={
  2090:{champion:'Fixture A',standings:[{name:'Fixture A',pf:1000}]},
  2091:{champion:null,standings:[{name:'Fixture A',pf:2000}]}
 };
 const seasonRows=(label)=>buildRecordCategories(fixtureArchive,fixtureGuide).find(c=>c.label===label).rows;
 assert.deepEqual([...completedRecordSeasons(fixtureGuide)],[2090]);
 for(const label of ['Most wins in a completed regular season','Most points in a completed regular season']){
  assert.deepEqual(seasonRows(label).map(r=>r.year),[2090],'Unfinished season must not qualify');
 }
 fixtureGuide[2091].champion='Fixture A';
 assert.deepEqual([...completedRecordSeasons(fixtureGuide)],[2090,2091]);
 for(const label of ['Most wins in a completed regular season','Most points in a completed regular season']){
  assert.deepEqual(seasonRows(label).map(r=>r.year),[2090,2091],'New completed season must qualify without a code change');
  const owned=findOwnedRecords(fixtureArchive,fixtureGuide,'Fixture A').find(r=>r.label===label);
  assert.match(owned.scope,/Completed seasons through 2091/);
 }
 fixtureGuide[2091].champion=' ';
 assert.deepEqual([...completedRecordSeasons(fixtureGuide)],[2090],'Blank champion must not certify a season');
 console.log('PASS: dynamic completed-season eligibility, unfinished-season exclusion and coverage labels');

// Use the real shared registry for alias and ownership regression tests.
const {buildManagerIdentity}=await import('../assets/manager-identity.mjs');
const registry=JSON.parse(readFileSync(new URL('../data/manager_identity_map_v1.json',import.meta.url),'utf8'));
const identity=buildManagerIdentity(registry);
const aliasArchive={asOf:'2090',managers:[{manager:'Thommy',annual:[]},{manager:'Evans',annual:[]}]};
const aliasGuide={2090:{champion:'Tom',standings:[{name:'Tom',pf:1000},{name:'Evans',pf:900}]}};
const aliasRecords=findOwnedRecords(aliasArchive,aliasGuide,'Tom',{identity});
assert.equal(aliasRecords.find(r=>r.label==='Most championships').value,1);
assert.equal(aliasRecords.find(r=>r.label==='Most points in a completed regular season').value,1000);
assert.equal(identity.sleeperOwner('JMidd',2023),'Evans');
assert.equal(identity.sleeperOwner('JMidd',2024),'JMid');
console.log('PASS: shared manager identity, historical season ownership and canonical record attribution');

// Exercise the certified bracket coverage branch, including duplicate aliases.
const bracketFixtures=Array.from({length:10},(_,i)=>({year:2016+i,participants:['Tom','Thommy','Evans'],finalists:['Tom','Evans']}));
const bracketCategories=buildRecordCategories(aliasArchive,aliasGuide,{identity,espn:{seasons:bracketFixtures.slice(0,4)},sleeper:{seasons:bracketFixtures.slice(4)}});
for(const label of ['Most championship-bracket playoff appearances','Most championship-game appearances']){
 const rows=bracketCategories.find(c=>c.label===label).rows;
 assert.equal(rows.length,2,'Aliases must not create additional playoff owners');
 assert.equal(rows.find(r=>r.manager==='Thommy').value,10,'Each season counts once per normalized manager');
 assert.equal(rows.find(r=>r.manager==='Evans').value,10);
}
assert(!buildRecordCategories(aliasArchive,aliasGuide,{identity,espn:{seasons:bracketFixtures.slice(0,3)},sleeper:{seasons:bracketFixtures.slice(4)}}).some(c=>c.label==='Most championship-bracket playoff appearances'),'Incomplete bracket coverage must remain unpublished');
console.log('PASS: complete bracket identity normalization and incomplete coverage gate');
