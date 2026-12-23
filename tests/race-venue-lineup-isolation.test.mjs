import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadNakayamaLineup,saveNakayamaLineup,NAKAYAMA_LINEUP_KEY,LIBRARY_KEY} from '../nakayama-tokyo-session.mjs';
const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
const keySource=html.match(/^const lineupKey=.*;$/m)?.[0];
assert.ok(keySource,'actual venue storage-key declaration');
const keyFor=venue=>new Function('venue','isOtherVenue',keySource+';return lineupKey;')(venue,venue!=='nakayama')??NAKAYAMA_LINEUP_KEY;
const names=['nakayama','hanshin','kyoto'];
const values=[[0,1,2,3,4,5,6,7],[7,6,5,4,3,2,1,0],[8,9,10,11,12,13,14,15]];
function handler(id){
 const opener="$('"+id+"').onclick=";
 const start=html.indexOf(opener),end=html.indexOf('\n};',start);
 assert.ok(start>=0&&end>start,'actual button handler '+id);
 const s=html.slice(start,end+3);
 assert.doesNotThrow(()=>new Function('$',s));return s;
}
function run(venue,button,{allowed=true,elapsed=0,fail=false,next=Array.from({length:8},(_,i)=>i+16)}={}){
 const entries=new Map([[LIBRARY_KEY,JSON.stringify({version:1,lineup:Array.from({length:18},(_,i)=>i),horses:Array.from({length:24},(_,id)=>({id,name:'試験馬'+id,ability:{speed:5}}))})],['race-lab-test-settings','untouched']]);
 const ops=[];let resets=0,confirmCalls=0;
 const storage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('synthetic failure');ops.push(['set',k]);entries.set(k,v)},removeItem:k=>{if(fail)throw Error('synthetic failure');ops.push(['remove',k]);entries.delete(k)}};
 for(let i=0;i<names.length;i++)entries.set(keyFor(names[i]),JSON.stringify({version:1,identities:values[i]}));
 const before=Object.fromEntries(entries),dom={applyLineup:{},defaultLineup:{},lineupStatus:{textContent:''}};
 const key=keyFor(venue),lineup=loadNakayamaLineup(storage,key);
 assert.deepEqual(lineup,values[names.indexOf(venue)]);
 const exec=new Function('venue','isOtherVenue','localStorage','loadNakayamaLineup','saveNakayamaLineup','$','reset','elapsed','confirm','venueName','lineupDraft','multiRace',
   keySource+';let lineupSelection=loadNakayamaLineup(localStorage,lineupKey);'+handler(button)+
   "\n$('"+button+"').onclick();return lineupSelection;");
 const selection=exec(venue,venue!=='nakayama',storage,loadNakayamaLineup,saveNakayamaLineup,id=>dom[id],()=>{resets++},elapsed,()=>{confirmCalls++;return allowed},venue,next,{});
 return {before,after:Object.fromEntries(entries),selection,ops,resets,confirmCalls,status:dom.lineupStatus.textContent,reopened:loadNakayamaLineup(storage,key)};
}
test('the actual preview keeps three separate venue keys',()=>{
 assert.deepEqual(names.map(keyFor),['race-lab-nakayama-lineup-v1','race-lab-hanshin-lineup-v1','race-lab-kyoto-lineup-v1']);
});
for(const venue of names){
 test(venue+' reset affects only its own saved lineup and survives reopening',()=>{
  const q=run(venue,'defaultLineup');const key=keyFor(venue);
  assert.deepEqual(q.ops,[['remove',key]]);
  assert.equal(q.resets,1);assert.equal(q.selection,null);assert.equal(q.reopened,null);
  const expected={...q.before};delete expected[key];assert.deepEqual(q.after,expected);
 });
 test(venue+' save changes its own lineup only',()=>{
  const q=run(venue,'applyLineup'),key=keyFor(venue);
  assert.deepEqual(q.ops,[['set',key]]);assert.equal(q.resets,1);
  assert.deepEqual(q.reopened,q.selection);assert.deepEqual(q.after,{...q.before,[key]:JSON.stringify({version:1,identities:q.selection})});
 });
 for(const button of ['applyLineup','defaultLineup']){
  test(venue+' '+button+' cancel or storage failure preserves every saved value',()=>{
   const cancel=run(venue,button,{elapsed:1,allowed:false});assert.deepEqual(cancel.before,cancel.after);assert.equal(cancel.resets,0);assert.equal(cancel.confirmCalls,1);assert.deepEqual(cancel.ops,[]);
   const failed=run(venue,button,{fail:true});assert.deepEqual(failed.before,failed.after);assert.deepEqual(failed.selection,values[names.indexOf(venue)]);assert.equal(failed.resets,0);assert.match(failed.status,/保存できませんでした/);
  });
 }
}
