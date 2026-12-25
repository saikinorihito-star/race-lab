import {checkFeed,canRun,resolveCard,ratingKey,selectCard} from './race-turf-cards.mjs';
import {VENUES,SETUP_ABILITY_LABELS} from './race-setup-wizard.mjs?v=4';
import {HORSE_ROLE_OPTIONS} from './race-runner-profile.mjs?v=1';
import {FRAME_COLORS} from './nakayama-horse-number.mjs?v=1';

const feed='https://raw.githubusercontent.com/saikinorihito-star/race-lab/turf-data/race-turf-cards.json';
const cacheKey='race-lab-turf-cache-v1';
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const stamp=s=>new Date(s).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function el(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function button(parent,text,fn,cls){
 const b=el(parent,'button',text,cls);
 b.type='button';b.onclick=fn;return b;
}
export function mountTurfCards({venue,card,busy,dirty}){
 const title=document.getElementById('watchRaceName'),panel=document.getElementById('raceSetupPanel');
 el(document.head,'style',`body.turf-active :is(#lineupPanel,#horseEditor,#raceBatchPanel,#horseAbilityEditor,#horseAppearancePanel,#racePresetPanel,#horseLibraryPanel,#raceNameEditor,#balanceAuditPanel,#cloudSyncPanel){display:none!important}
.tcTitle{cursor:pointer;touch-action:manipulation;white-space:nowrap}
.tcTitle:before{content:"芝重賞 ▾ ";color:#b5ef54;font-size:13px}
.tcTitle[data-updated=yes]:before{content:"出馬表更新 ▾ ";color:#ffd780}
#raceSetupPanel .tcEntry{width:100%;min-height:44px;background:#c4f57a;color:#152919;font-weight:750;border-radius:10px;margin-bottom:6px}
dialog.turfDialog{color-scheme:dark;background:#0d2426;color:#eef7f6;border:1px solid #45696a;border-radius:18px;padding:0 14px;width:min(92vw,530px);max-width:94vw;max-height:89dvh;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;font:14px/1.5 system-ui,sans-serif;text-align:left}
.turfDialog::backdrop{background:#021214bd}
.turfDialog button,.turfDialog select{font:inherit;min-height:40px;padding:7px 10px;border:1px solid #466563;color:#f3ffff;background:#17383a;border-radius:9px;touch-action:manipulation;cursor:pointer}
.turfDialog button:disabled{opacity:.6}
.tcHead,.tcInfo{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:10px 0;background:#0d2426}
.tcHead{position:sticky;top:0;z-index:2;border-bottom:1px solid #315354}
.tcHead strong{flex:auto;font-size:16px}
.tcFoot{top:auto;bottom:0;border-top:1px solid #315354;border-bottom:none}
.tcChoices button,.tcFoot button{display:block;width:100%;margin:5px 0;text-align:left;font-weight:650}
.tcFoot button.tcPrimary,.tcRatings .tcPrimary{background:#bcf673;color:#112623;text-align:center;font-weight:750;min-height:44px;margin:0}
.tcChoices button[aria-pressed=true]{border-color:#bcf673;background:#204a3d;color:#d5ffa6}
.tcChoices summary{padding:8px 0}
.tcInfo a{color:#a6ecdd;text-decoration:underline}
.tcNote{font-size:12px;color:#c0d6d6;padding:4px 0}
.tcNote:empty{display:none}
.tcWarn,.tcFoot .tcNote{color:#ffd780}
.tcRunner{border-top:1px solid #254749;margin:0;padding:0;background:transparent}
.tcRunner summary{display:grid;align-items:center;grid-template-columns:36px 24px 1fr auto;gap:4px;min-height:43px;padding:0;cursor:pointer}
.tcRunner summary::-webkit-details-marker{display:none}
.tcRunner summary b,.tcRunner summary strong{text-align:center;border-radius:5px;padding:3px 0}
.tcRunner summary small{font-size:11px;color:#b8d4d0}
.tcRatings{display:grid;grid-template-columns:1fr 1fr;gap:9px;padding:8px;background:#143033;border-radius:9px}
.tcRatings select{width:100%;font-size:16px}
`);
 const dialog=el(document.body,'dialog',null,'turfDialog');
 dialog.setAttribute('aria-label','JRA 芝重賞');
 const head=el(dialog,'div',null,'tcHead');
 el(head,'strong','JRA 芝重賞');
 const refresh=button(head,'更新',()=>sync(true));
 button(head,'閉じる',()=>dialog.close());
 const status=el(dialog,'div','','tcNote');status.setAttribute('role','status');
 const choices=el(dialog,'div',null,'tcChoices');
 const detail=el(dialog,'div');
 const foot=el(dialog,'div',null,'tcHead tcFoot');
 const note=el(foot,'div','','tcNote');
 note.setAttribute('role','alert');
 const launch=button(foot,'この出馬表で開始',()=>openRace(selected),'tcPrimary');
 let races=[],selected=null,request=null,last=0,fresh=false,revision=0;
 function openRace(c){
  if(c&&races.some(x=>x.source===c.source&&JSON.stringify(x.entries)!==JSON.stringify(c.entries))){
   render(races.find(x=>x.source===c.source));note.textContent='出馬表に変更があります。内容を確認してください。';return
  }
  if(busy()){note.textContent='一時停止してから切り替えてください。';return}
  if(dirty()){note.textContent='編集中の馬を保存してから切り替えてください。';return}
  try{
   selectCard(c);
   if(!c||c.venue===venue)location.reload();
   else raceVenueNavigation.select(c.venue);
  }catch{note.textContent='端末の保存領域を確認してください。'}
 }
 if(card){
  document.body.classList.add('turf-active');
  title.textContent=card.name;
  button(head,'通常に戻る',()=>openRace(null));
  panel.hidden=false;
 }
 title.classList.add('tcTitle');title.tabIndex=0;title.setAttribute('role','button');
 title.setAttribute('aria-label','芝重賞を選ぶ '+title.textContent);
 title.onclick=show;
 title.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}};
 const entry=button(panel,card?card.name+' ｜ 出馬表・能力設定・通常に戻る':'芝重賞 ｜ JRAの出馬表から選ぶ',show,'tcEntry');
 panel.prepend(entry);
 function editRating(box,c,h){
  if(box.childElementCount)return;
  const form=el(box,'form',null,'tcRatings');
  function input(key,label,list){
   const wrap=el(form,'label',label);
   const select=el(wrap,'select');select.name=key;
   for(const v of list)select.add(new Option(String(v),String(v)));
   select.value=String(h.ability[key]);
  }
  input('role','脚質',HORSE_ROLE_OPTIONS);
  input('preferredDistance','得意距離（m）',Array.from({length:61},(_,i)=>1000+50*i));
  for(const [key,label] of Object.entries(SETUP_ABILITY_LABELS))input(key,label,[1,2,3,4,5,6,7,8,9,10]);
  function save(reset){
   try{
    if(reset)localStorage.removeItem(ratingKey(c,h.name));
    else localStorage.setItem(ratingKey(c,h.name),JSON.stringify(Object.fromEntries(
     [...new FormData(form)].map(([k,v])=>[k,k==='role'?v:Number(v)]))));
    render(c);
   }catch{note.textContent='能力値を保存できませんでした。'}
  }
  button(form,'調整を解除',()=>save(true));button(form,'芝重賞用に保存',()=>save(false),'tcPrimary');
 }
 async function render(c){
  const token=++revision;
  selected=c;detail.replaceChildren();choices.replaceChildren();
  launch.disabled=true;note.textContent='';
  const list=races.filter(x=>Date.parse(x.date)>=Date.parse(today())-28*86400000);
  const upcoming=list.filter(x=>x.date>=today());
  const past=list.filter(x=>x.date<today()).reverse();
  if(!upcoming.length)el(choices,'div','次の枠順確定分はまだ取得できていません。','tcNote');
  function choose(target,x){
   const b=button(target,x.date.slice(5).replace('-','/')+'  '+x.grade+'  '+x.name+'  ·  '+VENUES[x.venue],()=>render(x));
   b.setAttribute('aria-pressed',String(c?.source===x.source));
  }
  upcoming.forEach(x=>choose(choices,x));
  if(past.length){
   const history=el(choices,'details');el(history,'summary','最近の芝重賞（'+past.length+'件）');
   history.open=!!c&&c.date<today();past.forEach(x=>choose(history,x));
  }
  if(!c)return;
  try{
   const race=resolveCard(c,localStorage);
   const info=el(detail,'div',null,'tcInfo');
   el(info,'strong',VENUES[c.venue]+' '+c.race+'R　芝'+race.simRail+' '+parseInt(c.course,10)+'m'+(c.course.endsWith('-outer')?' 外':'')+'　'+race.runners.length+'頭');
   const source=el(info,'a','JRA出馬表 ↗');source.href=c.source;source.target='_blank';source.rel='noopener noreferrer';
   el(detail,'div',stamp(c.checkedAt)+' 確認（日本時間）'+(c.rail!==race.simRail?' ｜ '+(c.rail?c.rail+'コース':'コース未確認')+'。Aで再現':'')+'。取消・除外は出走対象外です。','tcNote');
   if(card?.source===c.source&&JSON.stringify(card.entries)!==JSON.stringify(c.entries))
    el(detail,'strong','出馬表が変更されました。下のボタンで反映してください。','tcWarn');
   el(detail,'div','枠・馬番・馬名 ｜ 馬名をタップして能力を調整できます。未登録馬は初期値です。','tcNote');
   for(const [frame,num,name,scratch] of c.entries){
    const h=race.runners.find(x=>x.number===num);
    const row=el(detail,'details',null,'tcRunner'),line=el(row,'summary');
    const badge=el(line,'b',frame+'枠');const f=FRAME_COLORS[frame-1];
    badge.style.background=f.hex;badge.style.color=f.ink;
    el(line,'strong',num);el(line,'span',name);
    el(line,'small',scratch||h.origin+' ▾');
    if(!h){row.style.opacity='.63';line.onclick=e=>e.preventDefault();continue}
    const box=el(row,'div');
    row.ontoggle=()=>{if(row.open)editRating(box,c,h)};
   }
   await canRun(c);
   if(token===revision){launch.textContent=card?'この出馬表を反映':'この出馬表で準備';launch.disabled=false}
  }catch(e){if(token===revision)note.textContent=e.message}
 }
 function updateList(items){
  races=items.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.race-b.race);
  const match=races.find(c=>c.source===card?.source);
  if(match&&JSON.stringify(match.entries)!==JSON.stringify(card.entries)){
   title.dataset.updated='yes';entry.textContent='出馬表に変更あり ｜ 確認する';
  }
 }
 function show(){
  if(!dialog.open)dialog.showModal();
  if(fresh&&!busy())status.textContent='枠順確定後の芝G1・G2・G3 ｜ 東京・中山・阪神・京都';
  dialog.scrollTop=0;
  showCurrent();
  if(busy())status.textContent='再生中です。切り替えるには閉じて一時停止してください。';
  else if(!request&&(!fresh||Date.now()-last>300000))sync(true);
 }
 async function sync(manual=false){
  if(busy()){if(manual)status.textContent='更新するには一時停止してください。';return}
  if(request||(!manual&&Date.now()-last<300000))return;
  last=Date.now();refresh.disabled=true;status.textContent='出馬表を確認中…';
  const ctrl=request=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  const checkPlay=setInterval(()=>{if(busy())ctrl.abort()},150);
  try{
   const res=await fetch(feed+'?v='+Math.floor(last/60000),{cache:'no-store',signal:ctrl.signal,credentials:'omit'});
   if(!res.ok)throw Error('feed');
   const data=await res.json();
   const list=checkFeed(data);
   if(busy())return;
   updateList(list);fresh=true;
   try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
   status.textContent='枠順確定後の芝G1・G2・G3 ｜ 東京・中山・阪神・京都';
  }catch{
   if(!races.length&&!busy()&&!ctrl.signal.aborted)try{
    const bundled=await fetch('./race-turf-cards.json',{signal:ctrl.signal});
    updateList(checkFeed(await bundled.json()));
   }catch{}
   fresh=false;status.textContent=races.length?'更新できませんでした。保存済みの出馬表です。':'取得できません。通信環境を確認して更新してください。';
  }finally{
   clearInterval(checkPlay);clearTimeout(timer);request=null;refresh.disabled=false;
   if(dialog.open&&!dialog.querySelector('.tcRunner[open]'))showCurrent();
   else if(dialog.open)status.textContent+='　編集後に出馬表を再選択してください。';
  }
 }
 function showCurrent(){
  render(races.find(c=>c.source===(selected?.source||card?.source))||races.find(c=>c.date>=today())||races.at(-1)||card);
 }
 try{updateList(checkFeed(JSON.parse(localStorage.getItem(cacheKey))))}catch{}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 
 setTimeout(()=>sync(),500);
}
