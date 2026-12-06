// Shared registry reads; explicit guarded editor writes live in race-horse-registry.mjs.
// Never rewrite Tokyo's 18-slot lineup, including when Nakayama has fewer stalls.
export const LIBRARY_KEY='race-lab-official-design01-horse-library-v1';
export const SETTINGS_KEY='race-lab-shared-settings-v1';
const ABILITIES=['speed','stamina','acceleration','course','distance','composure','traffic','going','hill','start'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function read(storage,key){try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}}
export function readTokyoSettings(storage){
 const s=read(storage,SETTINGS_KEY)||{};
 return {
  mode:['real','standard','varied','chaos'].includes(s.flowMode)?s.flowMode:'real',
  pace:['auto','slow','middle','high'].includes(s.paceMode)?s.paceMode:'auto',
  going:['good','slightlyHeavy','heavy','bad'].includes(s.going)?s.going:'good',
  seed:clamp(Math.floor(Number(s.flowSeed)||1),1,999999),
  playback:[1,1.5,2,3].includes(s.playback)?s.playback:1
 };
}
export function readTokyoEntrants(storage,count,selection=null){
 if(!Number.isInteger(count)||count<2||count>18)throw Error('invalid field count');
 const data=read(storage,LIBRARY_KEY),old=read(storage,'race-lab-design01-18-abilities-v2'),legacy=read(storage,'race-lab-official-design01-18-gate-lineup-v1'),names=read(storage,'race-lab-official-design01-18-runner-names-v1');
 const older=read(storage,'race-lab-design01-18-abilities-v1'),demo=read(storage,'race-lab-demo-v01');
 const storedWeights=read(storage,'race-lab-18-ability-balance-v1');
 const weights=Object.fromEntries(ABILITIES.map(k=>[k,storedWeights?.version===1&&Number.isFinite(storedWeights.weights?.[k])?clamp(storedWeights.weights[k],.55,1.15):1]));
 const validIds=a=>Array.isArray(a)&&a.length===18&&new Set(a).size===18&&a.every(id=>Number.isInteger(id)&&id>=0&&id<10000);
 const library=data?.version===1&&Array.isArray(data.horses)&&data.horses.length>=18&&data.horses.length<=100&&data.horses.every(h=>h&&Number.isInteger(h.id)&&h.id>=0&&h.id<10000&&typeof h.name==='string'&&h.name.trim())&&new Set(data.horses.map(h=>h.id)).size===data.horses.length&&validIds(data.lineup)&&data.lineup.every(id=>data.horses.some(h=>h.id===id))?data:null;
 const validLegacy=legacy?.version===1&&validIds(legacy.identities)&&legacy.identities.every(id=>id<18);
 const defaultIds=library?.lineup||(validLegacy?legacy.identities:null)||Array.from({length:18},(_,i)=>i);
 const poolIds=library?[...defaultIds,...library.horses.map(h=>h.id).filter(id=>!defaultIds.includes(id))]:defaultIds;
 const identities=resolveLineup(poolIds,selection,count);
 const pool=poolIds.map((id)=>{
  const i=defaultIds.indexOf(id);
  const horse=library?.horses.find(h=>h.id===id);
  const legacyAbility=older?.version===1?older.horses?.[id]:null;
  const migrated=legacyAbility?Object.fromEntries(['speed','stamina','acceleration','course'].filter(k=>Number.isFinite(legacyAbility[k])).map(k=>[k,Math.round(legacyAbility[k]/10)])):null;
  if(migrated&&typeof legacyAbility.role==='string')migrated.role=legacyAbility.role;
  const raw=horse?.ability||(old?.version===2&&Array.isArray(old.horses)?old.horses[id]:migrated);
  const v={};for(const k of [...ABILITIES,'startRisk'])if(Number.isFinite(raw?.[k]))v[k]=clamp(Math.round(raw[k]),1,10);
  if(['逃げ','先行','中団','差し','追込'].includes(raw?.role))v.role=raw.role;
  if(Number.isFinite(raw?.preferredDistance))v.preferredDistance=clamp(Math.round(raw.preferredDistance/50)*50,1000,4000);
  const name=horse?.name||(validLegacy?legacy.names?.[i]:null)||names?.[i]||(Array.isArray(demo?.horses)?demo.horses.find(h=>Number(h?.id)===i+1)?.name:null);
  v.name=typeof name==='string'&&name.trim()?name.trim().slice(0,24):'試験馬'+(i+1);
  return {id,rating:v};
 });
 const ratings=identities.map(id=>pool.find(h=>h.id===id).rating);
 return {identities,ratings,weights,registered:!!library||!!validLegacy||old?.version===2||older?.version===1||Array.isArray(names)||Array.isArray(demo?.horses),pool,defaultIds:defaultIds.slice(0,count)};
}
export {nextRaceSeed} from './race-runner-profile.mjs?v=1';
// Keep the requested runners in gate order, then fill vacant positions
// from the existing registered lineup. Never add duplicates or stale IDs.
export function resolveLineup(poolIds,selection,count){
 const pool=[...new Set(poolIds)];
 if(!Number.isInteger(count)||count<1||count>pool.length)throw Error('invalid lineup size');
 const valid=new Set(pool),used=new Set(),out=[];
 for(const id of [...(Array.isArray(selection)?selection:[]),...pool]){
  if(!valid.has(id)||used.has(id))continue;
  used.add(id);out.push(id);if(out.length===count)break;
 }
 return out;
}
export function swapLineupRunner(ids,slot,id){
 if(!Number.isInteger(slot)||slot<0||slot>=ids.length||!Number.isInteger(id))throw Error('invalid runner selection');
 const out=ids.slice(),other=out.indexOf(id);
 if(other>=0)out[other]=out[slot];
 out[slot]=id;return out;
}
export const NAKAYAMA_LINEUP_KEY='race-lab-nakayama-lineup-v1';
export function loadNakayamaLineup(storage,key=NAKAYAMA_LINEUP_KEY){
 const data=read(storage,key);
 return data?.version===1&&Array.isArray(data.identities)?data.identities.filter(id=>Number.isInteger(id)&&id>=0&&id<10000).slice(0,18):null;
}
export function saveNakayamaLineup(storage,ids,key=NAKAYAMA_LINEUP_KEY){
 if(ids===null){storage.removeItem(key);return}
 if(!Array.isArray(ids)||ids.length>18||new Set(ids).size!==ids.length||ids.some(id=>!Number.isInteger(id)||id<0||id>=10000))throw Error('invalid lineup');
 storage.setItem(key,JSON.stringify({version:1,identities:ids}));
}
