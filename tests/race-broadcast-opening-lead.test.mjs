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
  assert.equal(plan(distance,230,count).shotId,'opening-lead');
  const p=plan(distance,distance-400,count);assert.equal(p.shotId,'final-lead');assert.equal(p.selected.length,1);
 }
});

test('leader then midfield then rear then leader; final 400m exclusively leader',()=>{
 for(const distance of [1100,1200,1400,1600,1800,2000,2200,2400,2500,2600,3000,3200,3400,3600,4000])for(const count of [1,8,14,16,18]){
  let leadMeters=0,previous='opening',run=0,mid=0,tail=0;
  for(let d=36;d<distance;d++){
   const p=plan(distance,d,count),type=p.focusType;
   if(type==='lead'){leadMeters++;assert.equal(p.selected[0].number,count);if(distance-d<=400)assert.equal(p.selected.length,1);}
   if(type!==previous){if(previous==='midPack'||previous==='tailPack')assert.equal(run,150);if(type==='midPack'){assert.equal(previous,'lead');mid++;}if(type==='tailPack'){assert.equal(previous,'midPack');tail++;}run=0;}
   if(distance-d<=400)assert.equal(type,'lead');run++;previous=type;
  }
  assert.equal(mid,tail);if(count>1)assert.ok(mid>=1);else assert.equal(mid,0);
  assert.ok(leadMeters/(distance-36)>.58);
 }
});
