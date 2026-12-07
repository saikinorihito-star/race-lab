import test from 'node:test';
import assert from 'node:assert/strict';
import {planRaceBroadcast} from '../race-broadcast-plan.mjs';
const plan=(distance,d,count,reverse=false)=>{
 const horses=Array.from({length:count},(_,i)=>({number:i+1,distance:Math.max(0,d-(reverse?i:count-1-i)*.7),lane:i*1.5,speed:16}));
 return planRaceBroadcast({distance,leadDistance:d,horses,lead:horses[0]});
};
test('stable mid and rear pack shots have fixed framing regardless of horse rank changes',()=>{
 for(const distance of [1200,1600,1800,2000,2400,2500,3600])for(const count of [1,8,14,16,18]){
  for(let d=230;d<distance-400;d+=3){
   const a=plan(distance,d,count),b=plan(distance,d,count,true);
   for(const k of ['shotId','fov','outside','ahead','height'])assert.equal(a[k],b[k]);
   assert.ok(['midPack','tailPack','wide','lead'].includes(a.focusType));
   if(a.groupShot){assert.equal(a.fov,47);assert.equal(a.outside,31);assert.equal(a.selected.length,b.selected.length);}
  }
  assert.equal(plan(distance,110,count).shotId,'opening-lead');
  assert.equal(plan(distance,distance-400,count).shotId,'final-lead');
 }
 assert.equal(plan(2400,396,18).selected.length,8);
 assert.equal(plan(2400,546,18).selected.length,6);
 assert.equal(plan(2400,545.99,18).shotId,plan(2400,396,18).shotId);
 assert.equal(plan(2400,696,18).focusType,'lead');
 assert.equal(plan(2400,1176,18).focusType,'midPack');
 assert.equal(plan(2400,1326,18).focusType,'tailPack');
 assert.equal(plan(2400,1476,18).focusType,'lead');
});
