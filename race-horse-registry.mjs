// Explicit horse-registry writes; never change Tokyo's 18-slot lineup.
// Keep unedited records, appearance and unknown fields intact.
import {LIBRARY_KEY,readTokyoEntrants} from './nakayama-tokyo-session.mjs?v=3';
import {normalizeHorseAbility,defaultHorseAbility} from './race-runner-profile.mjs?v=1';
export const REGISTRY_BACKUP_KEY='race-lab-before-nakayama-registry-edit-v1';
export function readRegistry(storage){
 const raw=storage.getItem(LIBRARY_KEY);
 if(raw!==null){
  let d;try{d=JSON.parse(raw)}catch{throw Error('登録データが破損しています。東京版で確認してください。')}
  if(d?.version!==1||!Array.isArray(d.horses)||d.horses.length<18||d.horses.length>100||!d.horses.every(h=>h&&Number.isInteger(h.id)&&h.id>=0&&h.id<10000&&typeof h.name==='string'&&h.name.trim())||new Set(d.horses.map(h=>h.id)).size!==d.horses.length||!Array.isArray(d.lineup)||d.lineup.length!==18||new Set(d.lineup).size!==18||!d.lineup.every(id=>d.horses.some(h=>h.id===id)))throw Error('登録データの形式が不正です。上書きしません。');
  return {raw,data:d};
 }
 const e=readTokyoEntrants(storage,18);
 return {raw,data:{version:1,nextId:18,lineup:e.identities.slice(),horses:e.pool.map(h=>({id:h.id,name:h.rating.name,ability:normalizeHorseAbility(h.rating,h.id)}))}};
}
export function updateRegistry(storage,snapshot,{id=null,name,ability}){
 const clean=typeof name==='string'?name.trim():'';
 if(!clean||clean.length>24)throw Error('馬名は1〜24文字にしてください。');
 if(storage.getItem(LIBRARY_KEY)!==snapshot.raw)throw Error('別の画面で登録データが変更されました。再読み込みしてください。');
 const data=JSON.parse(JSON.stringify(snapshot.data));
 let savedId=id;
 if(id===null){
  if(data.horses.length>=100)throw Error('登録上限は100頭です。');
  savedId=Math.max(18,Number.isSafeInteger(data.nextId)?data.nextId:18,...data.horses.map(h=>h.id+1));
  if(savedId>=10000)throw Error('登録IDの上限です。');
  data.horses.push({id:savedId,name:clean,ability:normalizeHorseAbility(ability||defaultHorseAbility(savedId),savedId)});
  data.nextId=savedId+1;
 }else{
  const h=data.horses.find(h=>h.id===id);
  if(!h)throw Error('登録馬が見つかりません。');
  h.name=clean;h.ability={...(h.ability&&typeof h.ability==='object'?h.ability:{}),...normalizeHorseAbility(ability,id)};
 }
 const raw=JSON.stringify(data);
 // The backup write must succeed before touching the canonical registry.
 storage.setItem(REGISTRY_BACKUP_KEY,JSON.stringify({version:1,raw:snapshot.raw}));
 storage.setItem(LIBRARY_KEY,raw);
 return {raw,data,id:savedId};
}
