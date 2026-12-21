import test from 'node:test';
import assert from 'node:assert/strict';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {createHanshinRace} from '../hanshin-race-engine.mjs';
import {createKyotoRace} from '../kyoto-race-engine.mjs';
import {phoneFrameSchedule,createPhoneHorseDetail} from '../race-phone-render.mjs';
import {phoneHorseIndex} from '../race-phone-index.mjs';

for(const [name,create,options] of [
 ['Nakayama',createNakayamaRace,{distance:2500}],
 ['Hanshin',createHanshinRace,{courseKey:'2400'}],
 ['Kyoto',createKyotoRace,{courseKey:'2400'}]
]){
 test(name+' phone rewind, distance seek, replay and finish match uninterrupted racing',()=>{
  const config={...options,rail:'A',mode:'real',seed:47};
  const race=create({...config,seekCache:true});
  const ref=create(config);
  const lead=r=>Math.max(...r.horses.map(h=>h.distance));
  assert.equal(ref.restoreForSeek(0),false);
  let ticks=0,expected,atDistance;
  while(!ref.finished&&ticks<24000){
   ref.step();ticks++;
   if(ticks===5417)expected=structuredClone(ref.horses);
   if(!atDistance&&lead(ref)>=1130)atDistance=structuredClone(ref.horses);
  }
  assert.ok(ref.finished);
  for(let i=0;i<6017;i++)race.step();
  const target=race.elapsed-10;
  race.restoreForSeek(target);
  let steps=0;
  while(race.elapsed+1/120<target&&steps<60){race.step();steps++}
  assert.equal(steps,17);
  assert.deepEqual(race.horses,expected);
  race.restoreForSeek(1130,true);
  while(lead(race)<1130&&!race.finished)race.step();
  assert.deepEqual(race.horses,atDistance);
  race.restoreForSeek(target);
  while(!race.finished&&race.elapsed<400)race.step();
  assert.deepEqual(race.result(),ref.result());
  race.restoreForSeek(ref.elapsed-2);
  assert.ok(!race.finished);
  while(!race.finished&&race.elapsed<400)race.step();
  assert.deepEqual(race.horses,ref.horses);
  race.restoreForSeek(0);
  assert.equal(race.elapsed,0);
  assert.deepEqual(race.horses,create(config).horses);
 });
}
test('phone idle drawing sleeps, but playback, pointer input and reentry wake immediately',()=>{
 const events={};let intersection;
 globalThis.window={addEventListener(name,fn){events[name]=fn}};
 globalThis.IntersectionObserver=class{constructor(fn){intersection=fn}observe(){}};
 try{
  const f=phoneFrameSchedule(true,{}),t=performance.now();
  assert.equal(f.due(t,false),true);assert.equal(f.due(t+16,false),false);
  events.pointerdown();assert.equal(f.due(t+17,false),true);
  assert.equal(f.due(t+2000,true),true);assert.equal(f.due(t+2001,true),true);
  intersection([{isIntersecting:false}]);assert.equal(f.visible(),false);
  intersection([{isIntersecting:true}]);assert.equal(f.visible(),true);
  const desktop=phoneFrameSchedule(false,{});
  for(let i=0;i<60;i++)assert.ok(desktop.due(i,false));
 }finally{delete globalThis.window;delete globalThis.IntersectionObserver}
});
test('compact indices refer to the existing vertex arrays and retain boundary edges',async()=>{
 const xyz=[],tris=[];
 for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
  xyz.push(i/20,j/20,.03);const k=21*i+j;
  if(i&&j)tris.push(k-22,k-21,k,k-22,k,k-1);
 }
 const index=await phoneHorseIndex(Float32Array.from(xyz),Uint32Array.from(tris));
 assert.ok(index.length<tris.length&&index.length>0&&index.length%3===0);
 const used=new Set(index);
 for(const i of index)assert.ok(i<441);
 for(let i=0;i<=20;i++)for(const k of [i,420+i,21*i,21*i+20])assert.ok(used.has(k));
});
test('unavailable worker keeps full resolution, desktop skips preparation',()=>{
 const source={attributes:{position:{count:484459,array:new Float32Array(1)}},index:{count:2733876,array:new Uint32Array(1)},boundingSphere:{clone:()=>({radius:2})}};
 const node={isSkinnedMesh:true,geometry:source},model={traverse:f=>f(node)};
 const phone=createPhoneHorseDetail({},true);
 phone.prepare(model);const runner={phoneMesh:phone.bind(model)};
 phone.apply([runner],true);assert.strictEqual(node.geometry,source);
 const desktop=createPhoneHorseDetail({},false);
 desktop.prepare(null);assert.equal(desktop.bind(null),null);
});
