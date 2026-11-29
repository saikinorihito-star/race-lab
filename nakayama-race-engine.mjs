// Numerical Nakayama race integration, independent of WebGL and Tokyo UI.
// Tokyo AI snapshot: blob 2c693310c07f460769013d8a7ca54fa323578307; reuse the approved 60Hz rules.
// The shared tactics module remains the same. Ratings are tuning values.
// Positive lateral lane always means toward the inner rail, on either turn.
import {makeRoute,routeAt,at,widthAt,curvatureAt,railSpec,DISTANCES} from './nakayama-course.mjs?v=7';
import {sharedSafeStep,sharedRaceTick} from './race-motion-core.mjs?v=1';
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
function eighteenHorseSafeStep(h,snapshot,dt,targetSpeed){return sharedSafeStep(h,snapshot,dt,targetSpeed,{THREE,activePlan,fieldCenterAt,fourHorseInnerLane,cornerPacePenalty,cornerPathFactor,cornerDataAt,EIGHTEEN_PACE_PROFILES,balanceWeights,raceFlowAtStart,FOUR_INWARD_RATE,FOUR_MAX_LATERAL_PER_FORWARD,EIGHTEEN_SPACING_FROM,EIGHTEEN_MIN_ROLL_BASE,launchAssist});}
function stepOfficialPair(tick){return sharedRaceTick(tick,{THREE,activePlan,raceFinished,OFFICIAL_TEST_COUNT,raceHorses,isOfficialEighteenTest,isOfficialMultiTest,isOfficialEightTest,raceFlowAtStart,raceGoingAtStart,GOING_SEVERITY,DISPLAY_RELIEF,EIGHTEEN_PACE_PROFILES,balanceWeights,fieldCenterAt,cornerPathFactor,cornerDataAt,fourHorseInnerLane,PAIR_LANE_SPACING,eighteenHorseSafeStep,captureRaceAnalysis,raceElapsed,setElapsed:value=>{raceElapsed=value},postFinishWidthCorrection:true});}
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
