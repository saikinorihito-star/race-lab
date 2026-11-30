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

test('leader remains primary throughout the race, every auxiliary shot is at most 120m',()=>{
 for(const distance of [1200,1400,1600,1800,2000,2200,2400,2500,2600,3000,3200,3400,3600,4000])for(const count of [1,8,14,16,18]){
  let leadMeters=0,auxRun=0,previous='opening';
  for(let d=0;d<distance;d++){
   const p=plan(distance,d,count);
   if(p.focusType==='lead'){leadMeters++;auxRun=0;assert.equal(p.selected[0].number,count);if(distance-d<=400)assert.equal(p.selected.length,1)}
   else if(d>=36){auxRun++;assert.ok(auxRun<=120);if(previous!=='lead')assert.equal(p.focusType,previous)}
   previous=p.focusType;
  }
  assert.ok(leadMeters/distance>=.72);
 }
});
