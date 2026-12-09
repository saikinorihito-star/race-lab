import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRoute,routeAt,DISTANCES} from '../nakayama-course.mjs';
import {createNakayamaRace,startCapacity,trialFieldCounts,officialFieldCapacity,racePosition} from '../nakayama-race-engine.mjs';
import {extensionSlabs,stallCenter,stallNumber,APPROVED_PITCH} from '../jss50-race-gate.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
test('right-handed lane coordinates and conservative gate capacities',()=>{
 for(const rail of ['A','B','C'])for(const d of DISTANCES){
  const route=makeRoute(d,rail),p=routeAt(route,0),inner=racePosition(route,0,p.width/2-1),outer=racePosition(route,0,p.width/2-3);
  assert.ok(Math.hypot(inner.x-p.x,inner.z-p.z)<1e-8);
  assert.ok(Math.abs((outer.x-inner.x)*p.tz-(outer.z-inner.z)*p.tx-2)<1e-8);
  const expected=rail==='A'||(rail==='B'&&[1200,1600,1800,2000,2200,3600].includes(d))||(rail==='C'&&[2000,2200].includes(d))?18:((rail==='B'&&[2500,2600,3200,4000].includes(d))||(rail==='C'&&[1200,1600,1800,3600,4000].includes(d)))?16:rail==='C'&&d===3200?14:12;
  assert.equal(startCapacity(route),expected);
  const officialTable={A:[16,16,16,18,18,16,16,16,16,16],B:[16,16,15,18,18,14,13,15,16,16],C:[16,16,14,18,18,12,10,14,16,16]};
  const official=officialTable[rail][DISTANCES.indexOf(d)];
  assert.equal(officialFieldCapacity(route),official);
  assert.ok(trialFieldCounts(route).includes(official));
  assert.ok(trialFieldCounts(route).every(n=>n<=expected));
  assert.ok(route.legs.every(l=>l.length>0));
  assert.ok(Math.abs(route.legs.reduce((sum,l)=>sum+l.length,0)-d)<1e-6);
 }
 assert.throws(()=>createNakayamaRace({distance:2500,rail:'B',count:18}));
 assert.throws(()=>createNakayamaRace({distance:2500,rail:'C',count:18}));
});
for(const rail of ['A','B','C'])test('all ten '+rail+' routes pass the mixed-ratings numerical audit',()=>{
 for(const distance of DISTANCES){
  const x=auditNakayamaRace(auditOptions(rail,distance,47));
  assert.ok(x.finished&&x.done===x.count,JSON.stringify(x));
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+k);
 }
});
test('Nakayama B3600 outside pass leaves room for a merging third runner',()=>{
 const x=auditNakayamaRace({...auditOptions('B',3600,47),count:18});
 assert.equal(x.done,18);
 assert.equal(x.body,0,'route-coordinate body envelope');
 assert.equal(x.worldBody,0,'sampled world-coordinate body envelope');
 assert.equal(x.low,0,'avoid the abrupt drop below 8 m/s beyond the opening stalls');
 assert.equal(x.stop,0);
 assert.equal(x.sideBad,0,'stay within the existing steering budget');
});
test('fixed seed reproduces the same 60Hz state and the preview retains the original model',()=>{
 const a=createNakayamaRace(auditOptions('A',2500,47)),b=createNakayamaRace(auditOptions('A',2500,47));
 for(let i=0;i<1200;i++){a.step();b.step()}assert.deepEqual(a.horses,b.horses);
 const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
 assert.match(html,/SkeletonUtils\.js/);assert.match(html,/createNakayamaRace/);assert.match(html,/id="fieldCount"/);
 assert.match(html,/484459/);assert.match(html,/2733876/);
});

for(const [rail,distance] of [['A',3200],['B',1200],['B',1600],['B',1800],['B',3600]])test('expanded full field '+rail+' '+distance,()=>{
 for(const seed of [1,83,731]){
  const opt=auditOptions(rail,distance,seed);
  if(seed===731)Object.assign(opt,{pace:'high',going:'heavy',ratings:Array.from({length:18},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});
  const x=auditNakayamaRace(opt);assert.equal(x.count,18);assert.equal(x.done,18);
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+seed+' '+k);
 }
});

for(const [rail,distance,count] of [['B',2500,12],['C',1200,12],['C',1200,16],['B',2000,16],['B',2200,16],['B',4000,16],['C',1800,16],['C',3600,16],['C',1600,12],['C',1800,12],...([2000,2200,2600,3200,4000].map(d=>['B',d,12])),...([2000,2200,2500,2600,3200,3600,4000].map(d=>['C',d,12]))])test('intermediate field '+rail+' '+distance+' '+count,()=>{
 for(const seed of [47,1,83,731]){
  const opt={...auditOptions(rail,distance,seed),count};
  if(seed===731)Object.assign(opt,{pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});
  const x=auditNakayamaRace(opt);assert.equal(x.count,count);assert.equal(x.done,count);assert.ok(x.finished);
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+count+' '+seed+' '+k);
 }
});
test('unsupported intermediate field sizes remain rejected',()=>{
 assert.throws(()=>createNakayamaRace({rail:'C',distance:1200,count:14}),/not yet audited/);
 assert.throws(()=>createNakayamaRace({rail:'C',distance:2500,count:16}));
 assert.throws(()=>createNakayamaRace({rail:'C',distance:1600,count:18}));
});

