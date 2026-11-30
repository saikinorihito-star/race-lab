import test from 'node:test';
import assert from 'node:assert/strict';
import {recordPassDecision,updatePassAudit,summarizePassAudit} from '../race-pass-audit.mjs';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
const make=()=>({idx:0,distance:100,passAttempts:0,finished:false});
const decide=(h,o,inside)=>{recordPassDecision(h,o,inside);h.passAttempts++};
test('confirmed inside and outside passes are counted once',()=>{
 for(const inside of [true,false]){
  const h=make(),o={idx:1,distance:104,finished:false};decide(h,o,inside);
  h.distance=110;o.distance=105;updatePassAudit(h,[h,o]);updatePassAudit(h,[h,o]);
  const a=summarizePassAudit([h]);assert.equal(a.success,1);assert.equal(a.rate,1);
  assert.equal(a.insideSuccess,Number(inside));assert.equal(a.outsideSuccess,Number(!inside));assert.equal(a.pending,0);
 }
});
test('unknown, superseded, expired and finished decisions remain distinct',()=>{
 const h=make(),o={idx:1,distance:104,finished:false};
 decide(h,null,true);decide(h,o,false);decide(h,o,false);
 h.distance=225;o.distance=226;updatePassAudit(h,[h,o]);
 o.distance=230;decide(h,o,true);h.finished=true;updatePassAudit(h,[h,o]);
 const a=summarizePassAudit([h]);assert.equal(a.attempts,4);assert.equal(a.untracked,1);assert.equal(a.unsuccessful,3);assert.equal(a.pending,0);assert.equal(a.rate,0);
 h.passAttempts=0;assert.equal(summarizePassAudit([h]).attempts,0);assert.equal(summarizePassAudit([h]).rate,null);
});
for(const [rail,distance,count,seed,ticks] of [['A',2000,8,47,7783],['A',2000,8,83,7873],['C',1600,16,47,6231]])test('passing continuity deterministic timing and outcome accounting '+rail+' '+seed,()=>{
 const ratings=Array.from({length:count},(_,i)=>({role:'先行',preferredDistance:distance,speed:5,stamina:5,acceleration:5,course:5,distance:5,composure:5,traffic:i%2?1:10,going:5,hill:5,start:5,startRisk:1}));
 const r=createNakayamaRace({rail,distance,count,seed,mode:'real',ratings});let i=0;while(!r.finished&&i<32000){r.step();i++}
 assert.ok(r.finished);assert.equal(i,ticks);const a=r.passSummary();assert.equal(a.attempts,a.success+a.unsuccessful+a.untracked+a.pending);assert.equal(a.pending,0);
});
