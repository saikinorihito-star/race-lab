import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as nakayama from '../nakayama-race-engine.mjs';import * as hanshin from '../hanshin-race-engine.mjs';import * as kyoto from '../kyoto-race-engine.mjs';
import * as nakGeometry from '../nakayama-course.mjs';import * as hanshinGeometry from '../hanshin-course.mjs';import * as kyotoGeometry from '../kyoto-course.mjs';
import {readTokyoEntrants,LIBRARY_KEY} from '../nakayama-tokyo-session.mjs';
const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
const factorySource=html.match(/^const createVenueRace=.*;$/m)?.[0];assert.ok(factorySource);
const start=html.indexOf('function newMultiRace('),end=html.indexOf('\n}\n',start);assert.ok(start>=0&&end>start);
const functionSource=html.slice(start,end+2);assert.doesNotThrow(()=>new Function('return ('+functionSource+')'));
const storage={getItem:key=>key===LIBRARY_KEY?JSON.stringify({version:1,lineup:Array.from({length:18},(_,i)=>i),horses:Array.from({length:24},(_,id)=>({id,name:'試験馬'+id,ability:{speed:1+id%10}}))}):null};
const source=factorySource+`
const isOtherVenue=venue!=='nakayama';
let raceOptions=null,registeredEntrants=false,multiRace=null,watchNameState=null,multiAccumulator=0,previousRunnerVisual=null,frameRunnerVisual=null,configured=null,ensureCalls=0;
const lineupSelection=[23,21,20,17,16,15,14,13],localStorage=storage;
function syncFieldCount(){} function configureLineup(e){configured=e} function ensureMultiModels(){ensureCalls++}
const officialFieldCapacity=venueEngine.officialFieldCapacity;
const fields={fieldCount:{value:'8'},seed:{value:'47'},raceFlowMode:{value:'standard'},racePaceMode:{value:'middle'},raceGoing:{value:'good'},fieldStatus:{textContent:''},lineupPanel:{}};
const $=id=>fields[id];
`+functionSource+`
newMultiRace();return {raceOptions,multiRace,configured,registeredEntrants,ensureCalls,watchNameState};`;
for(const [venue,engine,geometry,key,railChoice] of [['nakayama',nakayama,nakGeometry,2500,'B'],['hanshin',hanshin,hanshinGeometry,'1400-outer','B'],['kyoto',kyoto,kyotoGeometry,'2400','A']])for(const phoneRaceBudget of [false,true])test(venue+' dispatches its own geometry, registered lineup and phone seek option '+phoneRaceBudget,()=>{
 const route=geometry.makeRoute(key,railChoice);
 // Preserve actual selection expression while spy-wrapping only factory entry.
 let call=null;const wrapped={...engine};
 const symbol={nakayama:'createNakayamaRace',hanshin:'createHanshinRace',kyoto:'createKyotoRace'}[venue];
 wrapped[symbol]=o=>{call=o;return engine[symbol](o)};
 const run=Function('venueEngine','venue','route','railChoice','phoneRaceBudget','storage','readTokyoEntrants',source);
 const result=run(wrapped,venue,route,railChoice,phoneRaceBudget,storage,readTokyoEntrants);
 assert.equal(result.ensureCalls,1);assert.equal(result.registeredEntrants,true);assert.equal(result.multiRace.count,8);
 assert.equal(call.seekCache,phoneRaceBudget);assert.equal(call.rail,railChoice);assert.equal(call.distance,route.distance);
 assert.equal(call.courseKey,venue==='nakayama'?undefined:route.key);assert.deepEqual(call.identities,[23,21,20,17,16,15,14,13]);
 assert.equal(call.ratings[0].name,'試験馬23');assert.equal(call.ratings[0].speed,4);
 for(let n=0;n<120;n++)result.multiRace.step();
 assert.ok(result.multiRace.horses.every(h=>Number.isFinite(h.distance)&&h.distance>=0));
 assert.ok(result.multiRace.horses.some(h=>h.distance>0));
});
