import * as geometry from './hanshin-course.mjs?v=1';
import {createNakayamaRace,TICK} from './nakayama-race-engine.mjs?v=24';
export {TICK};
// JRA 2026 official field limits (both A and B); distinct 1400m routes.
// https://www.jra.go.jp/keiba/program/2026/pdf/bangumi_ippan.pdf#page=14
const FIELDS=Object.freeze({1200:16,1400:18,'1400-outer':16,1600:18,1800:18,2000:16,2200:18,2400:18,2600:18,3000:18,3200:18});
export function officialFieldCapacity(route){return FIELDS[route.key]??null;}
export function startCapacity(route){return Math.min(officialFieldCapacity(route),1+Math.floor((geometry.routeAt(route,0).width-4.45)/1.12+1e-8));}
export function trialFieldCounts(route){
 const cap=startCapacity(route),official=officialFieldCapacity(route);
 // Show official size only if the modeled start width can fit it.
 return [...new Set([1,8,12,cap,...(official<=cap?[official]:[])])].filter(n=>n<=cap).sort((a,b)=>a-b);
}
export function createHanshinRace(config={}){
 return createNakayamaRace({distance:2400,...config},{geometry,startCapacity,trialFieldCounts});
}
