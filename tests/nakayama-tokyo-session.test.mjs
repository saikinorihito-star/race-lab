import test from 'node:test';
import assert from 'node:assert/strict';
import {readTokyoEntrants,readTokyoSettings,nextRaceSeed,LIBRARY_KEY,SETTINGS_KEY} from '../nakayama-tokyo-session.mjs';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
const storage=values=>({getItem:k=>values[k]??null,setItem(){throw Error('read-only bridge must not write')}});
test('Tokyo lineup, names, abilities and high stable IDs are shared without rewriting',()=>{
 const ids=Array.from({length:18},(_,i)=>500+i).reverse();
 const payload={version:1,heroes:[],lineup:ids,horses:ids.map((id,i)=>({id,name:'登録馬'+id,ability:{speed:i%10+1,stamina:8,startRisk:3,role:'差し',preferredDistance:2500}}))};
 const raw=JSON.stringify(payload),db=storage({[LIBRARY_KEY]:raw,'race-lab-18-ability-balance-v1':JSON.stringify({version:1,weights:{speed:.75}})});
 for(const count of [10,13,16,18]){
  const e=readTokyoEntrants(db,count);assert.deepEqual(e.identities,ids.slice(0,count));assert.equal(e.ratings.length,count);assert.equal(e.ratings[0].name,'登録馬'+ids[0]);assert.equal(e.ratings[0].stamina,8);assert.equal(e.ratings[0].role,'差し');assert.equal(e.weights.speed,.75);assert.equal(e.registered,true);
 }
 const e=readTokyoEntrants(db,16),r=createNakayamaRace({rail:'A',distance:2500,count:16,mode:'varied',...e});assert.equal(r.horses[0].name,e.ratings[0].name);assert.equal(r.horses[0].raceProfile.identity,ids[0]);assert.equal(r.horses[0].raceProfile.staminaAbility,8);assert.equal(db.getItem(LIBRARY_KEY),raw);
});
test('malformed stored data uses default ratings; settings and seed are bounded',()=>{
 const db=storage({[LIBRARY_KEY]:'{invalid',[SETTINGS_KEY]:JSON.stringify({flowMode:'real',paceMode:'high',going:'heavy',flowSeed:1000000,playback:1.5})});
 const e=readTokyoEntrants(db,16);assert.equal(e.identities.length,16);assert.equal(e.ratings[0].name,'試験馬1');assert.equal(e.weights.speed,1);
 assert.deepEqual(readTokyoSettings(db),{mode:'real',pace:'high',going:'heavy',seed:999999,playback:1.5});
 assert.equal(nextRaceSeed(1,()=>0),2);assert.equal(nextRaceSeed(2,()=>0),1);
});
for(const [rail,distance] of [['A',1800],['B',4000]])test('revised full gate works with Tokyo initial and mixed abilities '+rail+' '+distance,()=>{
 const count=16;
 for(const seed of [47,1,83,731]){
  const defaults={rail,distance,count,seed,...readTokyoEntrants(storage({}),count),mode:'real'};
  const mixed={...auditOptions(rail,distance,seed),count};
  if(seed===731)Object.assign(mixed,{pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,role:['逃げ','先行','中団','差し','追込'][i%5]}))});
  for(const opt of [defaults,mixed]){const q=auditNakayamaRace(opt);assert.ok(q.finished);assert.equal(q.done,count);for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(q[k],0,rail+' '+distance+' '+seed+' '+k);}
 }
});
