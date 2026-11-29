import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRoute,routeAt,DISTANCES} from '../nakayama-course.mjs';
import {createNakayamaRace,startCapacity,racePosition} from '../nakayama-race-engine.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
test('right-handed lane coordinates and conservative gate capacities',()=>{
 for(const rail of ['A','B','C'])for(const d of DISTANCES){
  const route=makeRoute(d,rail),p=routeAt(route,0),inner=racePosition(route,0,p.width/2-1),outer=racePosition(route,0,p.width/2-3);
  assert.ok(Math.hypot(inner.x-p.x,inner.z-p.z)<1e-8);
  assert.ok(Math.abs((outer.x-inner.x)*p.tz-(outer.z-inner.z)*p.tx-2)<1e-8);
  assert.equal(startCapacity(route),rail==='A'&&d!==3200?18:8);
 }
 assert.throws(()=>createNakayamaRace({distance:3200,rail:'A',count:18}));
 assert.throws(()=>createNakayamaRace({distance:2500,rail:'C',count:18}));
});
for(const rail of ['A','B','C'])test('all ten '+rail+' routes pass the mixed-ratings numerical audit',()=>{
 for(const distance of DISTANCES){
  const x=auditNakayamaRace(auditOptions(rail,distance,47));
  assert.ok(x.finished&&x.done===x.count,JSON.stringify(x));
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+k);
 }
});
test('fixed seed reproduces the same 60Hz state and the preview retains the original model',()=>{
 const a=createNakayamaRace(auditOptions('A',2500,47)),b=createNakayamaRace(auditOptions('A',2500,47));
 for(let i=0;i<1200;i++){a.step();b.step()}assert.deepEqual(a.horses,b.horses);
 const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
 assert.match(html,/SkeletonUtils\.js/);assert.match(html,/createNakayamaRace/);assert.match(html,/id="fieldCount"/);
 assert.match(html,/484459/);assert.match(html,/2733876/);
});
