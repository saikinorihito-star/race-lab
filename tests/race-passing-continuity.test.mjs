import test from 'node:test';
import assert from 'node:assert/strict';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
const keys=['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'];
for(const [rail,distance,count,seed,success] of [['A',2000,8,83,3],['A',1800,16,47,3],['B',2500,14,47,7],['C',1600,16,47,10]])test('passing continuity mixed abilities '+rail+distance,()=>{
 const ratings=Array.from({length:count},(_,i)=>({role:['逃げ','先行','差し','追込'][i%4],preferredDistance:distance,speed:3+i%5,stamina:5+i%4,traffic:i%2?1:10,startRisk:1}));
 const opt={rail,distance,count,seed,mode:'real',ratings};
 const r=createNakayamaRace(opt);let i=0;while(!r.finished&&i<32000){r.step();i++}
 assert.ok(r.finished);assert.equal(r.passSummary().success,success);
 const q=auditNakayamaRace(opt);assert.ok(q.finished);assert.equal(q.done,count);for(const k of keys)assert.equal(q[k],0,k);
});
for(const [rail,distance,count] of [['A',2000,18],['B',2200,18],['C',3200,14],['C',4000,16]])test('passing continuity heavy going high pace '+rail+distance,()=>{
 const opt={...auditOptions(rail,distance,731),count,pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))};
 const q=auditNakayamaRace(opt);assert.ok(q.finished);assert.equal(q.done,count);for(const k of keys)assert.equal(q[k],0,k);
});
