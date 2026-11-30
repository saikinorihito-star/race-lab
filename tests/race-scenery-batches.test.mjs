import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneryBuckets,finalizeSceneryBatch} from '../race-scenery-batches.mjs';
test('spatial groups retain every original identity and appearance index',()=>{
 const items=Array.from({length:1500},(_,i)=>({x:(i%75-37)*17.2,z:(Math.floor(i/75)-10)*28.3}));
 const groups=sceneryBuckets(items),flat=groups.flatMap(g=>g.entries).sort((a,b)=>a.index-b.index);
 assert.equal(flat.length,items.length);
 assert.equal(new Set(flat.map(e=>e.index)).size,items.length);
 flat.forEach((e,i)=>{assert.equal(e.index,i);assert.equal(e.item,items[i])});
 for(const g of groups)for(const e of g.entries)assert.equal(g.key,Math.floor(e.item.x/180)+','+Math.floor(e.item.z/180));
 assert.equal(sceneryBuckets([]).length,0);
 assert.throws(()=>sceneryBuckets(items,0));
});
test('bounding volumes initialized from original matrices',()=>{
 const calls=[],mesh={instanceMatrix:{},instanceColor:{},computeBoundingBox(){calls.push('box')},computeBoundingSphere(){calls.push('sphere')}};
 finalizeSceneryBatch(mesh);
 assert.deepEqual(calls,['box','sphere']);assert.equal(mesh.frustumCulled,true);assert.equal(mesh.instanceMatrix.needsUpdate,true);assert.equal(mesh.instanceColor.needsUpdate,true);
});
