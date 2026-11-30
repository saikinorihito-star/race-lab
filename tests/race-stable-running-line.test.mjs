import test from 'node:test';
import assert from 'node:assert/strict';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {makeRoute,routeAt} from '../nakayama-course.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
const keys=['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'];
for(const [rail,distance,count,maxReversals,maxSide,maxBeforeStraightOut] of [['A',1800,16,9,94.25,31.73],['B',2500,14,14,138.91,59.43],['C',1600,16,10,116.51,29.88]])test('stable running line '+rail+distance,()=>{
 const ratings=Array.from({length:count},(_,i)=>({role:['逃げ','先行','差し','追込'][i%4],preferredDistance:distance,speed:3+i%5,stamina:5+i%4,traffic:i%2?1:10,startRisk:1}));
 const opt={rail,distance,count,seed:47,mode:'real',ratings},r=createNakayamaRace(opt),route=makeRoute(distance,rail);
 let ticks=0,side=0,reversals=0,beforeStraightOut=0;const signs=[];
 while(!r.finished&&ticks<32000){
  const old=r.horses.map(h=>[h.distance,h.lane,h.finished]);r.step();ticks++;
  r.horses.forEach((h,i)=>{const [d,l,f]=old[i];if(f||d<310)return;const delta=h.lane-l-(routeAt(route,h.distance).width-routeAt(route,d).width)*.5;side+=Math.abs(delta);if(d<distance-310)beforeStraightOut+=Math.max(0,-delta);if(Math.abs(delta)>.005){const sign=Math.sign(delta);if(signs[i]&&signs[i]!==sign)reversals++;signs[i]=sign;}});
 }
 assert.ok(r.finished);assert.ok(reversals<=maxReversals);assert.ok(side<=maxSide);assert.ok(beforeStraightOut<=maxBeforeStraightOut);assert.equal(r.passSummary().untracked,0);
 const q=auditNakayamaRace(opt);assert.ok(q.finished);assert.equal(q.done,count);for(const k of keys)assert.equal(q[k],0,k);
});
