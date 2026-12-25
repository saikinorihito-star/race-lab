import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkCard,checkFeed,resolveCard,canRun,ratingKey,turfLibrary} from '../race-turf-cards.mjs';
import {LIBRARY_KEY} from '../nakayama-tokyo-session.mjs';
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {createHanshinRace} from '../hanshin-race-engine.mjs';
import {extensionSlabs} from '../jss50-race-gate.mjs';
const feed=JSON.parse(readFileSync(new URL('../race-turf-cards.json',import.meta.url)));
const cards=checkFeed(feed);
const first=cards[0];
const empty={getItem:()=>null};
test('only supported JRA turf graded draws, no duplicate or misaligned records',()=>{
 for(const edit of [{surface:'ダート'},{grade:'J・G1'},{grade:'L'},{venue:'hanshin'},{source:'https://example.org'},{race:10},
  {entries:first.entries.slice(1)},{entries:[[8,1,'馬'],[2,2,'馬二']]},{entries:[[1,1,'同名'],[2,2,'同名']]},
  {entries:[[1,1,'馬','未定'],[2,2,'馬二']]}])assert.throws(()=>checkCard({...first,...edit}));
 assert.throws(()=>checkFeed({...feed,races:[first,first]}));
 assert.equal(checkCard({...first,grade:'G3'}).grade,'G3');
});
test('reuse by unique name, isolate edits and keep 18-slot manual lineup unchanged',()=>{
 const name=first.entries[0][2];
 const horses=Array.from({length:18},(_,id)=>({name:id===13?name:'試験'+id,id,ability:{speed:9}}));
 const raw=JSON.stringify({version:1,horses,lineup:horses.map(h=>h.id)});
 const storage={getItem:key=>key===LIBRARY_KEY?raw:null};
 const active=resolveCard(first,storage);
 assert.equal(active.runners[0].id,13);assert.equal(active.runners[0].ability.speed,9);
 assert.equal(active.runners[1].ability.speed,5);
 assert.equal(new Set(turfLibrary(active).lineup).size,18);
 assert.equal(resolveCard(first,{getItem:k=>k===ratingKey(first,name)?'{"speed":6}':storage.getItem(k)}).runners[0].ability.speed,6);
 assert.equal(storage.getItem(LIBRARY_KEY),raw);
});
for(const card of cards.concat([{...first,entries:first.entries.map((e,i)=>i===0?[...e,'取消']:i===9?[...e,'除外']:e)}])){
 test(card.name+' '+card.entries.filter(e=>!e[3]).length+' runners, actual stalls through seek and finish',async()=>{
  await canRun(card);
  const {runners,simRail}=resolveCard(card,empty),numbers=runners.map(h=>h.number);
  const create=card.venue==='hanshin'?createHanshinRace:createNakayamaRace;
  const settings={distance:Number(card.course),rail:simRail,count:runners.length,
   cardSlots:card.entries.length,cardNumbers:numbers,seekCache:true,
   ratings:runners.map(h=>({...h.ability,name:h.name})),identities:runners.map(h=>h.id)};
  const race=create(settings);
  assert.deepEqual(race.horses.map(h=>h.number),numbers);
  for(let i=1;i<runners.length;i++)
   assert.ok(Math.abs(race.horses[i-1].startLane-race.horses[i].startLane-(numbers[i]-numbers[i-1])*race.spacing)<1e-6);
  for(let t=0;t<900;t++)race.step();
  assert.ok(race.restoreForSeek(3));
  for(let t=0;t<18000&&!race.finished;t++)race.step();
  assert.equal(race.finished,true);
  assert.deepEqual(race.result().sort((a,b)=>a.number-b.number).map(h=>[h.number,h.name]),runners.map(h=>[h.number,h.name]));
  assert.throws(()=>create({...settings,cardNumbers:numbers.map(()=>1)}));
 });
}
test('gates cover every draw from 8 to 18',()=>{
 for(let n=8;n<=18;n++)assert.ok(extensionSlabs(n).length);
});
