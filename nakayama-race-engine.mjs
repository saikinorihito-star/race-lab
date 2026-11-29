// Numerical Nakayama race integration, independent of WebGL and Tokyo UI.
// Tokyo AI snapshot: blob 2c693310c07f460769013d8a7ca54fa323578307; reuse the approved 60Hz rules.
// The shared tactics module remains the same. Ratings are tuning values.
// Positive lateral lane always means toward the inner rail, on either turn.
import {makeRoute,routeAt,at,widthAt,curvatureAt,railSpec,DISTANCES} from './nakayama-course.mjs?v=7';
import {raceTacticalContext,tacticalRaceTarget,tacticalEnergyCost} from './race-tactics-balance-v6.mjs?v=3';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const THREE={MathUtils:{clamp,lerp:(a,b,t)=>a+(b-a)*t,smoothstep:(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}}};
export const TICK=1/60;
export const ABILITIES=['speed','stamina','acceleration','course','distance','composure','traffic','going','hill','start'];
const HORSE_ABILITY_KEYS=ABILITIES;
const FOUR_RAIL_CENTER_CLEARANCE=2.8,FOUR_INWARD_RATE=4.4,FOUR_MAX_LATERAL_PER_FORWARD=.30,PAIR_LANE_SPACING=3.35,EIGHTEEN_SPACING_FROM=300,EIGHTEEN_MIN_ROLL_BASE=10.4;
const EIGHTEEN_CORNER_STEP=5,DISPLAY_RELIEF=1;
const GOING_SEVERITY={good:0,slightlyHeavy:.3,heavy:.7,bad:1};
const isOfficialEighteenTest=true,isOfficialMultiTest=true,isOfficialEightTest=false;
const EIGHTEEN_PACE_PROFILES=Array.from({length:18},(_,idx)=>{
 const type=['先行','差し','中団','逃げ','先行','中団','差し','追込','先行',
  '中団','差し','先行','追込','中団','差し','先行','中団','追込'][idx];
 return {role:type,
  accel:3.12+(idx*7%9)*.037,
  early:15.78+(idx*11%15)*.037,
  kickStart:type==='追込'?.37:type==='差し'?.29:.72,
  kick:type==='追込'?.76:type==='差し'?.52:type==='中団'?.31:.18,
  endurance:.84+(idx*13%17)*.009,
  finishStrength:.72+(idx*5%11)*.045,
  preferredDistance:1400+(idx*5%9)*250};
});
// Narrow-start 16-runner routes require a separate launch strategy.
function narrowLaunchRoute(route){return (route.rail==='B'&&[2500,2600,3200].includes(route.distance))||(route.rail==='C'&&[1600,4000].includes(route.distance));}
// JRA 2026 racing programme, general provisions, III (5), PDF page 11.
// https://www.jra.go.jp/keiba/program/2026/pdf/bangumi_ippan.pdf
const JRA_FIELDS_2026=Object.freeze({
 A:Object.freeze({1200:16,1600:16,1800:16,2000:18,2200:18,2500:16,2600:16,3200:16,3600:16,4000:16}),
 B:Object.freeze({1200:16,1600:16,1800:15,2000:18,2200:18,2500:14,2600:13,3200:15,3600:16,4000:16}),
 C:Object.freeze({1200:16,1600:16,1800:14,2000:18,2200:18,2500:12,2600:10,3200:14,3600:16,4000:16})
});
export function officialFieldCapacity(route){return JRA_FIELDS_2026[route.rail]?.[route.distance]??null;}
// Additional exact official field sizes with completed numerical audits.
function extraOfficialField(route){
 if(route.rail==='A'&&route.distance===1800)return 16;
 if(route.rail==='B'&&route.distance===2600)return 13;
 if(route.rail==='C'&&route.distance===3200)return 14;
 if(route.rail==='A'&&[1200,1600,2500,2600,3200,3600,4000].includes(route.distance))return 16;
 if(route.rail==='B'&&[1200,1600,3600].includes(route.distance))return 16;
 if(route.rail==='B'&&route.distance===1800)return 15;
 if(route.rail==='B'&&route.distance===2500)return 14;
 if(route.rail==='B'&&route.distance===3200)return 15;
 if(route.rail==='C'&&route.distance===1800)return 14;
 if(route.rail==='C'&&route.distance===2600)return 10;
 return null;
}
export function startCapacity(route){
 const w=routeAt(route,0).width;
 // Numerical capacity only, not JRA race entries or an approved gate size.
 const physical=clamp(1+Math.floor((w-FOUR_RAIL_CENTER_CLEARANCE-1.65)/1.12+1e-9),2,18);
 // Preliminary validation limit, not the official JRA field-size table.
 // B routes are enabled individually after numerical pack audits.
 const trial18=route.rail==='A'||(route.rail==='B'&&[1200,1600,1800,2000,2200,3600].includes(route.distance))||(route.rail==='C'&&[2000,2200].includes(route.distance));
 // Every remaining B/C route passed the 12-runner numerical audit.
 // Eleven routes have passed the 16-runner audit; others retain 12.
 const trial16=(route.rail==='B'&&[2000,2200,4000].includes(route.distance))||(route.rail==='C'&&[1200,1800,3600].includes(route.distance));
 const intermediate=trial16||narrowLaunchRoute(route)?16:route.rail==='C'&&route.distance===3200?14:12;
 return trial18&&physical>=18?18:Math.min(intermediate,physical);
}
// Only expose audited field sizes in the preview; 1 is the separate solo mode.
export function trialFieldCounts(route){
 const cap=startCapacity(route);
 const base=cap===18?[1,8,18]:cap===16?[1,8,12,16]:cap>=12?[1,8,12]:[1,8].filter(n=>n<=cap);
 const extra=extraOfficialField(route);
 // Retain previously selectable intermediate trials on newly expanded routes.
 const prior=route.rail==='B'&&[2000,2200].includes(route.distance)?[12,16]:route.rail==='C'&&[2000,2200].includes(route.distance)?[12]:[];
 return [...new Set([...base,...prior,...(extra!==null&&extra<=cap?[extra]:[])])].sort((a,b)=>a-b);
}
export function racePosition(route,distance,lane){
 const d=Math.max(0,distance),p=d<=route.distance?routeAt(route,d):at(route.finalKind,d-route.distance,route.rail);
 const width=d<=route.distance?p.width:widthAt(route.finalKind,d-route.distance,route.rail);
 const outward=width/2-1-lane;
 return {x:p.x+p.tz*outward,y:p.y,z:p.z-p.tx*outward,tx:p.tx,tz:p.tz,width,outward,kind:p.kind};
}
export function createNakayamaRace({distance=2500,rail='A',count=null,seed=1,mode='real',pace='auto',going='good',ratings=[],identities=[],weights={}}={}){
 const route=makeRoute(distance,rail),capacity=startCapacity(route);
 const OFFICIAL_TEST_COUNT=count??capacity;
 if(!Number.isInteger(OFFICIAL_TEST_COUNT)||OFFICIAL_TEST_COUNT<2||OFFICIAL_TEST_COUNT>capacity)throw Error('field exceeds modeled start width');
 if(capacity<18&&OFFICIAL_TEST_COUNT>8&&!trialFieldCounts(route).includes(OFFICIAL_TEST_COUNT))throw Error('field size not yet audited');
 if(!['real','chaos','standard','varied'].includes(mode)||!['auto','slow','middle','high'].includes(pace)||!Object.hasOwn(GOING_SEVERITY,going))throw Error('invalid race condition');
 const balanceWeights=Object.fromEntries(ABILITIES.map(k=>[k,clamp(Number.isFinite(weights[k])?weights[k]:1,0,3)]));
 const horseIdentityBySlot=Array.from({length:OFFICIAL_TEST_COUNT},(_,i)=>Number.isInteger(identities[i])?identities[i]:i);
 if(new Set(horseIdentityBySlot).size!==OFFICIAL_TEST_COUNT||horseIdentityBySlot.some(i=>i<0||i>9999))throw Error('invalid identity');
 const horseAbilities=[],activePlan={distance},raceGoingAtStart=going,raceFlowAtStart=makeRaceFlow(mode,seed,pace);
 const sampleStep=.5,extent=distance+1200,field=Array.from({length:Math.ceil(extent/sampleStep)+1},(_,i)=>{
  const d=i*sampleStep;
  const p=d<=distance?routeAt(route,d):at(route.finalKind,d-distance,rail);
  return {width:d<=distance?p.width:widthAt(route.finalKind,d-distance,rail),y:p.y};
 });
 function fieldCenterAt(_plan,d){
  const x=clamp(d/sampleStep,0,field.length-1),i=Math.floor(x),j=Math.min(field.length-1,i+1),u=x-i;
  return {width:THREE.MathUtils.lerp(field[i].width,field[j].width,u),p:{y:THREE.MathUtils.lerp(field[i].y,field[j].y,u)}};
 }
 const eighteenCornerProfile=Array.from({length:Math.ceil(distance/5)+1},(_,i)=>{
  const d=Math.min(distance,i*5),lo=Math.max(0,d-5),hi=Math.min(distance,d+5),a=routeAt(route,lo),b=routeAt(route,hi),p=routeAt(route,d);
  const kappa=(-(b.tx-a.tx)*p.tz+(b.tz-a.tz)*p.tx)/Math.max(1,hi-lo);
  return {kappa:clamp(kappa,-.013,.013),referenceLane:p.width/2-1};
 });
 let raceElapsed=0,raceFinished=[];
 // This opening treatment is deliberately restricted to the five audited routes.
 const narrowOpening=(route.rail==='A'&&route.distance===1800&&OFFICIAL_TEST_COUNT===16)||(route.rail==='B'&&route.distance===2600&&OFFICIAL_TEST_COUNT===13)||(route.rail==='C'&&route.distance===3200&&OFFICIAL_TEST_COUNT===14)||(OFFICIAL_TEST_COUNT===16&&narrowLaunchRoute(route))||(route.rail==='B'&&((route.distance===2500&&OFFICIAL_TEST_COUNT===14)||(route.distance===3200&&OFFICIAL_TEST_COUNT===15)));
 // Keep the audited narrow gate pitch, but remove parity-based launch assistance
 // wherever ordinary ability-based acceleration already passed the safety audit.
 // These three 16-runner stress conditions still need the temporary safeguard.
 const launchAssist=OFFICIAL_TEST_COUNT===16&&((route.rail==='B'&&[2600,3200].includes(route.distance))||(route.rail==='C'&&route.distance===4000));
 const firstWidth=fieldCenterAt(activePlan,0).width,spacing=Math.min(OFFICIAL_TEST_COUNT===16&&((route.rail==='A'&&route.distance===1800)||(route.rail==='B'&&route.distance===4000))?1.25:OFFICIAL_TEST_COUNT===18?(route.rail!=='A'||route.distance===3200?1.23:route.legs[0].kind==='pocket'?1.40:1.92):(capacity<18||(OFFICIAL_TEST_COUNT===16&&extraOfficialField(route)===16)||((route.rail==='B'||route.rail==='C')&&[2000,2200].includes(route.distance)))&&OFFICIAL_TEST_COUNT>8?(narrowOpening?1.16:OFFICIAL_TEST_COUNT>=16?1.35:1.65):1.92,(firstWidth-2.8-1.65)/(OFFICIAL_TEST_COUNT-1));
 const raceHorses=Array.from({length:OFFICIAL_TEST_COUNT},(_,i)=>{
  const id=horseIdentityBySlot[i],base=defaultHorseAbility(id),supplied=ratings[i]||{},v={...base,...supplied};
  for(const k of [...ABILITIES,'startRisk'])v[k]=clamp(Math.round(Number.isFinite(v[k])?v[k]:base[k]),1,10);
  if(!['逃げ','先行','中団','差し','追込'].includes(v.role))v.role=base.role;
  v.preferredDistance=clamp(Number.isFinite(v.preferredDistance)?v.preferredDistance:base.preferredDistance,1000,4000);
  const profile=effectiveEighteenProfile(i,v),lane=fourHorseInnerLane(firstWidth)-i*spacing;
  return {idx:i,number:i+1,name:String(supplied.name??('馬'+(i+1))),slot:i,distance:0,postDistance:0,speed:0,finished:false,finishTime:null,lane,startLane:lane,energy:1,fatigueDebt:0,
   startDelay:sampleStartDelay(profile.startRisk,raceFlowAtStart.mode==='varied'?raceFlowAtStart.seed:1,id,profile.startAbility,raceFlowAtStart.kind),
   raceFlow:raceFlowAtStart.mode==='varied'?runnerFlow(raceFlowAtStart.seed,id,raceFlowAtStart.kind):null,
   passGoal:null,passUntil:0,passCooldown:0,passAttempts:0,insidePassAttempts:0,outsidePassAttempts:0,passOpponentIdx:null,outsideHoldUntil:0,outsideHoldMax:0,blockedFor:0,last600StartTime:null,raceProfile:profile};
 });
 function captureRaceAnalysis(){}
function fourHorseInnerLane(width){
 return width/2-FOUR_RAIL_CENTER_CLEARANCE;
}
function cornerDataAt(distance){
 if(!eighteenCornerProfile.length)return {kappa:0,referenceLane:0};
 const x=THREE.MathUtils.clamp(distance/EIGHTEEN_CORNER_STEP,0,
  eighteenCornerProfile.length-1);
 const i=Math.floor(x),j=Math.min(eighteenCornerProfile.length-1,i+1);
 const blend=x-i,a=eighteenCornerProfile[i],b=eighteenCornerProfile[j];
 return {kappa:THREE.MathUtils.lerp(a.kappa,b.kappa,blend),
  referenceLane:THREE.MathUtils.lerp(a.referenceLane,b.referenceLane,blend)};
}
function cornerPacePenalty(distance,profile){
 const data=cornerDataAt(distance);
 const intensity=THREE.MathUtils.clamp(Math.abs(data.kappa)*145,0,1.50);
 const aptitude=THREE.MathUtils.clamp(profile?.courseBonus??0,-.45,.45);
 return intensity*(.25-.11*aptitude);
}
function cornerPathFactor(distance,lane){
 const data=cornerDataAt(distance);
 const afterGate=THREE.MathUtils.smoothstep(distance,12,75);
 return THREE.MathUtils.clamp(
  1+data.kappa*(data.referenceLane-lane)*afterGate,.80,1.30);
}
function eighteenHorseSafeStep(h,snapshot,dt,targetSpeed){
 const width=fieldCenterAt(activePlan,h.distance).width;
 const inner=fourHorseInnerLane(width);
 const lateralRate=FOUR_INWARD_RATE*(.68+.32*THREE.MathUtils.clamp(h.distance/15,0,1));
 // Physical pace is converted into reference-distance progress. Wide
 // routes cover more ground; the outer runners need more effort to keep up.
 let desiredSpeed=Math.max(9.5,targetSpeed-cornerPacePenalty(
  h.distance,h.raceProfile||EIGHTEEN_PACE_PROFILES[h.idx]))/
  cornerPathFactor(h.distance,h.lane);
 // When the course narrows again later in a long-distance race,
 // gently stagger close runners instead of forcing two horses sideways
 // into the same coordinates. Delay until 300m so the opening pack stays compact.
 if(h.distance>=EIGHTEEN_SPACING_FROM){
  for(const other of snapshot){
   if(other.idx===h.idx||other.finished)continue;
   const ahead=other.distance-h.distance,sideGap=Math.abs(other.lane-h.lane);
   if(sideGap<1.95&&ahead<8&&ahead>-.5&&(ahead>.002||(Math.abs(ahead)<=.002&&(h.raceProfile?.identity??h.idx)>(other.identity??other.idx)))){
    const pace=other.speed+THREE.MathUtils.clamp((ahead-3.8)*.5,-1.3,.8);
    desiredSpeed=Math.min(desiredSpeed,pace);
   }
  }
 }
 // In a larger pack, anticipate both the front horse AND the target
 // inner lane. Pace harmonization keeps following horses rolling.
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const ahead=other.distance-h.distance;
  if(ahead>0&&ahead<15&&Math.abs(other.lane-h.lane)<1.95){
   desiredSpeed=Math.min(desiredSpeed,other.speed+Math.max(-1.25,(ahead-3.6)*.72));
  }
 }
 // All gates release together; delayed horses enter this step later.
 // Opening gap management: keep an unobstructed horse on its own pace.
 const role=h.raceProfile?.role;
 if(h.distance>=12&&h.distance<310){
  const railGap=inner-h.lane;
  let neighbour=null;
  for(const o of snapshot){
   if(o.idx===h.idx||o.finished||o.lane<=h.lane+.10||o.lane-h.lane>=3.8||Math.abs(o.distance-h.distance)>=5.6)continue;
   if(!neighbour||Math.abs(o.distance-h.distance)<Math.abs(neighbour.distance-h.distance))neighbour=o;
  }
  const phase=1-THREE.MathUtils.smoothstep(h.distance,185,310);
  // Avoid adding a second disadvantage when a runner is already well behind.
  const front=snapshot.reduce((d,o)=>o.finished?d:Math.max(d,o.distance),h.distance);
  const regroup=1-THREE.MathUtils.smoothstep(front-h.distance,20,35);
  const wide=THREE.MathUtils.clamp((railGap-2.5)/8,0,1);
  const intent=role==='逃げ'?.28:role==='先行'?.85:1.05;
  // If already ahead, retain own pace and merge when clear; otherwise
  // concede space behind the neighbouring runner.
  if(neighbour&&!(h.distance-neighbour.distance>1.2&&h.speed>=neighbour.speed-.25))
   desiredSpeed-=phase*wide*intent*regroup*(2.2+Math.max(0,h.raceFlow?.trafficPatience??0));
 }
 const commonLaunch=h.distance<12;
 if(commonLaunch)desiredSpeed=15.8;
 const profile=h.raceProfile||EIGHTEEN_PACE_PROFILES[h.idx];
 // First 12m after each horse reacts preserves the existing acceleration model.
 const launchPhase=commonLaunch?0:
  1-THREE.MathUtils.smoothstep(h.distance,12,110);
 desiredSpeed+=((profile.startAbility??5)-5)*.10*balanceWeights.start*launchPhase;
 // Alternate adjacent runners' initial acceleration so the pack forms
 // longitudinal gaps before squeezing inward. Swap phase with the seed
 // rather than permanently favouring odd or even stalls. No extra delay.
 const openingPhase=(h.idx+(raceFlowAtStart.seed%2===0?1:0))%2===0?1:-1;
 const launchStagger=launchAssist?1+openingPhase*.13*(1-THREE.MathUtils.smoothstep(h.distance,15,55)):1;
 const acceleration=commonLaunch?3.32*launchStagger*(1+((profile.startAbility??5)-5)*.028*balanceWeights.start):
  THREE.MathUtils.lerp(profile.accel,profile.baseAccel??profile.accel,launchPhase)*
   (1+((profile.startAbility??5)-5)*.065*balanceWeights.start*launchPhase);
 // Smoothly retire the temporary spacing intent by 75m.
 if(launchAssist&&!commonLaunch)desiredSpeed+=openingPhase*1.2*(1-THREE.MathUtils.smoothstep(h.distance,25,75));
 let speed=h.speed+THREE.MathUtils.clamp(desiredSpeed-h.speed,
  -(desiredSpeed<h.speed?4.4:acceleration)*dt,acceleration*dt);
 speed=Math.max(Math.min(EIGHTEEN_MIN_ROLL_BASE,Math.max(0,h.speed)),speed);
 let distance=Math.min(activePlan.distance,h.distance+speed*dt);
 // The lateral coordinate is relative to track CENTRE, which itself moves
 // when width changes. Follow the INNER rail instead of drifting outward.
 const widthAtNext=fieldCenterAt(activePlan,distance).width;
 const railFrameShift=(widthAtNext-width)*.5;
 const railHoldingLane=h.lane+railFrameShift;
 if(h.passGoal!==null)h.passGoal+=railFrameShift;
 const inwardBudget=Math.max(0,distance-h.distance)*FOUR_MAX_LATERAL_PER_FORWARD;
 // A committed outside pass must not immediately trigger an automatic
 // inward reversal. Keep that line until the manoeuvre has paid off and
 // there is a safe margin ahead of the horse we were passing.
 const passedHorse=snapshot.find(o=>o.idx===h.passOpponentIdx&&!o.finished);
 // A completed overtake must not leave a runner cruising outside for an
 // arbitrary distance. Release only when the overtaken runner is safely behind.
 const clearOfPassed=!!passedHorse&&h.distance-passedHorse.distance>=
  5.0+Math.max(0,passedHorse.speed-h.speed)*.80;
 if(h.passOpponentIdx!=null&&(!passedHorse||clearOfPassed)){
  h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
  if(h.passGoal!==null&&h.passGoal<railHoldingLane)h.passGoal=null;
 }
 const stillAlongside=passedHorse&&!clearOfPassed&&h.distance<(h.outsideHoldMax||0);
 // A failed attempt is not a reason to keep stepping outward against the
 // same opponent. Return toward the rail when safe, and retry later.
 if(passedHorse&&!clearOfPassed&&(h.distance>=(h.outsideHoldMax||0)||(h.passGoal!==null&&h.distance>=h.passUntil))){
  h.failedPassOpponentIdx=passedHorse.idx;
  h.failedPassRetryDistance=h.distance+65;
  h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
  if(h.passGoal!==null&&h.passGoal<railHoldingLane)h.passGoal=null;
 }
 const holdingOutside=h.distance<(h.outsideHoldUntil||0)||stillAlongside;
 const stableInner=fourHorseInnerLane(widthAtNext)-.05;
 // Check the entire inward corridor in rail-relative coordinates, including
 // where an approaching horse will be in .65s, not just its current position.
 // An already-cleared horse behind needs less room than a horse ahead.
 let inwardLimit=stableInner;
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const ow=fieldCenterAt(activePlan,other.distance).width;
  const ol=other.lane+(widthAtNext-ow)*.5;
  if(ol<=railHoldingLane+.04)continue;
  const gap=other.distance-h.distance;
  const future=gap+(other.speed-speed)*.65;
  const rear=gap<0&&future<0;
  const openingMerge=1-THREE.MathUtils.smoothstep(h.distance,120,260);
  const buffer=rear?4.2-openingMerge*.55:5.8-openingMerge*.65;
  const closest=gap*future<=0?0:Math.min(Math.abs(gap),Math.abs(future));
  if(closest<buffer)inwardLimit=Math.min(inwardLimit,ol-2.35);
 }
 // Open track permits a smooth, somewhat quicker inward move. In traffic
 // use the approved rate and lateral budget, never push through a runner.
 const openCorridor=inwardLimit>=stableInner-.02;
 const normalStep=Math.min(lateralRate*dt,inwardBudget);
 const clearStep=Math.min(lateralRate*1.22*dt,Math.max(0,distance-h.distance)*.36);
 let lane=holdingOutside?railHoldingLane:
  Math.max(railHoldingLane,Math.min(inwardLimit,railHoldingLane+(openCorridor?clearStep:normalStep)));
 // On a bend, a trapped runner checks an inside gap first. If it is not
 // open, it uses the existing outside passing option. A tight corridor is
 // never crossed instantaneously, even when it is the shorter path.
 if(h.distance>105&&h.distance<activePlan.distance-20&&
    h.blockedFor>THREE.MathUtils.clamp(
     .46-((h.raceProfile?.trafficAbility??5)-5)*.06*balanceWeights.traffic+
      (h.raceFlow?.trafficPatience??0),.25,.90)&&
    h.passUntil<=h.distance&&h.passCooldown<=h.distance&&
    !holdingOutside){
  const bend=cornerDataAt(h.distance);
  const skill=THREE.MathUtils.clamp(((h.raceProfile?.trafficAbility??5)-5)*balanceWeights.traffic,-4,5);
  // Compare safe inside/outside choices and 0.65s predicted congestion.
  // The path-length advantage of the inside lane matters most on bends.
  const insideLimit=fourHorseInnerLane(widthAtNext)-.05;
  const outsideLimit=-widthAtNext/2+2.0;
  // Only a specifically identified slower runner immediately ahead can
  // justify an outward passing move away from the inner rail.
  // Race-replay-inspired driving rule: an outside move is exceptional.
  // Require sustained obstruction by a specific slower horse directly ahead.
  // Merely detecting congestion somewhere in the pack is insufficient.
  const blockingHorse=snapshot.filter(o=>o.idx!==h.idx&&!o.finished&&
   o.distance-h.distance>2.2&&o.distance-h.distance<18&&
   Math.abs(o.lane-h.lane)<2.15&&
   targetSpeed/cornerPathFactor(h.distance,h.lane)>o.speed+.22)
   .sort((a,b)=>a.distance-b.distance)[0];
  const outsideAllowed=Boolean(blockingHorse)&&!(blockingHorse.idx===h.failedPassOpponentIdx&&h.distance<(h.failedPassRetryDistance||0))&&h.blockedFor>=THREE.MathUtils.clamp(
    .55-((h.raceProfile?.trafficAbility??5)-5)*.085*balanceWeights.traffic,.40,1.12)&&
   h.distance>125&&h.distance<activePlan.distance-25;
  const congestionAt=destination=>snapshot.reduce((total,o)=>{
   if(o.idx===h.idx||o.finished)return total;
   const gap=o.distance+o.speed*.65-(h.distance+Math.max(h.speed,13)*.65);
   // A 2.85m lateral pass actually clears a runner in the old lane.
   if(gap<=-3||gap>34||Math.abs(o.lane-destination)>2.55)return total;
   return total+Math.max(0,1-gap/35)*
    (o.speed<h.speed+.3?1.25:.52);
  },0);
  const currentCongestion=congestionAt(railHoldingLane);
  // Higher traffic ability searches a finer set of viable lanes, not a
  // smaller body or a higher intrinsic top speed.
  const offsets=skill>=2?[2.4,2.7,3.1,3.6,4.4,5.2]:skill< -1?[3.0,3.6]:[2.7,3.6,4.4];
  const choices=offsets.flatMap(v=>[railHoldingLane+v,railHoldingLane-v]).map(destination=>{
   if(destination>railHoldingLane&&destination>inwardLimit+.08)return null;
   const low=Math.min(railHoldingLane,destination),high=Math.max(railHoldingLane,destination);
   if(snapshot.some(o=>{
    if(o.idx===h.idx||o.finished)return false;
    const ol=o.lane+(widthAtNext-fieldCenterAt(activePlan,o.distance).width)*.5;
    const gap=o.distance-h.distance;
    if(o.idx===blockingHorse?.idx&&gap>3.25&&Math.abs(destination-ol)>Math.abs(railHoldingLane-ol)+1)return false;
    return Math.abs(gap)<4.7&&ol>=low-1.45&&ol<=high+1.45;
   }))return null;
   if(destination>insideLimit||destination<outsideLimit)return null;
   const unsafe=snapshot.some(o=>{
    if(o.idx===h.idx||o.finished)return false;
    const longitudinal=o.distance-h.distance, future=longitudinal+(o.speed-h.speed)*.8;
    const closest=longitudinal*future<=0?0:Math.min(Math.abs(longitudinal),Math.abs(future));
    const ol=o.lane+(widthAtNext-fieldCenterAt(activePlan,o.distance).width)*.5;
    return closest<5.2&&Math.abs(ol-destination)<2.15;
   });
   if(unsafe)return null;
   const congestion=congestionAt(destination);
   // A lane change is justified by a real congestion benefit,
   // not solely by a corner bonus or an arbitrary lateral preference.
   const benefit=currentCongestion-congestion;
   if(benefit<.16)return null;
   const isInside=destination>railHoldingLane;
   if(!isInside&&(!outsideAllowed||benefit<.24))return null;
   const bendPreference=THREE.MathUtils.clamp(bend.kappa*105,0,1);
   const score=benefit+
    (isInside?.24:0)+(isInside?.70:-.12)*bendPreference-
    .06*Math.abs(destination-railHoldingLane);
   return {destination,score,isInside};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  // Prefer the inside in the score, but do not commit to an inferior
  // inside route solely because it exists. Outside still requires a blocker.
  const chosen=choices[0];
  if(chosen){
   const {destination}=chosen;
   h.passGoal=destination;h.passUntil=h.distance+42;
   h.passCooldown=h.distance+THREE.MathUtils.clamp((activePlan.distance>=2600?52:32)-skill*3,18,70);
   h.blockedFor=0;h.passAttempts++;
   if(destination>railHoldingLane){
    h.insidePassAttempts++;
    h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
   }else{
    h.outsidePassAttempts++;
    h.passOpponentIdx=blockingHorse.idx;
    // Hold a committed pass until clear, but do not cruise outside forever.
    h.outsideHoldUntil=h.distance+20;
    h.outsideHoldMax=h.distance+125;
   }
  }
 }
 // Do not keep steering outward after the actual horse has been passed or
 // disappeared (finished). Retaining the lane is allowed; further outward
 // movement requires a fresh, explicitly justified passing decision.
 const passTarget=snapshot.find(o=>o.idx===h.passOpponentIdx&&!o.finished);
 if(h.passGoal!==null&&h.passGoal<railHoldingLane-.08&&
    (!passTarget||h.distance>passTarget.distance+8))h.passGoal=null;
 const passing=h.passGoal!==null&&h.passUntil>h.distance&&
  Math.abs(h.passGoal-railHoldingLane)>.08;
 if(passing){
  const low=Math.min(railHoldingLane,h.passGoal),
   high=Math.max(railHoldingLane,h.passGoal);
  const clear=snapshot.every(o=>{
   if(o.idx===h.idx||o.finished)return true;
   const longitudinal=o.distance+o.speed*dt-distance;
   // The horse directly ahead is the reason to leave this lane. It must
   // not veto moving AWAY from itself while a safe longitudinal gap exists.
   if(o.idx===h.passOpponentIdx&&longitudinal>3.25&&Math.abs(h.passGoal-o.lane)>Math.abs(railHoldingLane-o.lane)+1.0)return true;
   return Math.abs(longitudinal)>4.7||o.lane<low-1.45||o.lane>high+1.45;
  });
  if(clear){
   const sign=Math.sign(h.passGoal-railHoldingLane);
   const step=Math.min(lateralRate*dt,inwardBudget,
    Math.abs(h.passGoal-railHoldingLane));
   lane=railHoldingLane+sign*step;
   if(sign>0)lane=Math.max(railHoldingLane,Math.min(lane,inwardLimit));
  }else lane=railHoldingLane;
 }else{
  if(h.passGoal!==null&&Math.abs(h.passGoal-railHoldingLane)<=.08)h.passUntil=h.distance;
  h.passGoal=null;
  // Keep the approved continuous lateral movement in normal formation.
  lane=Math.max(railHoldingLane,lane);
 }
 lane=THREE.MathUtils.clamp(lane,-widthAtNext/2+1.48,stableInner);
 // Recheck the final predicted two-dimensional spacing, including another
 // horse's own intended sideways move. Never teleport sideways out of danger.
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const predictedOtherDistance=other.distance+Math.max(0,other.speed)*dt;
  if(Math.abs(distance-predictedOtherDistance)>3.6)continue;
  const otherWidth=fieldCenterAt(activePlan,other.distance).width;
  const otherNextWidth=fieldCenterAt(activePlan,predictedOtherDistance).width;
  let otherLane=other.lane+(otherNextWidth-otherWidth)*.5;
  if(other.passGoal!==null&&other.passGoal!==undefined&&
    other.passUntil>other.distance){
   const sign=Math.sign(other.passGoal-other.lane);
   otherLane+=sign*Math.min(FOUR_INWARD_RATE*dt,
    Math.abs(other.passGoal-other.lane));
  }
  let longitudinal=distance-predictedOtherDistance;
  let side=lane-otherLane;
  // Approximate dynamic body envelope (not a mesh collision test).
  // Retain narrow-stall clearance at launch; then account for the
  // elongated body and its lateral projection while steering.
  const envelope=THREE.MathUtils.smoothstep(Math.min(h.distance,other.distance),12,30);
  const ownYaw=Math.atan(THREE.MathUtils.clamp((h.smoothedSideSpeed??0)/Math.max(.5,speed),-.30,.30));
  const otherYaw=Math.atan(THREE.MathUtils.clamp((other.sideSpeed??0)/Math.max(.5,other.speed),-.30,.30));
  const length=1.10+envelope*(3.20-1.10);
  const breadth=1.10+envelope*(.05+1.60*(Math.abs(Math.sin(ownYaw))+Math.abs(Math.sin(otherYaw))));
  const sideRequired=x=>Math.hypot(longitudinal/length,x/breadth)<1;
  if(!sideRequired(side))continue;
  const originalSide=railHoldingLane-otherLane;
  if(Math.abs(originalSide)>Math.abs(side)+.001){
   lane=railHoldingLane;
   if(h.passGoal!==null)h.passGoal=null;
   side=lane-otherLane;
  }
  // The runner behind yields. If a side route is already clear no braking
  // is applied. A sub-centimetre tolerance avoids oscillatory deadlocks.
  if(sideRequired(side)&&
    other.distance>h.distance+.10&&Math.abs(side)<breadth){
   const required=length*Math.sqrt(Math.max(0,1-(side/breadth)**2));
   const safe=predictedOtherDistance-required-.005;
   // Do not freeze a runner at the gate or due to an already-close pack.
   // The earlier pace matching and rejected lateral move remain active.
   if(safe>=h.distance+.026&&safe<distance){
    distance=safe;
    speed=Math.max(0,(distance-h.distance)/dt);
   }
  }
 }
 // Physical invariant: relative to the INNER rail, outside motion cannot
 // occur unless currently overtaking an identified runner. This protects
 // against collision corrections and course-width changes inducing an
 // unintended lateral move.
 const activeOutsidePass=h.passGoal!==null&&
  h.passGoal<railHoldingLane-.08&&h.passUntil>h.distance&&
  !!passTarget&&h.distance<=passTarget.distance+8;
 if(lane<railHoldingLane-1e-5&&!activeOutsidePass)lane=railHoldingLane;
 return {distance,lane,speed};
}
function stepOfficialPair(tick){
 if(!activePlan||raceFinished.length>=OFFICIAL_TEST_COUNT)return;
 const previous=raceHorses.slice(0,OFFICIAL_TEST_COUNT).map(h=>({
  idx:h.idx,identity:h.raceProfile?.identity??h.idx,distance:h.distance,lane:h.lane,speed:h.speed,finished:h.finished,
  passGoal:h.passGoal,passUntil:h.passUntil,sideSpeed:h.smoothedSideSpeed??0
 }));
 const tactics=isOfficialEighteenTest?raceTacticalContext(previous,raceHorses.slice(0,OFFICIAL_TEST_COUNT),raceFlowAtStart):null;
 raceElapsed+=tick;
 for(let i=0;i<OFFICIAL_TEST_COUNT;i++){
  const h=raceHorses[i];
  h.prevDistance=h.distance;
  h.prevPostDistance=h.postDistance||0;
  h.prevLane=h.lane;
  if(h.finished){
   if(isOfficialMultiTest){
    // 先にゴールした馬を24mで停止させない。残りの馬がゴールする間も
    // 緩やかに減速しながら走り抜ける（コース描画はG後90mまで継続）。
    // 2頭確認モードの従来のゴール処理は変更しない。
    h.postSpeed=Math.max(10.5,(h.postSpeed??h.speed)-.85*tick);
    const oldWidth=fieldCenterAt(activePlan,activePlan.distance+h.postDistance).width;
    h.postDistance+=h.postSpeed*tick;
    const newWidth=fieldCenterAt(activePlan,activePlan.distance+h.postDistance).width;
    h.lane=THREE.MathUtils.clamp(h.lane+(newWidth-oldWidth)*.5,-newWidth/2+1.65,fourHorseInnerLane(newWidth));
    h.speed=h.postSpeed;
   }else{
    h.postDistance=Math.min(24,h.postDistance+12*tick);
   }
   continue;
  }
  // All gates open together; a delayed horse stays in its stall until reaction.
  if(isOfficialEighteenTest&&raceElapsed-tick+1e-9<(h.startDelay??0)){
   h.speed=0;h.sideSpeed=0;h.smoothedSideSpeed=0;
   continue;
  }
  if(!isOfficialMultiTest){
   const targetSpeed=i===0?16.25:15.85;
   h.speed=Math.min(targetSpeed,h.speed+3*tick);
   h.distance=Math.min(activePlan.distance,h.distance+h.speed*tick);
   const width=fieldCenterAt(activePlan,h.distance).width;
   const lane=officialReviewLane(width,i,h.distance);
   h.sideSpeed=(lane-h.lane)/tick;
   h.lane=lane;h.targetLane=lane;
  }else{
   const profile=isOfficialEighteenTest?
    (h.raceProfile||EIGHTEEN_PACE_PROFILES[i]):
    isOfficialEightTest?EIGHT_PACE_PROFILES[i]:FOUR_PACE_PROFILES[i];
   const progress=h.distance/Math.max(1,activePlan.distance);
   const launch=THREE.MathUtils.clamp((h.distance-180)/540,0,1);
   const late=THREE.MathUtils.clamp((progress-profile.kickStart)/.24,0,1);
   let targetSpeed=profile.early+profile.kick*launch+
    ((i===3||i===7)?late*.22:0);
   if(isOfficialEighteenTest){
    const remaining=Math.max(0,activePlan.distance-h.distance);
    const progress18=h.distance/Math.max(1,activePlan.distance);
    const energy=h.energy??1;
    const tactical=tacticalRaceTarget(h,profile,tactics,activePlan.distance),closing=tactical.closing,fit=tactical.fit;
    targetSpeed=tactical.target;
    // Resilience across distances beyond the runner's inherited preference.
    targetSpeed+=((profile.distanceAbility??5)-5)*.15*balanceWeights.distance*(1-fit);
     // Stamina affects fatigue; acceleration supplies the closing burst.
     targetSpeed+=((profile.staminaAbility??5)-5)*.16*(1-energy)*(balanceWeights.stamina??1);
     targetSpeed+=((profile.accelerationAbility??5)-5)*.085*closing*energy*(balanceWeights.acceleration??1);
    // Changing going is a race condition; 良/5 has zero new effect.
    const wet=GOING_SEVERITY[raceGoingAtStart]??0;
    targetSpeed+=wet*(-.34+((profile.goingAbility??5)-5)*.085*balanceWeights.going);
    // Use unexaggerated course elevation. DISPLAY_RELIEF affects 3D only.
    const next=Math.min(activePlan.distance,h.distance+12);
    const previousDist=Math.max(0,h.distance-12);
    const uphill=THREE.MathUtils.clamp(
     (fieldCenterAt(activePlan,next).p.y-
      fieldCenterAt(activePlan,previousDist).p.y)/
     Math.max(1,next-previousDist)/DISPLAY_RELIEF,0,.045);
    targetSpeed+=((profile.hillAbility??5)-5)*uphill*6.5*balanceWeights.hill;
    // Seeded pace variations preserve the same deterministic 60Hz engine.
    // Early pace pressure varies with role; the end of the race can reverse it.
    if(raceFlowAtStart.mode==='varied'&&h.raceFlow){
     const early=1-THREE.MathUtils.smoothstep(progress18,.18,.65);
     const mid=THREE.MathUtils.clamp(1-Math.abs(progress18-.55)*4,0,1);
     const lateRun=THREE.MathUtils.smoothstep(progress18,
      Math.max(.50,1-570/activePlan.distance),
      Math.max(.68,1-170/activePlan.distance));
     const pressure=profile.role==='逃げ'||profile.role==='先行'?1:.5;
     targetSpeed+=h.raceFlow.early*early+h.raceFlow.middle*mid+
      h.raceFlow.late*lateRun;
    }
    // Settling and release now apply to every role, preserving the registered speed ability.
    const freeProgress=targetSpeed/cornerPathFactor(h.distance,h.lane);
    const blocked=previous.some(o=>o.idx!==h.idx&&!o.finished&&
     o.distance>h.distance&&o.distance-h.distance<16&&
     Math.abs(o.lane-h.lane)<2.15&&o.speed+.20<freeProgress);
    h.blockedFor=blocked?(h.blockedFor||0)+tick:
     Math.max(0,(h.blockedFor||0)-tick*1.6);
    if(blocked)h.trafficSeconds=(h.trafficSeconds||0)+tick;
   }
   // 4頭は承認済みの挙動を維持。8頭はより大きな馬群用の独立AI。
   const result=isOfficialEighteenTest?
    eighteenHorseSafeStep(h,previous,tick,targetSpeed):
    isOfficialEightTest?eightHorseSafeStep(h,previous,tick,targetSpeed):
    fourHorseSafeStep(h,previous,tick,targetSpeed);
   if(isOfficialEighteenTest){
    const travelled=Math.max(0,result.distance-h.distance);
    const oldWidth=fieldCenterAt(activePlan,h.distance).width;
    const newWidth=fieldCenterAt(activePlan,result.distance).width;
    const railFrameShift=(newWidth-oldWidth)*.5;
    const steeringDelta=result.lane-h.lane-railFrameShift;
    const midDistance=(h.distance+result.distance)/2,
     midLane=(h.lane+result.lane)/2;
    const forward=travelled*cornerPathFactor(midDistance,midLane);
    const physicalStep=Math.hypot(forward,steeringDelta);
    h.pathDistance=(h.pathDistance||0)+physicalStep;
    h.pathExtraMeters=h.pathDistance-result.distance;
    if(Math.abs(cornerDataAt(midDistance).kappa)>.0015)
     h.curveTravel=(h.curveTravel||0)+physicalStep;
    // Effort uses physical path speed rather than centreline progress.
    const earlyShare=Math.max(0,1-(h.distance/activePlan.distance)/.70);
    const composure=1-((profile.composureAbility??5)-5)*.06*balanceWeights.composure*earlyShare;
    const cost=tacticalEnergyCost({h,profile,context:tactics,snapshot:previous,distance:activePlan.distance,physicalStep,forward,tick,composure});
    // Exhausted horses continue to accumulate fatigue instead of being
    // protected forever by the previous artificial 2% reserve floor.
    const nextEnergy=(h.energy??1)-cost;
    h.fatigueDebt=Math.min(.30,(h.fatigueDebt??0)+Math.max(0,-nextEnergy));
    h.energy=THREE.MathUtils.clamp(nextEnergy,0,1);
   }
   // Compare the old and new widths BEFORE committing the new distance.
   // A shift of the lane coordinate origin is not a real steering motion.
   const lateralVelocity=(result.lane-h.lane-
    (isOfficialEighteenTest?
     (fieldCenterAt(activePlan,result.distance).width-
      fieldCenterAt(activePlan,h.distance).width)*.5:0))/tick;
   h.distance=result.distance;h.speed=result.speed;
   if(isOfficialEighteenTest){
    // Dampen one-frame steering reversals in the 3D horse orientation;
    // actual race position and collision geometry remain unchanged.
    h.smoothedSideSpeed=THREE.MathUtils.lerp(
     h.smoothedSideSpeed??0,lateralVelocity,Math.min(1,tick*6));
    h.sideSpeed=h.smoothedSideSpeed;
   }else h.sideSpeed=lateralVelocity;
   h.lane=result.lane;h.targetLane=result.lane;
   // 現在位置からおおよそのレーンを表示。目標は常に最内0。
   const widthNow=fieldCenterAt(activePlan,h.distance).width;
   const currentSlot=THREE.MathUtils.clamp(Math.round(
    (fourHorseInnerLane(widthNow)-h.lane)/PAIR_LANE_SPACING),0,3);
   h.slot=Math.min(h.slot,currentSlot);
  }
  if(isOfficialEighteenTest&&h.last600StartTime===null){
   const marker=activePlan.distance-600;
   if(h.prevDistance<marker&&h.distance>=marker){
    const ratio=THREE.MathUtils.clamp(
     (marker-h.prevDistance)/Math.max(1e-9,h.distance-h.prevDistance),0,1);
    h.last600StartTime=raceElapsed-tick+ratio*tick;
   }
  }
  if(h.distance>=activePlan.distance){
   h.finished=true;
   // 18-horse mode: resolve crossing time INSIDE the current 1/60s tick.
   // The movement/AI step already clamps distance to the goal; the
   // unclamped crossing displacement is h.speed*tick.
   if(isOfficialEighteenTest){
    const remaining=Math.max(0,activePlan.distance-h.prevDistance);
    const travelThisTick=Math.max(1e-9,h.speed*tick);
    const fraction=THREE.MathUtils.clamp(remaining/travelThisTick,0,1);
    h.finishTime=raceElapsed-tick+fraction*tick;
   }else{
    h.finishTime=raceElapsed;
   }
   h.postDistance=0;
   raceFinished.push(h.number);
  }
 }
 if(isOfficialEighteenTest)captureRaceAnalysis();
}
function baseForRegisteredHorse(id){
 if(id<18)return EIGHTEEN_PACE_PROFILES[id];
 const b=EIGHTEEN_PACE_PROFILES[id%18];
 return {...b,early:b.early+((id*7)%9-4)*.013,
  accel:b.accel+((id*11)%7-3)*.022,
  preferredDistance:1400+(id*5%9)*250};
}
function defaultHorseAbility(index){
 return {speed:5,stamina:5,acceleration:5,course:5,
  distance:5,composure:5,traffic:5,going:5,hill:5,start:5,startRisk:1,
  role:baseForRegisteredHorse(index).role,
  preferredDistance:baseForRegisteredHorse(index).preferredDistance};
}
function effectiveEighteenProfile(index,overrideAbility=null){
 // Registered ratings are the sole intrinsic performance inputs.
 // The old base profile supplies only visible defaults (role and preferred distance).
 const identity=horseIdentityBySlot[index]??index;
 const b=baseForRegisteredHorse(identity),
  v=overrideAbility||horseAbilities[identity]||defaultHorseAbility(identity);
 const role=v.role,modified=role!==b.role;
 const customized=modified||HORSE_ABILITY_KEYS.some(key=>v[key]!==5);
 const kickByRole={逃げ:.18,先行:.18,中団:.31,差し:.52,追込:.76};
 const timingByRole={逃げ:.72,先行:.72,中団:.72,差し:.29,追込:.37};
 return {identity,role,customized,baseEarly:16,finishStrength:1,
  courseBonus:(v.course-5)*.055*balanceWeights.course,
  preferredDistance:v.preferredDistance??b.preferredDistance,
  baseAccel:3.26,
  accelerationAbility:v.acceleration,
  staminaAbility:v.stamina,
  distanceAbility:v.distance,distanceWeight:balanceWeights.distance,
  composureAbility:v.composure,
  trafficAbility:v.traffic,
  goingAbility:v.going,
  hillAbility:v.hill,
  startAbility:v.start,
   startRisk:v.startRisk??1,
  early:16+(v.speed-5)*.14*balanceWeights.speed,
  accel:3.26*(1+(v.acceleration-5)*.09*balanceWeights.acceleration),
  endurance:THREE.MathUtils.clamp(1+(v.stamina-5)*.09*balanceWeights.stamina,.60,1.45),
  kick:kickByRole[role],
  kickStart:timingByRole[role]};
}
function validFlowSeed(v){
 return THREE.MathUtils.clamp(Number.isFinite(Number(v))?
  Math.floor(Number(v)):1,1,999999);
}
function flowHash(seed,id,salt){
 let x=(seed^Math.imul(id+37,2654435761)^Math.imul(salt+1,2246822519))>>>0;
 x^=x>>>16;x=Math.imul(x,0x7feb352d);
 x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
 return (x>>>0)/4294967296;
}
function startRiskProbability(level){
 const n=Number.isFinite(level)?Math.max(1,Math.min(10,Math.round(level))):1;
 return [0,0,.02,.04,.06,.10,.15,.22,.32,.45,.60][n];
}
function sampleStartDelay(level,seed,id,startAbility=5,kind='varied'){
  const probability=startRiskProbability(level);
  const enhanced=kind==='real'||kind==='chaos';
  const ability=THREE.MathUtils.clamp(startAbility,1,10);
  const normal=enhanced?Math.max(.025,.13-(ability-5)*.016+
   (flowHash(seed,id,33)-.5)*(kind==='chaos'?.23:.12)):0;
  const late=probability&&flowHash(seed,id,31)<probability?
   .25+1.25*flowHash(seed,id,32):0;
  return Math.ceil((normal+late)*60-1e-9)/60;
 }
 function runnerFlow(seed,id,kind='varied'){
 const scale=kind==='chaos'?1.80:kind==='real'?.85:1;
 const enhanced=kind==='real'||kind==='chaos';
 return {early:(flowHash(seed,id,1)-.5)*.46*scale,
  middle:(flowHash(seed,id,2)-.5)*.28*scale,
  late:(flowHash(seed,id,3)-.5)*.62*scale,
  trafficPatience:(flowHash(seed,id,4)-.5)*.26*scale,
  form:enhanced?(flowHash(seed,id,5)-.5)*.48*scale:0,
  releaseShift:enhanced?(flowHash(seed,id,6)-.5)*180*scale:0,
  efficiency:enhanced?1+(flowHash(seed,id,7)-.5)*.16*scale:1};
}
function makeRaceFlow(kind,seed,pace='auto'){
 const mode=kind==='standard'?'standard':'varied';
 return {mode,kind,seed:validFlowSeed(seed),pace,tempo:mode==='varied'?
  (flowHash(seed,0,21)-.5)*(kind==='chaos'?1.10:kind==='real'?.76:.30):0};
}
 return {route,capacity,count:OFFICIAL_TEST_COUNT,spacing,profile:eighteenCornerProfile,horses:raceHorses,
  get elapsed(){return raceElapsed},get finished(){return raceFinished.length===OFFICIAL_TEST_COUNT},
  step(){stepOfficialPair(TICK);return raceFinished.length===OFFICIAL_TEST_COUNT},
  position(h){return racePosition(route,h.distance+(h.postDistance||0),h.lane)},
  result(){return [...raceHorses].sort((a,b)=>(a.finishTime??Infinity)-(b.finishTime??Infinity)||b.distance-a.distance||a.idx-b.idx).map(h=>({number:h.number,name:h.name,time:h.finishTime,energy:h.energy,passes:h.passAttempts,traffic:h.trafficSeconds??0}))}
 };
}
