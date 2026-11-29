// Read-only bridge to the existing Tokyo horse registry and race settings.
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
export function readTokyoEntrants(storage,count){
 if(!Number.isInteger(count)||count<2||count>18)throw Error('invalid field count');
 const data=read(storage,LIBRARY_KEY),old=read(storage,'race-lab-design01-18-abilities-v2'),legacy=read(storage,'race-lab-official-design01-18-gate-lineup-v1'),names=read(storage,'race-lab-official-design01-18-runner-names-v1');
 const storedWeights=read(storage,'race-lab-18-ability-balance-v1');
 const weights=Object.fromEntries(ABILITIES.map(k=>[k,storedWeights?.version===1&&Number.isFinite(storedWeights.weights?.[k])?clamp(storedWeights.weights[k],.55,1.15):1]));
 const validIds=a=>Array.isArray(a)&&a.length===18&&new Set(a).size===18&&a.every(id=>Number.isInteger(id)&&id>=0&&id<10000);
 const library=data?.version===1&&Array.isArray(data.horses)&&data.horses.length>=18&&data.horses.length<=100&&data.horses.every(h=>h&&Number.isInteger(h.id)&&h.id>=0&&h.id<10000&&typeof h.name==='string'&&h.name.trim())&&new Set(data.horses.map(h=>h.id)).size===data.horses.length&&validIds(data.lineup)&&data.lineup.every(id=>data.horses.some(h=>h.id===id))?data:null;
 const validLegacy=legacy?.version===1&&validIds(legacy.identities)&&legacy.identities.every(id=>id<18);
 const identities=(library?.lineup|| (validLegacy?legacy.identities:null)||Array.from({length:18},(_,i)=>i)).slice(0,count);
 const ratings=identities.map((id,i)=>{
  const horse=library?.horses.find(h=>h.id===id);
  const raw=horse?.ability||(old?.version===2?old.horses?.[id]:null);
  const v={};for(const k of [...ABILITIES,'startRisk'])if(Number.isFinite(raw?.[k]))v[k]=clamp(Math.round(raw[k]),1,10);
  if(['逃げ','先行','中団','差し','追込'].includes(raw?.role))v.role=raw.role;
  if(Number.isFinite(raw?.preferredDistance))v.preferredDistance=clamp(Math.round(raw.preferredDistance/50)*50,1000,4000);
  const name=horse?.name||(validLegacy?legacy.names?.[i]:null)||names?.[i];
  v.name=typeof name==='string'&&name.trim()?name.trim().slice(0,24):'試験馬'+(i+1);
  return v;
 });
 return {identities,ratings,weights,registered:!!library||!!validLegacy||old?.version===2||Array.isArray(names)};
}
export function nextRaceSeed(previous,random=Math.random){
 const old=clamp(Math.floor(Number(previous)||1),1,999999);
 const n=1+Math.floor(clamp(random(),0,.999999999)*999999);
 return n===old?old%999999+1:n;
}
