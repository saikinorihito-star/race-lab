import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {clampTokyoVisualLane} from '../race-watch-pack-map.mjs';

const html=readFileSync(new URL('../tokyo-turf-a-elevation-rebuild.html',import.meta.url),'utf8');
function fn(name){
 const i=html.indexOf('function '+name+'('),e=html.indexOf('\n}\n',i);
 assert.ok(i>=0&&e>i,name);return html.slice(i,e+2);
}
class V {
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new V(this.x,this.y,this.z)}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}
}
test('one exact course sample per runner, including interpolation, run-out and seek',()=>{
 let calls=0;
 const horses=Array.from({length:18},(_,i)=>({distance:1800-i*3,prevDistance:1799.75-i*3,
  lane:9-i*.9,prevLane:9.03-i*.9,speed:15,smoothedSideSpeed:.3,postDistance:0,prevPostDistance:0}));
 const ctx={raceHorses:horses,activePlan:{distance:2400},playing:true,RACE_TICK:1/60,
  raceAccumulator:0,isOfficialMultiTest:true,isOfficialEighteenTest:true,
  clampTokyoVisualLane,THREE:{Vector3:V,MathUtils:{lerp:(a,b,t)=>a+(b-a)*t}},
  fieldCenterAt(_plan,d){calls++;return {p:new V(d,Math.sin(d/100),d*.4),t:new V(.8,0,.6),width:28+Math.sin(d/90)}}
 };
 const pose=runInNewContext('('+fn('officialPairVisualState')+')',ctx);
 const position=runInNewContext('('+fn('raceHorsePosition')+')',ctx);
 for(const phase of ['playing','paused','runout','seek']){
  ctx.playing=phase==='playing'||phase==='runout';
  if(phase==='runout'){horses[0].distance=2400;horses[0].prevDistance=2400;horses[0].postDistance=8;horses[0].prevPostDistance=7.8}
  if(phase==='seek'){horses[0].distance=700;horses[0].prevDistance=700;horses[0].postDistance=0;horses[0].prevPostDistance=0}
  for(const alpha of [0,.2,.5,.99,1]){
   ctx.raceAccumulator=alpha/60;
   calls=0;const old=horses.map((_,i)=>position(pose(i)));assert.equal(calls,36);
   calls=0;const next=horses.map((_,i)=>{const state=pose(i,true);return position(state,state.center)});assert.equal(calls,18);
   assert.deepEqual(next,old,'must preserve exact horse world pose');
  }
 }
 assert.match(fn('updateOfficialPair'),/frameOfficialPairVisualState\(i,true\)/);
 assert.match(fn('updateOfficialPair'),/raceHorsePosition\(state,state.center\)/);
 assert.match(fn('updateTurfSpray'),/raceHorsePosition\(pose,pose.center\)/);
});
