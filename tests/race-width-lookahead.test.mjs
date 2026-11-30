import test from 'node:test';
import assert from 'node:assert/strict';
import {passingOuterLimit} from '../race-motion-core.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
test('passing corridor uses minimum sampled width for 60m ahead',()=>{
 const plan={distance:100};
 assert.equal(passingOuterLimit(plan,()=>({width:30}),0,30),-13);
 assert.equal(passingOuterLimit(plan,(_,d)=>({width:30-d/10}),0,30),-7);
 assert.equal(passingOuterLimit(plan,(_,d)=>({width:30+d/10}),0,30),-13);
 assert.equal(passingOuterLimit(plan,(_,d)=>{assert.ok(d<=100);return {width:30-(d-90)/10}},90,30),-12);
});
for(const [rail,distance,count] of [['A',2000,18],['B',2200,18],['C',2000,18],['C',3200,14]])test('width lookahead heavy field '+rail+distance,()=>{
 const opt={...auditOptions(rail,distance,731),count,pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))};
 const q=auditNakayamaRace(opt);assert.ok(q.finished);assert.equal(q.done,count);for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(q[k],0,k);
});
