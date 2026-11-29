import test from 'node:test';
import assert from 'node:assert/strict';
import {readRegistry,updateRegistry,REGISTRY_BACKUP_KEY} from '../race-horse-registry.mjs';
import {LIBRARY_KEY as K,readTokyoEntrants} from '../nakayama-tokyo-session.mjs';
const make=(entries=[])=>{const m=new Map(entries);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const base={version:1,nextId:25,lineup:Array.from({length:18},(_,i)=>17-i),horses:Array.from({length:25},(_,id)=>({id,name:'馬'+id,ability:{speed:5},appearance:{coat:'bay',custom:'keep'},other:'keep'})),extra:{keep:true}};
test('existing reserve edit preserves gate order, appearance and unrelated records',()=>{
 const db=make([[K,JSON.stringify(base)]]),a=readRegistry(db),z=updateRegistry(db,a,{id:20,name:'変更馬',ability:{speed:9,startRisk:2,role:'逃げ',preferredDistance:2500}});
 assert.deepEqual(z.data.lineup,base.lineup);assert.deepEqual(z.data.horses[0],base.horses[0]);assert.deepEqual(z.data.horses[20].appearance,base.horses[20].appearance);assert.equal(z.data.horses[20].ability.speed,9);assert.equal(z.data.horses[20].ability.startRisk,2);assert.equal(readTokyoEntrants(db,16,[20]).ratings[0].name,'変更馬');assert.equal(JSON.parse(db.getItem(REGISTRY_BACKUP_KEY)).raw,a.raw);
});
test('new horse remains reserve and receives stable ID',()=>{
 const db=make([[K,JSON.stringify(base)]]),z=updateRegistry(db,readRegistry(db),{name:'新馬',ability:{speed:10}});
 assert.equal(z.id,25);assert.equal(z.data.nextId,26);assert.equal(z.data.horses.length,26);assert.deepEqual(z.data.lineup,base.lineup);
});
test('migration preserves old names and v1 abilities',()=>{
 const db=make([['race-lab-design01-18-abilities-v1',JSON.stringify({version:1,horses:[{speed:80,role:'差し'}]})],['race-lab-official-design01-18-runner-names-v1',JSON.stringify(['旧馬'])]]);
 const a=readRegistry(db);assert.equal(a.data.horses[0].name,'旧馬');assert.equal(a.data.horses[0].ability.speed,8);
 updateRegistry(db,a,{id:1,name:'新名',ability:{speed:7}});assert.equal(readRegistry(db).data.horses[0].ability.speed,8);
});
test('stale snapshots, corrupt data and quota failures are rejected',()=>{
 const db=make([[K,JSON.stringify(base)]]),a=readRegistry(db);db.setItem(K,'{}');
 assert.throws(()=>updateRegistry(db,a,{id:0,name:'x',ability:{}}));assert.throws(()=>readRegistry(db));assert.equal(db.getItem(K),'{}');
 const db2=make([[K,JSON.stringify(base)]]),a2=readRegistry(db2);db2.setItem=()=>{throw Error('quota')};
 assert.throws(()=>updateRegistry(db2,a2,{id:0,name:'x',ability:{}}));assert.equal(db2.getItem(K),a2.raw);
});
