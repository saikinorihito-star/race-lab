import {readRegistry} from './race-horse-registry.mjs?v=1';
import {normalizeHorseAbility} from './race-runner-profile.mjs?v=1';
import {frameIndex} from './nakayama-horse-number.mjs?v=1';
import {readSetupAbility,venueCatalog} from './race-setup-wizard.mjs?v=4';

const codes={tokyo:'05',nakayama:'06',kyoto:'08',hanshin:'09'};
const rails={tokyo:'A',nakayama:'ABC',hanshin:'AB',kyoto:'ABCD'};
const activeKey='race-lab-active-turf-v1';
const clean=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/[\u0000-\u001f<>�]/.test(s);
export const ratingKey=(c,name)=>'race-lab-turf-rating-v1:'+c.date.slice(0,4)+':'+name;
export const simRail=c=>c.rail&&rails[c.venue].includes(c.rail)?c.rail:'A';
export function checkCard(c){
 const m=typeof c?.source==='string'&&/^https:\/\/www\.jra\.go\.jp\/JRADB\/accessD\.html\?CNAME=pw01dde01(\d\d)(\d{4})\d{4}(\d\d)(\d{8})\/[0-9A-F]{2}$/.exec(c.source);
 if(!m||m[1]!==codes[c.venue]||!Number.isInteger(c.race)||c.race!==Number(m[3])||c.race<1||c.race>12||
    !/^\d{4}-\d\d-\d\d$/.test(c.date)||m[4]!==c.date.replaceAll('-','')||m[2]!==c.date.slice(0,4)||
    !Number.isFinite(Date.parse(c.date))||!Number.isFinite(Date.parse(c.checkedAt))||
    !clean(c.name,60)||c.surface!=='芝'||!['G1','G2','G3'].includes(c.grade)||
    ![null,'A','B','C','D'].includes(c.rail)||typeof c.course!=='string'||!/^\d{4}(-outer)?$/.test(c.course)||
    !Array.isArray(c.entries)||c.entries.length<2||c.entries.length>18)throw Error('対象外または不正な出馬表です');
 const names=new Set();
 for(const [i,e] of c.entries.entries()){
  if(!Array.isArray(e)||e.length<3||e.length>4||e[1]!==i+1||frameIndex(e[1],c.entries.length)+1!==e[0]||
     !clean(e[2],24)||names.has(e[2])||(e.length===4&&!['取消','除外'].includes(e[3])))throw Error('馬名・枠番・馬番を確認できません');
  names.add(e[2]);
 }
 return c;
}
export function checkFeed(data){
 if(data?.version!==1||!Array.isArray(data.races)||data.races.length>128||
    new Set(data.races.map(c=>checkCard(c).source)).size!==data.races.length)throw Error('出馬表の形式が不正です');
 return data.races;
}
export async function canRun(c){
 checkCard(c);
 if(c.venue==='tokyo'){
  const catalog=await venueCatalog('tokyo');
  if(!catalog.courses.some(o=>o.key===c.course))throw Error('未対応の距離です');
 }else{
  const [g,e]=await Promise.all([import('./'+c.venue+'-course.mjs'),import('./'+c.venue+'-race-engine.mjs')]);
  if(!g.DISTANCES.map(String).includes(c.course))throw Error('未対応の距離です');
  const route=g.makeRoute(c.venue==='nakayama'?Number(c.course):c.course,simRail(c));
  if(c.entries.length>e.startCapacity(route))throw Error('このコースの発馬機の上限を超えています');
 }
 if(c.entries.filter(e=>!e[3]).length<2)throw Error('出走馬が不足しています');
}
export function resolveCard(c,storage){
 checkCard(c);
 const snapshot=readRegistry(storage),pool=snapshot.data.horses,used=new Set(pool.map(h=>h.id));
 let next=9000;
 const runners=c.entries.filter(e=>!e[3]).map(([frame,number,name])=>{
  const matches=pool.filter(h=>h.name.trim()===name);
  const saved=matches.length===1?matches[0]:null;
  while(used.has(next))next++;
  const id=saved?.id??next++;
  const custom=JSON.parse(storage.getItem(ratingKey(c,name))||'null');
  const base=saved?readSetupAbility(storage,snapshot,id):{role:'中団',preferredDistance:parseInt(c.course,10)};
  return {frame,number,name,id,appearance:saved?.appearance,ability:normalizeHorseAbility(custom||base,id),
   origin:custom?'調整済':saved?'登録済':matches.length?'同名複数・初期値':'初期値'};
 });
 return {...c,simRail:simRail(c),runners};
}
export function turfLibrary(c){
 // The Tokyo editors expect 18 records. Padding is private and never races.
 const horses=c.runners.slice();
 for(let id=0;horses.length<18;id++)if(!horses.some(h=>h.id===id))horses.push({name:'予備'+id,id,ability:normalizeHorseAbility(null,id)});
 return {horses,lineup:horses.map(h=>h.id),nextId:Math.max(...horses.map(h=>h.id))+1};
}
export function selectCard(card){
 if(!card){sessionStorage.removeItem(activeKey);return}
 sessionStorage.setItem(activeKey,JSON.stringify({card:checkCard(card),at:Date.now()}));
}
export function readActive(venue){
 try{
  const data=JSON.parse(sessionStorage.getItem(activeKey)||'null');
  if(!data)return null;
  if(data.card.venue!==venue||Date.now()-data.at>12*3600000){selectCard(null);return null}
  const current=checkCard(data.card);
  let newer;
  try{newer=checkFeed(JSON.parse(localStorage.getItem('race-lab-turf-cache-v1'))).find(c=>c.source===current.source)}catch{}
  const active=newer&&newer.checkedAt>current.checkedAt&&newer.course===current.course&&newer.rail===current.rail?newer:current;
  if(active.entries.filter(e=>!e[3]).length<2){selectCard(null);return null}
  return resolveCard(active,localStorage);
 }catch(e){console.warn('芝重賞を読み込めません',e);return null}
}
