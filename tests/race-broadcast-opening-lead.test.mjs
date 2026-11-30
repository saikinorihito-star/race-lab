import test from 'node:test';
import assert from 'node:assert/strict';
import {planRaceBroadcast} from '../race-broadcast-plan.mjs';
function plan(distance,leadDistance,count=18){
 const horses=Array.from({length:count},(_,i)=>({number:i+1,distance:Math.max(0,leadDistance-(count-1-i)*.7),lane:i*1.5,speed:16}));
 return planRaceBroadcast({distance,leadDistance,lead:horses.at(-1),horses});
}
test('opening preserves gate overview then tracks leading three despite wide field',()=>{
 for(const distance of [1200,1600,1800,2000,2400,2500,3600])for(const count of [1,8,14,16,18]){
  for(const d of [0,10,35.99])assert.equal(plan(distance,d,count).selected.length,count);
  for(const d of [36,54,100,169,229.99]){
   const p=plan(distance,d,count);assert.equal(p.shotId,'opening-lead');assert.equal(p.focusType,'lead');assert.equal(p.selected.length,Math.min(3,count));assert.equal(p.selected[0].number,count);
  }
  assert.notEqual(plan(distance,230,count).shotId,'opening-lead');
  const p=plan(distance,distance-400,count);assert.equal(p.shotId,'final-lead');assert.equal(p.selected.length,1);
 }
});
