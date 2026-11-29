// Shared registered-horse abilities and deterministic race variation. No tuning changes.
const THREE={MathUtils:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))}};
export const HORSE_ABILITY_KEYS=['speed','stamina','acceleration','course','distance','composure','traffic','going','hill','start'];
export const HORSE_ROLE_OPTIONS=['逃げ','先行','中団','差し','追込'];
export const EIGHTEEN_PACE_PROFILES=Array.from({length:18},(_,idx)=>{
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
export function baseForRegisteredHorse(id){
 if(id<18)return EIGHTEEN_PACE_PROFILES[id];
 const b=EIGHTEEN_PACE_PROFILES[id%18];
 return {...b,early:b.early+((id*7)%9-4)*.013,
  accel:b.accel+((id*11)%7-3)*.022,
  preferredDistance:1400+(id*5%9)*250};
}
export function defaultHorseAbility(index){
 return {speed:5,stamina:5,acceleration:5,course:5,
  distance:5,composure:5,traffic:5,going:5,hill:5,start:5,startRisk:1,
  role:baseForRegisteredHorse(index).role,
  preferredDistance:baseForRegisteredHorse(index).preferredDistance};
}
export function normalizeHorseAbility(raw,index){
 const result=defaultHorseAbility(index);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
 for(const key of HORSE_ABILITY_KEYS){
  const val=raw[key];
  if(typeof val==='number'&&Number.isFinite(val))
   result[key]=THREE.MathUtils.clamp(Math.round(val),1,10);
 }
 if(typeof raw.startRisk==='number'&&Number.isFinite(raw.startRisk))
  result.startRisk=THREE.MathUtils.clamp(Math.round(raw.startRisk),1,10);
 if(HORSE_ROLE_OPTIONS.includes(raw.role))result.role=raw.role;
 if(typeof raw.preferredDistance==='number'&&Number.isFinite(raw.preferredDistance))
  result.preferredDistance=THREE.MathUtils.clamp(Math.round(raw.preferredDistance/50)*50,1000,4000);
 return result;
}
export function makeRaceFlow(kind,seed,pace='auto'){
 const mode=kind==='standard'?'standard':'varied';
 return {mode,kind,seed:validFlowSeed(seed),pace,tempo:mode==='varied'?
  (flowHash(seed,0,21)-.5)*(kind==='chaos'?1.10:kind==='real'?.76:.30):0};
}
export function nextRaceSeed(previous,random=Math.random){
 const old=validFlowSeed(previous),n=1+Math.floor(Math.max(0,Math.min(.999999999,random()))*999999);
 return n===old?old%999999+1:n;
}
export function validFlowSeed(v){
 return THREE.MathUtils.clamp(Number.isFinite(Number(v))?
  Math.floor(Number(v)):1,1,999999);
}
export function flowHash(seed,id,salt){
 let x=(seed^Math.imul(id+37,2654435761)^Math.imul(salt+1,2246822519))>>>0;
 x^=x>>>16;x=Math.imul(x,0x7feb352d);
 x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
 return (x>>>0)/4294967296;
}
export function startRiskProbability(level){
 const n=Number.isFinite(level)?Math.max(1,Math.min(10,Math.round(level))):1;
 return [0,0,.02,.04,.06,.10,.15,.22,.32,.45,.60][n];
}
export function runnerFlow(seed,id,kind='varied'){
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
export function sampleStartDelay(level,seed,id,startAbility=5,kind='varied'){
  const probability=startRiskProbability(level);
  const enhanced=kind==='real'||kind==='chaos';
  const ability=THREE.MathUtils.clamp(startAbility,1,10);
  const normal=enhanced?Math.max(.025,.13-(ability-5)*.016+
   (flowHash(seed,id,33)-.5)*(kind==='chaos'?.23:.12)):0;
  const late=probability&&flowHash(seed,id,31)<probability?
   .25+1.25*flowHash(seed,id,32):0;
  return Math.ceil((normal+late)*60-1e-9)/60;
 }
export function effectiveHorseProfile(identity,v,balanceWeights){
 // Registered ratings are the sole intrinsic performance inputs.
 // The old base profile supplies only visible defaults (role and preferred distance).
 const b=baseForRegisteredHorse(identity);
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
