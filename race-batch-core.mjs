// Independent analysis sessions. Never mutate the live race or saved registry.
import {createKyotoRace} from './kyoto-race-engine.mjs?v=2';
import {createHanshinRace} from './hanshin-race-engine.mjs?v=1';
import {createNakayamaRace} from './nakayama-race-engine.mjs?v=25';
import {sharedSafeStep,sharedRaceTick} from './race-motion-core.mjs?v=11';
import {EIGHTEEN_PACE_PROFILES,effectiveHorseProfile,makeRaceFlow,sampleStartDelay,runnerFlow,validFlowSeed} from './race-runner-profile.mjs?v=1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const THREE={MathUtils:{clamp,lerp,smoothstep}};
export const TICK=1/60;
export function batchSeed(base,index,mode){return mode==='standard'?validFlowSeed(base):1+(validFlowSeed(base)-1+index)%999999}
export function createTokyoBatchRace(config,seed){
 const {distance,ratings,identities,weights,geometry,mode,pace,going}=config;
 const {step,field,corners,displayRelief,startLanes}=geometry;
 const activePlan={distance},OFFICIAL_TEST_COUNT=18,raceFinished=[];
 const raceFlowAtStart=makeRaceFlow(mode,seed,pace),raceGoingAtStart=going,balanceWeights=weights;
 const fieldCenterAt=(_,d)=>{const x=clamp(d/step,0,field.length-1),i=Math.floor(x),j=Math.min(i+1,field.length-1),u=x-i;return {width:lerp(field[i][0],field[j][0],u),p:{y:lerp(field[i][1],field[j][1],u)}}};
 const cornerDataAt=d=>{const x=clamp(d/5,0,corners.length-1),i=Math.floor(x),j=Math.min(i+1,corners.length-1),u=x-i;return {kappa:lerp(corners[i].kappa,corners[j].kappa,u),referenceLane:lerp(corners[i].referenceLane,corners[j].referenceLane,u)}};
 const cornerPathFactor=(d,lane)=>{const q=cornerDataAt(d);return clamp(1+q.kappa*(q.referenceLane-lane)*smoothstep(d,12,75),.80,1.30)};
 const cornerPacePenalty=(d,p)=>clamp(Math.abs(cornerDataAt(d).kappa)*145,0,1.50)*(.25-.11*clamp(p?.courseBonus??0,-.45,.45));
 const fourHorseInnerLane=w=>w/2-2.8;
 const raceHorses=ratings.map((r,i)=>{const profile=effectiveHorseProfile(identities[i],r,weights),lane=startLanes[i];return {idx:i,number:i+1,name:r.name,slot:i,distance:0,postDistance:0,speed:0,finished:false,finishTime:null,lane,startLane:lane,prevLane:lane,prevDistance:0,prevPostDistance:0,targetLane:lane,sideSpeed:0,smoothedSideSpeed:0,role:profile.role,raceProfile:profile,energy:1,fatigueDebt:0,blockedFor:0,trafficSeconds:0,passGoal:null,passUntil:0,passCooldown:0,passAttempts:0,passOpponentIdx:null,outsideHoldUntil:0,outsideHoldMax:0,failedPassOpponentIdx:null,failedPassRetryDistance:0,pathDistance:0,pathExtraMeters:0,curveTravel:0,insidePassAttempts:0,outsidePassAttempts:0,last600StartTime:null,startDelay:sampleStartDelay(profile.startRisk,raceFlowAtStart.mode==='varied'?raceFlowAtStart.seed:1,identities[i],profile.startAbility,raceFlowAtStart.kind),raceFlow:raceFlowAtStart.mode==='varied'?runnerFlow(raceFlowAtStart.seed,identities[i],raceFlowAtStart.kind):null}});
 let raceElapsed=0;
 const eighteenHorseSafeStep=(h,snapshot,dt,targetSpeed)=>sharedSafeStep(h,snapshot,dt,targetSpeed,{THREE,activePlan,fieldCenterAt,fourHorseInnerLane,cornerPacePenalty,cornerPathFactor,cornerDataAt,EIGHTEEN_PACE_PROFILES,balanceWeights,raceFlowAtStart,FOUR_INWARD_RATE:4.4,FOUR_MAX_LATERAL_PER_FORWARD:.30,EIGHTEEN_SPACING_FROM:300,EIGHTEEN_MIN_ROLL_BASE:10.4,passDiagnostics:config.passDiagnostics,finalStraightLength:525.9});
 return {get finished(){return raceFinished.length===18},step(){sharedRaceTick(TICK,{THREE,activePlan,raceFinished,OFFICIAL_TEST_COUNT,raceHorses,isOfficialEighteenTest:true,isOfficialMultiTest:true,isOfficialEightTest:false,raceFlowAtStart,raceGoingAtStart,GOING_SEVERITY:{good:0,slightlyHeavy:.3,heavy:.7,bad:1},DISPLAY_RELIEF:displayRelief,EIGHTEEN_PACE_PROFILES,balanceWeights,fieldCenterAt,cornerPathFactor,cornerDataAt,fourHorseInnerLane,PAIR_LANE_SPACING:3.35,eighteenHorseSafeStep,captureRaceAnalysis:()=>{},raceElapsed,setElapsed:v=>{raceElapsed=v}})},result(){return [...raceHorses].sort((a,b)=>a.finishTime-b.finishTime||a.number-b.number).map(h=>({number:h.number,name:h.name,time:h.finishTime,traffic:h.trafficSeconds??0,passes:h.passAttempts??0}))}};
}
export function createBatchTotals(config){
 if(!Array.isArray(config.ratings)||config.ratings.length<2||config.ratings.length>18)throw Error('出走馬の設定が不正です');
 return {completed:0,winningTimeSum:0,passDiagnostics:{},rows:config.ratings.map((h,i)=>({number:i+1,name:String(h.name),role:['逃げ','先行','中団','差し','追込'].includes(h.role)?h.role:'未設定',wins:0,top3:0,rankSum:0,timeSum:0,trafficSum:0,passSum:0,trafficSamples:0,passSamples:0}))};
}
export const PASS_DIAGNOSTIC_KEYS=['evaluations','chosen','noChoice','viable','innerCorridor','crossingSafety','trackLimit','futureSafety','noBlocker','lowBenefit','outsidePolicy'];
export function addBatchResult(totals,ordered,diagnostics={}){
 if(ordered.length!==totals.rows.length||new Set(ordered.map(h=>h.number)).size!==ordered.length||ordered.some((h,i)=>!Number.isInteger(h.number)||!totals.rows[h.number-1]||!Number.isFinite(h.time)||h.time<=0||(i>0&&h.time<ordered[i-1].time)))throw Error('着順・完走タイムの異常');
 for(let i=0;i<ordered.length;i++){const h=ordered[i],r=totals.rows[h.number-1];r.wins+=i===0?1:0;r.top3+=i<3?1:0;r.rankSum+=i+1;r.timeSum+=h.time;if(Number.isFinite(h.traffic)&&h.traffic>=0){r.trafficSum+=h.traffic;r.trafficSamples++}if(Number.isInteger(h.passes)&&h.passes>=0){r.passSum+=h.passes;r.passSamples++}}
 for(const key of PASS_DIAGNOSTIC_KEYS){const value=diagnostics[key];if(Number.isSafeInteger(value)&&value>=0)totals.passDiagnostics[key]=(totals.passDiagnostics[key]||0)+value}
 totals.completed++;totals.winningTimeSum+=ordered[0].time;
}
export function summarizeBatch(t){
 const n=t.completed;if(!n)return {completed:0,rows:[],roles:[],averageWinningTime:null};
 const groups=new Map();
 for(const r of t.rows){
  const g=groups.get(r.role)||{role:r.role,horseStarts:0,wins:0,top3:0,rankSum:0,trafficSum:0,trafficSamples:0,passSum:0,passSamples:0};
  g.horseStarts+=n;
  for(const key of ['wins','top3','rankSum','trafficSum','trafficSamples','passSum','passSamples'])g[key]+=r[key];
  groups.set(r.role,g);
 }
 const means=r=>({averageTraffic:r.trafficSamples?r.trafficSum/r.trafficSamples:null,averagePassAttempts:r.passSamples?r.passSum/r.passSamples:null});
 const roles=[...groups.values()].map(g=>({...g,winRate:g.wins/g.horseStarts*100,top3Rate:g.top3/g.horseStarts*100,averageRank:g.rankSum/g.horseStarts,...means(g)})).sort((a,b)=>['逃げ','先行','中団','差し','追込','未設定'].indexOf(a.role)-['逃げ','先行','中団','差し','追込','未設定'].indexOf(b.role));
 return {completed:n,passDiagnostics:{...t.passDiagnostics},averageWinningTime:t.winningTimeSum/n,roles,rows:t.rows.map(r=>({...r,winRate:r.wins/n*100,top3Rate:r.top3/n*100,averageRank:r.rankSum/n,averageTime:r.timeSum/n,...means(r)})).sort((a,b)=>b.wins-a.wins||a.averageRank-b.averageRank||a.number-b.number)};
}
export function runBatchRace(config,seed,passDiagnostics=null){
 const r=config.venue==='tokyo'?createTokyoBatchRace({...config,passDiagnostics},seed):(config.venue==='kyoto'?createKyotoRace:config.venue==='hanshin'?createHanshinRace:createNakayamaRace)({...config,seed,passDiagnostics});
 let ticks=0;while(!r.finished&&ticks<36000){r.step();ticks++}
 if(!r.finished)throw Error('制限tick内に全頭完走しませんでした');
 return r.result();
}