test('intermediate gate repeats only internal cells and preserves stall symmetry',()=>{
 for(const count of [8,10,12,13,14,15,16,18]){
  const slabs=extensionSlabs(count);assert.equal(slabs.length,count===8?1:count-6);
  assert.ok(Math.abs(slabs[0].shift+(count-8)*APPROVED_PITCH/2)<1e-9);
  assert.ok(Math.abs(slabs.at(-1).shift-(count-8)*APPROVED_PITCH/2)<1e-9);
  for(let i=0;i<count;i++){
   assert.ok(Math.abs(stallCenter(count,i)+stallCenter(count,count-1-i))<1e-9);
   assert.equal(stallNumber(count,i,false),i+1);assert.equal(stallNumber(count,i,true),count-i);
  }
 }
});

for(const [rail,distance] of [['B',2500],['B',2600],['B',3200],['C',1600],['C',4000]])test('seeded narrow launch '+rail+' '+distance,()=>{
 for(const seed of [47,1,83,731,2,48,84,732]){
  const opt={...auditOptions(rail,distance,seed),count:16};
  if(seed===731||seed===732)Object.assign(opt,{pace:'high',going:'heavy',ratings:Array.from({length:16},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});
  const x=auditNakayamaRace(opt);assert.ok(x.finished);assert.equal(x.count,16);assert.equal(x.done,16);
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+seed+' '+k);
 }
});

for(const [rail,distance,count] of [...[1200,1600,2500,2600,3200,3600,4000].map(d=>['A',d,16]),...[1200,1600,3600].map(d=>['B',d,16]),['B',1800,15],['B',2500,14],['B',3200,15],['C',1800,14],['C',2600,10]])test('official exact field '+rail+' '+distance+' '+count,()=>{
 assert.equal(officialFieldCapacity(makeRoute(distance,rail)),count);assert.ok(trialFieldCounts(makeRoute(distance,rail)).includes(count));
 for(const seed of [47,1,83,731]){
  const opt={...auditOptions(rail,distance,seed),count};
  if(seed===731)Object.assign(opt,{pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});
  const x=auditNakayamaRace(opt);assert.ok(x.finished);assert.equal(x.done,count);
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+seed+' '+k);
 }
});

// Equal ratings and standard mode isolate launch assistance from random reaction time.
const unbiasedOpeningCases=[['B',2500,14],['B',2500,16],['B',3200,15],['C',1600,16]];
function equalOpeningRatings(distance,count){return Array.from({length:count},()=>({speed:5,stamina:5,acceleration:5,course:5,distance:5,composure:5,traffic:5,going:5,hill:5,start:5,startRisk:1,role:'先行',preferredDistance:distance}));}
for(const [rail,distance,count] of unbiasedOpeningCases)test('no artificial parity acceleration '+rail+' '+distance+' '+count,()=>{
 for(const seed of [1,2]){
  const race=createNakayamaRace({rail,distance,count,seed,mode:'standard',ratings:equalOpeningRatings(distance,count)});
  race.step();const v=race.horses[0].speed;assert.ok(v>0);
  for(const h of race.horses)assert.ok(Math.abs(h.speed-v)<1e-9,'equal launch acceleration');
 }
 for(const seed of (rail==='B'&&distance===2500&&count===16?[1,2,3,4,5,6,7,8]:[1,2,47,48])){
  const x=auditNakayamaRace({rail,distance,count,seed,ratings:equalOpeningRatings(distance,count)});
  assert.ok(x.finished);assert.equal(x.done,count);
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+seed+' '+k);
 }
});

// All official turf full gates and the seven newly enabled configurations.
for(const rail of ['A','B','C'])test('official full gate for every '+rail+' route',()=>{
 for(const distance of DISTANCES){const count=officialFieldCapacity(makeRoute(distance,rail));const x=auditNakayamaRace({...auditOptions(rail,distance,47),count});assert.ok(x.finished);assert.equal(x.done,count);for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+k);}
});
for(const [rail,distance,count] of [['A',1800,16],['B',2000,18],['B',2200,18],['B',2600,13],['C',2000,18],['C',2200,18],['C',3200,14]])test('full gate stress '+rail+' '+distance,()=>{
 for(const seed of [47,1,83,731]){const opt={...auditOptions(rail,distance,seed),count};if(seed===731)Object.assign(opt,{pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});const x=auditNakayamaRace(opt);assert.ok(x.finished);assert.equal(x.done,count);for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,rail+' '+distance+' '+seed+' '+k);}
});

test('contact reporting preserves audit totals and locates the offending pair',()=>{
 const create=()=>({
  count:2,finished:false,elapsed:0,
  horses:[{idx:0,distance:41,lane:0,speed:10,energy:1},{idx:1,distance:40,lane:0,speed:10,energy:1}],
  position(h){return {x:h.distance,y:0,z:h.lane,width:20,tx:1,tz:0};},
  step(){this.elapsed++;for(const h of this.horses)h.distance++;if(this.elapsed===7){this.finished=true;for(const h of this.horses)h.finished=true;}}
 });
 const options={rail:'B',distance:3600,seed:47};
 const events=[],traced=auditNakayamaRace(options,create,event=>events.push(event));
 assert.deepEqual(traced,auditNakayamaRace(options,create));
 assert.equal(traced.body,6);
 assert.equal(traced.worldBody,1);
 assert.deepEqual(events.find(x=>x.kind==='worldBody').horses.map(h=>h.number),[1,2]);
 assert.equal(events.find(x=>x.kind==='worldBody').tick,6);
 assert.equal(events[0].ratio,1/3.2);
});
