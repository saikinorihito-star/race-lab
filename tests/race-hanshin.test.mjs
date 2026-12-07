import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COURSE_KEYS,makeRoute,routeAt,laneAt,railSpec,at,altitude,courseStrips,courseRailRuns,measureRoute,stripEdge,DISPLAY_OUTER_MARGIN,displayTurfPoint} from '../hanshin-course.mjs';
import {createHanshinRace,officialFieldCapacity,startCapacity} from '../hanshin-race-engine.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
import {buildPath,buildRun,runAt} from '../nakayama-single-run.mjs';
import * as hanshinGeometry from '../hanshin-course.mjs';
import {runBatchRace} from '../race-batch-core.mjs';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const coincident=(p,q,e=1e-4)=>assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<e,JSON.stringify([p,q]));
test('official A/B lengths, 11 routes including dual 1400 and 3200 outer to inner',()=>{
 assert.deepEqual(COURSE_KEYS,['1200','1400','1400-outer','1600','1800','2000','2200','2400','2600','3000','3200']);
 for(const [rail,expected] of [['A',[1689,2089,356.5,473.6]],['B',[1713.2,2113.2,359.1,476.3]]]){
  const sp=railSpec(rail);
  assert.deepEqual([sp.innerLap,sp.outerLap,sp.innerStraight,sp.outerStraight],expected);
  for(const [i,key] of COURSE_KEYS.entries()){
   const r=makeRoute(key,rail);assert.equal(r.key,key);near(r.distance,r.legs.reduce((a,b)=>a+b.length,0));
   assert.equal(officialFieldCapacity(r),[16,18,16,18,18,16,18,18,18,18,18][i]);assert.equal(startCapacity(r),officialFieldCapacity(r));
   assert.ok(r.legs.every(l=>l.length>0));
   assert.ok(Math.abs(measureRoute(r).extra)<3.25); // model reference, not survey accuracy
   coincident(routeAt(r,r.distance),at('inner',0,rail));
   for(let j=1,s=0;j<r.legs.length;j++){s+=r.legs[j-1].length;coincident(routeAt(r,s-.001),routeAt(r,s+.001),.012);}
  }
  const start=k=>routeAt(makeRoute(k,rail),0);
  for(const [a,b] of [['1200','1600'],['1400','1800'],['2000','2400'],['2200','2600']])coincident(start(a),start(b),.02);
  assert.deepEqual(makeRoute('3200',rail).legs.map(x=>x.kind),['outer','inner']);
 }
 assert.throws(()=>makeRoute(1200,'C'));assert.throws(()=>makeRoute('bogus'));
 assert.equal(makeRoute(1400,'A','outer').key,'1400-outer');
});
test('right-hand orientation, official elevation spans and continuous shared home stretch',()=>{
 for(const k of ['inner','outer']){
  const lap=railSpec('A')[k+'Lap'],samples=Array.from({length:Math.round(lap)},(_,i)=>at(k,i));
  const area=samples.reduce((a,p,i)=>{const q=samples[(i+1)%samples.length];return a+p.x*q.z-q.x*p.z;},0);
  assert.ok(area>0,'positive world x/z area = clockwise from overhead');
  near(altitude(k,80)-altitude(k,200),1.8);
  const heights=samples.map(p=>p.y);
  near(Math.max(...heights)-Math.min(...heights),k==='inner'?1.9:2.4,.002);
 }
 for(const rail of ['A','B']){
  for(const rem of [0,80,200,300])coincident(at('inner',railSpec(rail).innerLap-rem,rail),at('outer',railSpec(rail).outerLap-rem,rail));
  const strips=courseStrips(rail,2),runs=courseRailRuns(rail);
  assert.deepEqual(strips.map(x=>x.id),['inner','outer','pocket','chute']);
  assert.ok(strips.every(x=>x.points.length>=2&&x.points.every(p=>p.width>=20&&p.width<=29)));
  assert.ok(runs.length>=6&&runs.every(x=>x.points.length>=2&&x.points.every(p=>Number.isFinite(p.x+p.y+p.z))));
 }
});
test('display turf adds outer space without moving the start, horses, or inner edge',()=>{
 assert.equal(DISPLAY_OUTER_MARGIN,1.25);
 for(const rail of ['A','B']){
  const base=courseStrips(rail,2),turf=courseStrips(rail,2,{display:true});
  for(const [i,strip] of base.entries())for(const [j,p] of strip.points.entries()){
   const view=turf[i].points[j],oldEdge=stripEdge(p,'outer'),newEdge=stripEdge(view,'outer');
   coincident(stripEdge(p,'inner'),stripEdge(view,'inner'));
   near(newEdge.x-oldEdge.x,p.tz*DISPLAY_OUTER_MARGIN);
   near(newEdge.z-oldEdge.z,-p.tx*DISPLAY_OUTER_MARGIN);
  }
  for(const courseKey of COURSE_KEYS){
   const route=makeRoute(courseKey,rail),p=routeAt(route,0),view=displayTurfPoint(p);
   const race=createHanshinRace({distance:route.distance,courseKey,rail,count:officialFieldCapacity(route),seed:47});
   const outermost=Math.max(...race.horses.map(h=>race.position(h).outward));
   assert.ok(p.width-1-outermost>0);
   near((view.width-1-outermost)-(p.width-1-outermost),DISPLAY_OUTER_MARGIN);
  }
 }
});
const permanent=Object.fromEntries(['A','B'].map(rail=>[rail,courseRailRuns(rail,{display:true})]));
test('no model fence lies across sampled race midlines',()=>{
 const gap=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/Math.max(1e-9,dx*dx+dz*dz)));return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);};
 for(const rail of ['A','B'])for(const key of COURSE_KEYS){const r=makeRoute(key,rail);
  for(let d=0;d<=r.distance;d+=19){
   const p=laneAt(r,d,'center');
   for(const {points} of permanent[rail])for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(Math.abs(p.x-a.x)>5||Math.abs(p.z-a.z)>5)continue;assert.ok(gap(p,a,b)>1.2,rail+' '+key+' '+d);}
  }
 }
});
for(const rail of ['A','B'])test('every '+rail+' Hanshin full gate finishes under the same numerical safety audit',()=>{
 for(const courseKey of COURSE_KEYS){
  const distance=Number.parseInt(courseKey,10),x=auditNakayamaRace({...auditOptions(rail,distance,47),courseKey},createHanshinRace);
  assert.equal(x.done,officialFieldCapacity(makeRoute(courseKey,rail)),JSON.stringify(x));
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,JSON.stringify({courseKey,k,...x}));
 }
});
test('single-run, same-seed replay and outer 1400 retained in separate batch',()=>{
 const r=makeRoute('1400-outer','B'),run=buildRun(buildPath(r,2,hanshinGeometry));
 assert.equal(runAt(run,run.duration).finished,true);
 const x=createHanshinRace({courseKey:r.key,count:8,rail:'B',seed:47}),y=createHanshinRace({courseKey:r.key,count:8,rail:'B',seed:47});
 for(let i=0;i<660;i++){x.step();y.step();}assert.deepEqual(x.horses,y.horses);
 const o=runBatchRace({venue:'hanshin',courseKey:r.key,distance:1400,rail:'B',count:8,mode:'standard',ratings:Array.from({length:8},(_,i)=>({name:'馬'+(i+1)}))},47);
 assert.equal(o.length,8);assert.ok(o.every(h=>h.time>0));
});
test('both venues point to shared Hanshin viewer without replacing their own entry points',()=>{
 const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 assert.match(read('race-venue-navigation.js'),/venue=hanshin&group=full/);
 assert.match(read('tokyo-turf-a-elevation-rebuild.html'),/raceVenueNavigation\.bindPicker/);
 const right=read('nakayama-course-preview.html');
 assert.match(right,/raceVenueNavigation\.bindPicker/);assert.match(right,/race-lab-hanshin-lineup-v1/);assert.match(right,/createVenueRace\(raceOptions\)/);
});
test('high pace, heavy going and mixed ratings complete at key starts and transitions',()=>{
 for(const rail of ['A','B'])for(const courseKey of ['1400','1400-outer','2200','3200']){
  const distance=parseInt(courseKey,10);
  const ratings=Array.from({length:18},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}));
  const x=auditNakayamaRace({rail,distance,courseKey,seed:731,ratings,pace:'high',going:'heavy',mode:'chaos'},createHanshinRace);
  assert.equal(x.done,officialFieldCapacity(makeRoute(courseKey,rail)));
  for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,JSON.stringify({courseKey,k,...x}));
 }
});
