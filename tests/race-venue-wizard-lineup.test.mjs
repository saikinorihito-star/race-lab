import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {saveNakayamaLineup,loadNakayamaLineup,NAKAYAMA_LINEUP_KEY,LIBRARY_KEY} from '../nakayama-tokyo-session.mjs';
import * as n from '../nakayama-course.mjs';import * as h from '../hanshin-course.mjs';import * as k from '../kyoto-course.mjs';
const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
const keySource=html.match(/^const lineupKey=.*;$/m)?.[0];assert.ok(keySource);
const source=html.match(/canApply:(\(\)=>\{[^\n]+?\}),apply:(p=>\{[^\n]+?\}),afterAbilitySave:/);
assert.ok(source,'actual setup-wizard entry callbacks');
const venues=['nakayama','hanshin','kyoto'];const keys=venues.map(v=>new Function('venue','isOtherVenue',keySource+';return lineupKey;')(v,v!=='nakayama')??NAKAYAMA_LINEUP_KEY);
const initial=[0,1,2,3,4,5,6,7],ids=[23,22,21,20,19,18,17,16];
const execSource=[keySource,
"let lineupSelection=loadNakayamaLineup(localStorage,lineupKey),railChoice='A',route=null,rebuilt=0;",
"function rebuildRun(){rebuilt++}",
"const fields={rail:{value:''},distance:{value:''},fieldCount:{value:''},venueTitle:{textContent:''},watchRaceName:{textContent:'',title:''}};",
"const $=id=>fields[id];const canApply="+source[1]+";const apply="+source[2]+";",
"let error=null;try{canApply();apply(p)}catch(e){error=e.message}",
"return {lineupSelection,route,railChoice,rebuilt,fields,error};"].join('\n');
function execute(venue,p,playing=false,elapsed=0,editorDirty=false,fail=false){
 const entries=new Map(keys.map(key=>[key,JSON.stringify({version:1,identities:initial})]));entries.set(LIBRARY_KEY,'unchanged-registry');entries.set('race-lab-test-settings','unchanged-settings');
 const before=Object.fromEntries(entries);let calls=0;
 const localStorage={getItem:key=>entries.get(key)??null,setItem:(key,v)=>{calls++;if(fail)throw Error('synthetic write failure');entries.set(key,v)},removeItem:key=>entries.delete(key)};
 const geometry={nakayama:n,hanshin:h,kyoto:k}[venue],isOtherVenue=venue!=='nakayama';
 const run=Function('venue','isOtherVenue','venueName','localStorage','loadNakayamaLineup','saveNakayamaLineup','makeRoute','p','playing','elapsed','editorDirty',execSource);
 const r=run(venue,isOtherVenue,venue,localStorage,loadNakayamaLineup,saveNakayamaLineup,geometry.makeRoute,p,playing,elapsed,editorDirty);
 return {...r,before,after:Object.fromEntries(entries),calls};
}
for(const [venue,course] of [['nakayama','2500'],['hanshin','1400-outer'],['kyoto','2400']]){
 const p={course,rail:'B',ids,name:'架空レース'};
 test(venue+' wizard saves only its venue and selects the actual route',()=>{
  const r=execute(venue,p),key=keys[venues.indexOf(venue)];assert.equal(r.error,null);assert.equal(r.calls,1);assert.equal(r.rebuilt,1);assert.deepEqual(r.lineupSelection,ids);
  assert.deepEqual(r.after,{...r.before,[key]:JSON.stringify({version:1,identities:ids})});
  assert.equal(r.route.rail,'B');assert.equal(r.route.distance,Number.parseInt(course,10));if(venue==='hanshin')assert.equal(r.route.key,'1400-outer');
  assert.equal(r.fields.fieldCount.value,'8');assert.equal(r.fields.watchRaceName.textContent,p.name);
 });
 test(venue+' wizard guards playing, elapsed and unsaved ability edit; failure is non-destructive',()=>{
  for(const flags of [[true,0,false,false],[false,1,false,false],[false,0,true,false],[false,0,false,true]]){
   const r=execute(venue,p,...flags);assert.ok(r.error);assert.deepEqual(r.after,r.before);assert.deepEqual(r.lineupSelection,initial);assert.equal(r.rebuilt,0);
  }
 });
}
