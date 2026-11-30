import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedSafeStep} from '../race-motion-core.mjs';
// All snapshots contain unique runner indices; queries of the same runner
// within a decision must use the same width. The audit must not modify motion.
test('passing decision diagnostics do not change motion',()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smoothstep=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
 const THREE={MathUtils:{clamp,smoothstep,lerp:(a,b,t)=>a+(b-a)*t}};
 const profile={role:'中団',trafficAbility:5,accel:3.26,baseAccel:3.26,startAbility:5};
 const h={idx:0,distance:400,lane:0,speed:13,raceProfile:profile,passGoal:null,passUntil:0,passCooldown:0,passOpponentIdx:null,blockedFor:2,passAttempts:0,insidePassAttempts:0,outsidePassAttempts:0};
 const others=[{idx:0,distance:400,lane:0,speed:13,finished:false},{idx:1,distance:407,lane:0,speed:12,finished:false}];
 const base={THREE,activePlan:{distance:2000},fieldCenterAt:()=>({width:30}),fourHorseInnerLane:w=>w/2-2.8,cornerPacePenalty:()=>0,cornerPathFactor:()=>1,cornerDataAt:()=>({kappa:0}),EIGHTEEN_PACE_PROFILES:[profile],balanceWeights:{traffic:1,start:1},raceFlowAtStart:{seed:47},FOUR_INWARD_RATE:4.4,FOUR_MAX_LATERAL_PER_FORWARD:.3,EIGHTEEN_SPACING_FROM:300,EIGHTEEN_MIN_ROLL_BASE:10.4};
 const a={...h},b={...h},diag={};
 assert.deepEqual(sharedSafeStep(a,others,1/60,17,base),sharedSafeStep(b,others,1/60,17,{...base,passDiagnostics:diag}));
 assert.deepEqual(a,b);assert.equal(diag.evaluations,1);assert.equal(diag.chosen,1);
});
