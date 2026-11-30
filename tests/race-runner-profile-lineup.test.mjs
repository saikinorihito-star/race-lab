import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultHorseAbility,normalizeHorseAbility,effectiveHorseProfile,HORSE_ABILITY_KEYS,sampleStartDelay,runnerFlow,makeRaceFlow,nextRaceSeed} from '../race-runner-profile.mjs';
import {readTokyoEntrants,resolveLineup,swapLineupRunner,saveNakayamaLineup,loadNakayamaLineup,LIBRARY_KEY} from '../nakayama-tokyo-session.mjs';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
test('shared ability and race-flow entry points used by both viewers',()=>{
 for(const path of ['../tokyo-turf-a-elevation-rebuild.html','../nakayama-race-engine.mjs']){
  const s=readFileSync(new URL(path,import.meta.url),'utf8');assert.match(s,/race-runner-profile\.mjs\?v=1/);assert.match(s,/return effectiveHorseProfile\(/);assert.doesNotMatch(s,/function sampleStartDelay\(/);
 }
 const w=Object.fromEntries(HORSE_ABILITY_KEYS.map(k=>[k,1])),v=defaultHorseAbility(0);
 const p=effectiveHorseProfile(0,v,w);assert.equal(p.early,16);assert.equal(p.accel,3.26);
 assert.equal(normalizeHorseAbility({speed:99,preferredDistance:2476},0).preferredDistance,2500);
 assert.equal(sampleStartDelay(1,47,0,5,'standard'),0);
 assert.equal(nextRaceSeed(1,()=>0),2);
 assert.deepEqual(makeRaceFlow('real',47),makeRaceFlow('real',47));
 assert.deepEqual(runnerFlow(47,500,'real'),runnerFlow(47,500,'real'));
});
test('reserve runners, frame exchange, invalid IDs, eight field sizes and independent storage',()=>{
 const raw=JSON.stringify({version:1,lineup:Array.from({length:18},(_,i)=>i),horses:Array.from({length:24},(_,id)=>({id,name:'登録馬'+id,ability:{speed:1+id%10,role:'差し',preferredDistance:2500}}))});
 const map=new Map([[LIBRARY_KEY,raw]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 for(const count of [8,10,12,13,14,15,16,18]){
  const e=readTokyoEntrants(storage,count,[23,22,22,9999,21]);assert.equal(e.pool.length,24);assert.equal(e.identities.length,count);assert.equal(new Set(e.identities).size,count);assert.equal(e.ratings[0].name,'登録馬23');assert.equal(e.ratings[0].speed,4);
  const z=swapLineupRunner(e.identities,0,22);assert.equal(z[0],22);assert.equal(z[1],23);
  saveNakayamaLineup(storage,z);assert.deepEqual(loadNakayamaLineup(storage),z);assert.equal(map.get(LIBRARY_KEY),raw);
 }
 saveNakayamaLineup(storage,null);assert.equal(loadNakayamaLineup(storage),null);assert.equal(map.get(LIBRARY_KEY),raw);
 assert.deepEqual(resolveLineup([0,1,2],[2,2,99],3),[2,0,1]);
});
for(const [rail,distance,count,seed,mode,ticks] of [['A',1200,16,47,'real',4800],['A',2000,18,83,'chaos',7831],['B',2600,13,2,'standard',10053],['C',4000,16,47,'varied',16943]])test('rail-relative passing deterministic finish ticks '+rail+' '+distance+' '+mode,()=>{
 const e=readTokyoEntrants({getItem(){return null}},count),r=createNakayamaRace({rail,distance,count,seed,mode,...e});let i=0;
 while(!r.finished&&i<32000){r.step();i++}assert.ok(r.finished);assert.equal(i,ticks);
});
