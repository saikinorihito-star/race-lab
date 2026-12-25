import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sharedSafeStep,sharedRaceTick} from '../race-motion-core.mjs';
import {EIGHTEEN_PACE_PROFILES,defaultHorseAbility,effectiveHorseProfile} from '../race-runner-profile.mjs';
import {raceDefaultDpr} from '../race-render-efficiency.mjs';

const html=readFileSync(new URL('../tokyo-turf-a-elevation-rebuild.html',import.meta.url),'utf8');
function fn(name){
 const p=html.indexOf('function '+name+'(');
 if(['stepOfficialPair','eighteenHorseSafeStep','effectiveEighteenProfile'].includes(name)){
  assert.ok(p>=0,'Missing actual function '+name);return html.slice(p,html.indexOf('\n',p));
 }
 const e=html.indexOf('\n}\n',p);
 assert.ok(p>=0&&e>p,'Missing actual function '+name);
 return html.slice(p,e+2);
}
function sim(distance,variant='actual',overrides={}){
 const p4=html.match(/const FOUR_PACE_PROFILES=\[[\s\S]*?\];/)?.[0];
 const p8=html.match(/const EIGHT_PACE_PROFILES=\[[\s\S]*?\];/)?.[0];
 const width=html.match(/function widthAt\(s\)\{[^\n]*\}/)?.[0];
 assert.ok(p4&&p8&&width);
 const names=['pairRailLane','fourHorseInnerLane','eightStartLane','eighteenStartLane',
  'officialReviewLane','fourHorseSafeStep','eightHorseSafeStep','cornerDataAt','cornerPacePenalty','cornerPathFactor','eighteenHorseSafeStep','stepOfficialPair'];
 const source=[
  "const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const THREE={MathUtils:{clamp,lerp:(a,b,t)=>a+(b-a)*t,smoothstep:(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}}};",
  "const PAIR_RAIL_CENTER_CLEARANCE=3.7,PAIR_LANE_SPACING=3.35,FOUR_RAIL_CENTER_CLEARANCE=2.8,FOUR_START_OUTSIDE_OFFSET=8,FOUR_INWARD_SETTLE_DISTANCE=160,FOUR_MIN_LONGITUDINAL=4.8,FOUR_LATERAL_SHARED=3.05,FOUR_INWARD_RATE=4.4,FOUR_MAX_LATERAL_PER_FORWARD=.30,EIGHT_MERGE_LONGITUDINAL_BUFFER=4.0,EIGHTEEN_MERGE_LONGITUDINAL_BUFFER=6.0,EIGHTEEN_SPACING_FROM=300,EIGHTEEN_MIN_ROLL_BASE=10.4,EIGHTEEN_MIN_ROLL_STAGGER=.01;",
  "const isOfficialEighteenTest=true,isOfficialEightTest=false,isOfficialFourTest=false,isOfficialMultiTest=true,OFFICIAL_TEST_COUNT=18;",
  width,p4,p8,...names.map(fn),fn('effectiveEighteenProfile'),
  // Flat synthetic track profile: this fixture tests lane/pace mechanics, not real 3D course geometry.
  "const eighteenCornerProfile=[],EIGHTEEN_CORNER_STEP=5,DISPLAY_RELIEF=1;const balanceWeights={distance:1,going:1,hill:1,start:1,traffic:1,composure:1,course:1,speed:1,stamina:1,acceleration:1};const horseIdentityBySlot=Array.from({length:18},(_,i)=>i),horseAbilities=[];const GOING_SEVERITY={good:0},raceGoingAtStart='good',raceFlowAtStart={mode:'standard'};function captureRaceAnalysis(){}",
  "const LAP=2083.1,FINISH_DISTANCE=525.9,startStation=((FINISH_DISTANCE-distance)%LAP+LAP)%LAP;",
  "const activePlan={distance};",
  "const fieldCenterAt=(_p,d)=>({p:{y:0},width:variant==='actual'?widthAt(startStation+d):variant==='pocket24'?(d<250?24:d<310?24+12*(d-250)/60:36):(d<250?28:d<310?28+8*(d-250)/60:36)});",
  "let raceElapsed=0,raceFinished=[];const firstWidth=fieldCenterAt(activePlan,0).width;",
  "const raceHorses=Array.from({length:18},(_,i)=>({idx:i,number:i+1,distance:0,postDistance:0,speed:0,finished:false,slot:i,lane:eighteenStartLane(firstWidth,i),energy:1,startDelay:overrides[i]?.startDelay??0,passGoal:null,passUntil:0,passCooldown:0,passAttempts:0,insidePassAttempts:0,outsidePassAttempts:0,passOpponentIdx:null,outsideHoldUntil:0,outsideHoldMax:0,blockedFor:0,last600StartTime:null,raceProfile:overrides[i]?effectiveEighteenProfile(i,{...defaultHorseAbility(i),...overrides[i]}):undefined}));",
  "let rail=Infinity,outer=Infinity,minSep=Infinity,stops=0,postStops=0,sideOnly=0,legacySlopeExcess=0,slopeExcess=0,maxSlope=0,stacked=0,maxSteeringError=0;",
  "const marks={},release=Array(18).fill(null),initialLanes=raceHorses.map(h=>h.lane);let delayedDrift=0;",
  "for(let tick=0;tick<32000&&raceFinished.length<18;tick++){",
  "const before=raceHorses.map(h=>({d:h.distance,l:h.lane,p:h.postDistance||0,f:h.finished,steering:h.smoothedSideSpeed??0}));",
  "stepOfficialPair(1/60);",
  "for(const h of raceHorses){if(h.distance>0&&release[h.idx]===null)release[h.idx]=raceElapsed-1/60;if(raceElapsed<=h.startDelay+1e-9)delayedDrift=Math.max(delayedDrift,Math.abs(h.lane-initialLanes[h.idx]),h.distance);}",
  "const lead=Math.max(...raceHorses.map(h=>h.distance));",
  "for(const m of [45,100,200,300])if(!marks[m]&&lead>=m){",
  "const inside=fourHorseInnerLane(fieldCenterAt(activePlan,lead).width);",
  "marks[m]={spread:lead-Math.min(...raceHorses.map(h=>h.distance)),near:raceHorses.filter(h=>inside-h.lane<=6.7).length};",
  "}",
  "const live=raceHorses.filter(h=>!h.finished);",
  "for(const h of raceHorses){const b=before[h.idx];",
  "if(b.f&&raceFinished.length<18&&h.postDistance-b.p<.01)postStops++;",
  "if(h.finished)continue;",
  "const w=fieldCenterAt(activePlan,h.distance).width;rail=Math.min(rail,w/2-h.lane);outer=Math.min(outer,w/2+h.lane);",
  "const lateral=h.lane-b.l-(fieldCenterAt(activePlan,h.distance).width-fieldCenterAt(activePlan,b.d).width)*.5;const dx=h.distance-b.d,side=Math.max(0,lateral);",
  "const expectedSteering=b.steering+(lateral*60-b.steering)*.1;maxSteeringError=Math.max(maxSteeringError,Math.abs(h.sideSpeed-expectedSteering));",
  "if(h.distance>30&&(h.speed<8||dx<.03))stops++;",
  "if(side>dx*.30001+.000001)legacySlopeExcess++;if(Math.abs(lateral)>1e-6&&dx<1e-8)sideOnly++;if(Math.abs(lateral)>dx*.36001+.000001)slopeExcess++;if(dx>1e-8)maxSlope=Math.max(maxSlope,Math.abs(lateral)/dx);",
  "}",
  "for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){",
  "const a=live[i],b=live[j],dx=Math.abs(a.distance-b.distance),dy=Math.abs(a.lane-b.lane);",
  "minSep=Math.min(minSep,Math.hypot(dx,dy));",
  "if(dy<2.35&&dx>4.8&&dx<20)stacked++;",
  "}",
  "}",
  "return {legacySlopeExcess,slopeExcess,maxSlope,release,delayedDrift,done:raceFinished.length,firstWidth,rail,outer,minSep,stops,postStops,sideOnly,stacked,marks,maxSteeringError,results:raceHorses.map(h=>({time:h.finishTime,energy:h.energy}))};"
 ].join('\n');
 const result=new Function('distance','variant','overrides','sharedSafeStep','sharedRaceTick','EIGHTEEN_PACE_PROFILES','defaultHorseAbility','effectiveHorseProfile',source)(distance,variant,overrides,sharedSafeStep,sharedRaceTick,EIGHTEEN_PACE_PROFILES,defaultHorseAbility,effectiveHorseProfile);
 // The 2026-11-26 handover permits open-corridor inward movement up to .36.
 // Keep the old .30 exceedance count visible, but distinguish it from stationary
 // movement and enforce .36 in BOTH directions in every simulation.
 console.log('18-runner lateral audit',{distance,variant,legacySlopeExcess:result.legacySlopeExcess,maxSlope:result.maxSlope,stationary:result.sideOnly,overCurrentLimit:result.slopeExcess});
 assert.equal(result.slopeExcess,0,'Current absolute lateral/forward limit .36: '+distance+' '+variant);
 return result;
}

