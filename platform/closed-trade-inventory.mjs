import assert from 'node:assert/strict';
export function verifyClosedTradeInventory(policy,transactions,receipts){
 assert.equal(policy.status,'closed');assert.equal(policy.season,2026);
 const ids=policy.ids.slice().sort();
 assert.equal(new Set(ids).size,13);
 assert.deepEqual(receipts.filter(t=>t.year===policy.season).map(t=>t.id).sort(),ids,'Closed trade receipt inventory changed: Commissioner review required');
 assert.equal(receipts.filter(t=>t.year===policy.season).flatMap(t=>t.sides).length,policy.sideCount);
 assert.deepEqual(transactions.filter(t=>t.year===policy.season&&t.type==='trade').map(t=>t.id).sort(),ids,'Unexpected completed trade during closed inventory: Commissioner review required');
}
