import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRaceBroadcast} from '../race-broadcast-plan.mjs';
import {createNakayamaRace,officialFieldCapacity} from '../nakayama-race-engine.mjs';
import {makeRoute,DISTANCES} from '../nakayama-course.mjs';
import {readTokyoEntrants} from '../nakayama-tokyo-session.mjs';
import {auditNakayamaRace} from './nakayama-race-audit.mjs';
const noStorage={getItem(){return null}};
const badKeys=['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'];
test('both viewers call the same movement and broadcast modules',()=>{
 for(const path of ['../tokyo-turf-a-elevation-rebuild.html','../nakayama-course-preview.html']){
  const html=readFileSync(new URL(path,import.meta.url),'utf8');
  assert.match(html,/race-broadcast-plan\.mjs\?v=1/);
 }
 for(const path of ['../tokyo-turf-a-elevation-rebuild.html','../nakayama-race-engine.mjs']){
  const s=readFileSync(new URL(path,import.meta.url),'utf8');assert.match(s,/race-motion-core\.mjs\?v=1/);assert.match(s,/return sharedSafeStep\(/);assert.match(s,/return sharedRaceTick\(/);
 }
});
for(const [rail,distance,ticks] of [['A',1200,4802],['A',2500,10632],['B',2600,11104],['C',4000,15888],['C',3200,14007]])test('pre-extraction full-gate finish tick is unchanged '+rail+' '+distance,()=>{
 const count=officialFieldCapacity(makeRoute(distance,rail)),r=createNakayamaRace({rail,distance,count,seed:47,...readTokyoEntrants(noStorage,count)});
 let i=0;while(!r.finished&&i<32000){r.step();i++}assert.ok(r.finished);assert.equal(i,ticks);
});
for(const rail of ['A','B','C'])test('shared core official full gates '+rail,()=>{
 for(const distance of DISTANCES){const count=officialFieldCapacity(makeRoute(distance,rail)),q=auditNakayamaRace({rail,distance,count,seed:47,...readTokyoEntrants(noStorage,count),mode:'real'});assert.ok(q.finished);assert.equal(q.done,count);for(const k of badKeys)assert.equal(q[k],0,rail+' '+distance+' '+k);}
});
test('broadcast planner covers every selectable field size and final 400m leader',()=>{
 for(const count of [8,10,12,13,14,15,16,18])for(let d=0;d<=2500;d+=5){
  const horses=Array.from({length:count},(_,i)=>({number:i+1,distance:Math.max(0,d-i*1.5),speed:16,lane:10-i})),p=planRaceBroadcast({distance:2500,straight:310,leadDistance:d,lead:horses[0],horses});
  assert.ok(p.selected.length>0);assert.ok(p.selected.every(h=>h.number>=1&&h.number<=count));
  if(d===0)assert.equal(p.selected.length,count);
  if(d>=2100){assert.equal(p.shotId,'final-lead');assert.equal(p.selected.length,1);assert.equal(p.selected[0].number,1);}
 }
});