test('18 horses keep the approved original Design01 GLB, rig and animation',()=>{
 assert.match(html,/const isOfficialEighteenTest=isDesign01Review&&qs\.get\('group'\)==='18'/);
 assert.match(html,/const OFFICIAL_TEST_COUNT=isOfficialEighteenTest\?\(turfCard\?\.runners\.length\?\?18\):isOfficialEightTest\?8:isOfficialFourTest\?4:2/);
 assert.match(fn('initializeOfficialPair'),/cloneSkeleton\(source\)/);
 assert.match(fn('initializeOfficialPair'),/requestAnimationFrame\(resolve\)/);
 assert.match(html,/await initializeOfficialPair\(horse,/);
 assert.match(fn('updateOfficialPair'),/setMixerTimeIfChanged\(h\.mixer,gaitTime\)/);
 assert.match(html,/official-meshy-blue-ribbon-original-geometry-gallop-v2-20261119/);
});

test('18 starting stalls fit the modeled 24 to 41m track widths',()=>{
 const start=new Function('PAIR_LANE_SPACING','FOUR_RAIL_CENTER_CLEARANCE','fourHorseInnerLane',
  'return ('+fn('eighteenStartLane')+')')(3.35,2.8,w=>w/2-2.8);
 for(const w of [24,28,31,36,41]){
  const lanes=Array.from({length:18},(_,i)=>start(w,i));
  assert.ok(w/2-lanes[0]>=2.8-1e-7);
  assert.ok(w/2+lanes[17]>=1.48);
  for(let i=1;i<18;i++)assert.ok(lanes[i-1]-lanes[i]>=1.1);
 }
});

test('all 18 finish every actual Tokyo turf course without stopped or overlapping horses',()=>{
 for(const distance of [1400,1600,1800,2000,2300,2400,2500,2600,3400]){
  const r=sim(distance);
  assert.equal(r.done,18,'All horses finish '+distance);
  assert.equal(r.stops,0,'No race stoppage '+distance);
  assert.equal(r.postStops,0,'No early finisher freeze '+distance);
  assert.equal(r.sideOnly,0,'No stationary sideways movement '+distance);
  assert.ok(r.rail>=2.8-1e-7,'Inner rail clearance '+distance);
  assert.ok(r.outer>=1.48-1e-7,'Outer rail clearance '+distance);
  assert.ok(r.minSep>=1.48,'No overlapping horse centers '+distance);
  assert.ok(r.stacked>100,'Longitudinal grouping '+distance);
 }
});

test('18 runners form a compact 2 to 4 lane field at the 200m point',()=>{
 const r=sim(1400);
 assert.ok(r.marks[200].near>=10,'At least ten approach the inside');
 assert.ok(r.marks[200].near<18,'Leave outside lanes for other runners');
 assert.ok(r.marks[200].spread<45,'Avoid unrealistically long early queue');
 assert.equal(r.stops,0);
});

test('18 runners finish narrow 24m and 28m pocket course variants',()=>{
 for(const variant of ['pocket24','pocket28'])for(const d of [1400,1800,2400]){
  const r=sim(d,variant);
  assert.equal(r.done,18);
  assert.equal(r.stops,0);
  assert.equal(r.postStops,0);
  assert.equal(r.sideOnly,0);
  assert.ok(r.rail>=2.8-1e-7);
  assert.ok(r.outer>=1.48-1e-7);
  assert.ok(r.minSep>=1.08,'Narrow gate separates models');
 }
});

test('18-runners camera and automatic resolution retain the source model',()=>{
 assert.match(fn('officialPairCameraShot'),/isOfficialEighteenTest\?\(1-blend\)\*47/);
 assert.match(html,/renderQuality\.value='auto'/);
 assert.match(html,/autoTune18HorseResolution\(fps\)/);
 assert.match(html,/const initialDpr=isOfficialPairTest\?\(renderQuality\.value==='auto'\?defaultRaceDpr/);
 assert.match(html,/let auto18Dpr=defaultRaceDpr,auto18ObservedFps=0/);
 assert.match(html,/const defaultRaceDpr=raceDefaultDpr\('tokyo',mobileRaceDevice\)/);
 assert.equal(raceDefaultDpr('tokyo',true),1.65);
 assert.equal(raceDefaultDpr('tokyo',false),2);
 const tuner=fn('autoTune18HorseResolution');
 assert.ok(!tuner.includes('renderer.setPixelRatio('),'No framebuffer reallocation while FPS changes');
 assert.ok(!tuner.includes('renderer.setSize('),'No canvas resize triggered by FPS changes');
 assert.match(fn('resize'),/w===lastStageWidth&&h===lastStageHeight/);
 assert.match(html,/const EIGHTEEN_MERGE_LONGITUDINAL_BUFFER=6\.0/);
 assert.match(html,/const EIGHTEEN_SPACING_FROM=300/);
});

test('width transitions do not appear as false steering in the horse animation',()=>{
 for(const variant of ['actual','pocket24','pocket28']){
  const r=sim(2400,variant);
  assert.equal(r.done,18);
  assert.ok(r.maxSteeringError<1e-8,'Width-origin shift must not appear in filtered steering velocity: '+r.maxSteeringError);
 }
});


test('customized profiles preserve existing collision and completion thresholds',()=>{
 const overrides=Object.fromEntries(Array.from({length:18},(_,i)=>[i,{speed:i%2?10:1,stamina:i%3?10:1,acceleration:i%2?1:10,course:i%3?1:10,start:i%2?10:1,traffic:i%2?10:1,composure:i%3?10:1,distance:i%2?10:1,preferredDistance:i%2?1400:3400}]));
 for(const [distance,variant] of [[1400,'actual'],[2400,'actual'],[3400,'actual'],[2400,'pocket24']]){
  const r=sim(distance,variant,overrides);
  assert.equal(r.done,18,'all finish '+distance+' '+variant);
  assert.equal(r.stops,0);assert.equal(r.postStops,0);assert.equal(r.sideOnly,0);
  assert.ok(r.rail>=2.8-1e-7);assert.ok(r.outer>=1.48-1e-7);
  assert.ok(r.minSep>=(variant==='actual'?1.48:1.08),'center separation '+distance+' '+variant+' '+r.minSep);
 }
});

test('stamina and distance setting affect actual simulated race rather than just editor',()=>{
 const low=sim(3400,'actual',{0:{stamina:1,preferredDistance:3400}}).results[0];
 const high=sim(3400,'actual',{0:{stamina:10,preferredDistance:3400}}).results[0];
 const wrong=sim(3400,'actual',{0:{stamina:10,preferredDistance:1400}}).results[0];
 console.log('3400m sensitivity (seconds, remaining energy)',{low,high,wrong});
 assert.ok(high.energy>low.energy,'stamina preserves energy');
 assert.ok(high.time<low.time,'stamina improves race time');
 assert.ok(high.time<wrong.time,'matching preferred distance improves race time');
});

test('delayed horses stay in their stalls then complete the real race engine',()=>{
 for(const [distance,variant] of [[1400,'actual'],[2400,'pocket24']]){
  const r=sim(distance,variant,{0:{startDelay:1.5},4:{startDelay:.5},17:{startDelay:1}});
  assert.equal(r.done,18);assert.equal(r.delayedDrift,0);
  for(const [i,d] of [[0,1.5],[4,.5],[17,1],[1,0]])assert.ok(Math.abs(r.release[i]-d)<1e-8);
  assert.equal(r.stops,0);assert.equal(r.sideOnly,0);assert.ok(r.minSep>=1.08);
 }
});
test('all delayed horses still release and complete without a stuck gate',()=>{
 const r=sim(1400,'actual',Object.fromEntries(Array.from({length:18},(_,i)=>[i,{startDelay:.5}])));
 assert.equal(r.done,18);assert.equal(r.delayedDrift,0);assert.ok(r.release.every(d=>Math.abs(d-.5)<1e-8));
 assert.equal(r.stops,0);assert.equal(r.sideOnly,0);
});
