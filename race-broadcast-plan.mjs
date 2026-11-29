// Shared broadcast editorial plan. Course geometry and WebGL stay in each viewer.
function officialBroadcastStage(remaining,progress,straight=525.9){
 if(progress<36)return {id:'gate',label:'ゲート・発走',fov:43};
 if(remaining>1600)return {id:'early',label:'序盤・馬群全景',fov:39};
 if(remaining>1050)return {id:'back',label:'向正面',fov:35};
 if(remaining>790)return {id:'third',label:'3コーナー・正面寄り',fov:36};
 if(remaining>straight)return {id:'fourth',label:'4コーナー・外側',fov:34};
 if(remaining>230)return {id:'stretch',label:'直線・スタンド側',fov:31};
 if(remaining>55)return {id:'closing',label:'ゴール前・追い比べ',fov:30};
 return {id:'finish',label:'ゴール・決勝線',fov:32};
}
export function officialOpeningFormationWide(progress,horses){
 // Start closeups approximately one second earlier: current leader speed
 // converted to metres, clamped for realistic opening acceleration.
 const speed=horses?.[0]?.speed;
 const oneSecondDistance=Number.isFinite(speed)&&speed>10?
  Math.max(12,Math.min(20,speed)):16;
 if(progress<70-oneSecondDistance)return true;
 if(progress>=145-oneSecondDistance||!horses||horses.length<4)return false;
 const lanes=horses.map(h=>h.lane).filter(Number.isFinite);
 return lanes.length>=4&&Math.max(...lanes)-Math.min(...lanes)>11;
}
export function planRaceBroadcast({distance,straight=525.9,leadDistance,lead,horses}){
 const context={horses};const remaining=distance-leadDistance;
 const stageShot=officialBroadcastStage(remaining,leadDistance,straight);
 const ranked=(context.horses||[{...lead,distance:leadDistance,postDistance:0}])
  .map((h,i)=>({...h,number:h.number??i+1}))
  .sort((a,b)=>(b.distance+(b.postDistance||0))-(a.distance+(a.postDistance||0))||a.number-b.number);
 const leader=ranked[0]||lead;
 const third=ranked[Math.min(2,ranked.length-1)]||leader;
 // Keep established leader/third/front/side/horse-eye/wide cuts, adding
 // deliberate mid-field and tail-pack coverage so the broadcast does not
 // repeatedly follow only the front runners.
 // Give low front-oblique tracking eight of twelve editorial slots.
 const cycle=Math.floor(Math.max(0,leadDistance-69)/100)%12;
 const finalLeader=remaining<=400;
 const forming=!finalLeader&&officialOpeningFormationWide(leadDistance,ranked);
 const focusType=finalLeader?'lead':forming?'opening':stageShot.id==='gate'?'gate':
  ['lead','midPack','tailPack','wide','third','frontPack','side','sidePack','horseEye','midPack','frontPack','tailPack'][cycle];
 // Only two of the twelve normal slots prioritize the leaders.
 // Preserve all requested angles while assigning different groups to them.
 const selected=forming||focusType==='wide'?ranked:
  focusType==='lead'?(finalLeader?[leader]:ranked.slice(0,Math.min(3,ranked.length))):
  focusType==='midPack'?ranked.slice(Math.min(4,ranked.length-1),Math.min(9,ranked.length)):
  focusType==='tailPack'?ranked.slice(Math.max(0,ranked.length-6)):
  focusType==='frontPack'?ranked.slice(Math.min(5,ranked.length-1),Math.min(10,ranked.length)):
  focusType==='third'?ranked.slice(Math.min(1,ranked.length-1),Math.min(5,ranked.length)):
  focusType==='sidePack'?ranked.slice(Math.max(0,ranked.length-7)):
  focusType==='side'?ranked.slice(Math.min(9,ranked.length-1),Math.min(14,ranked.length)):
  focusType==='horseEye'?ranked.slice(Math.min(6,ranked.length-1),Math.min(9,ranked.length)):
  ranked.slice(0,Math.min(8,ranked.length));
 let outside,height,ahead,fov;
 if(forming){
  // Closer starting overview with a slightly wider lens. All 18 runners,
  // including the last horse, remain the fitting targets.
  outside=43;height=11.5;ahead=20;fov=55;
 }
 else if(focusType==='gate'){outside=28;height=7.8;ahead=22;fov=43}
 else if(focusType==='wide'){outside=42;height=11.8;ahead=18;fov=42}
 else if(focusType==='frontPack'){
  // Reference 1: low front oblique view, leading horses in foreground,
  // following pack receding toward the stand in the same composition.
  outside=9.5;height=3.25;ahead=17.5;fov=41;
 }
 else if(focusType==='sidePack'){
  // Reference 2: low lateral tracking with several runners across frame.
  outside=23.5;height=4.2;ahead=0;fov=43;
 }
 else if(focusType==='midPack'){
  // Rank 5–9: lower side-front view of horses behind the leaders.
  outside=9;height=3.3;ahead=17;fov=41;
 }
 else if(focusType==='tailPack'){
  // Last six runners seen from ahead, with the following horses receding into depth.
  outside=10;height=3.4;ahead=18.5;fov=42;
 }
 else if(focusType==='side'){outside=14.5;height=4.1;ahead=1;fov=36}
 else if(focusType==='horseEye'){
  // Low tracking shot: no camera is allowed under the turf.
  outside=10.6;height=2.8;ahead=10;fov=37;
 }
 else if(focusType==='lead'){outside=8.5;height=3.15;ahead=15.5;fov=40}
 else{outside=9;height=3.25;ahead=17;fov=41}
 const frontOblique=['lead','third','midPack','frontPack','tailPack'].includes(focusType);
 const maxDistance=forming?88:focusType==='wide'?80:focusType==='gate'?72:
  focusType==='tailPack'?43:focusType==='midPack'?40:
  focusType==='sidePack'?47:focusType==='frontPack'?38:
  focusType==='side'?31:focusType==='horseEye'?27:
  focusType==='third'?32:30;
 const caption=finalLeader?'残り400m〜ゴール・先頭馬追走':forming?'スタート〜隊列形成・全'+ranked.length+'頭':
  focusType==='gate'?'ゲート・発走':
  focusType==='lead'?'先頭集団・低い斜め前':
  focusType==='midPack'?'中団馬群・5〜9番手を追走':
  focusType==='tailPack'?'後方馬群・最後尾まで追走':
  focusType==='third'?'3番手付近・斜め前':
  focusType==='side'?'中団後方・低い横位置':
  focusType==='frontPack'?'中団馬群・斜め前から隊列を映す':
  focusType==='sidePack'?'後方馬群・低い真横の追走映像':
  focusType==='horseEye'?'中団・馬の目線':'馬群全景';
 return {ranked,leader,third,selected,focusType,forming,finalLeader,outside,height,ahead,fov,frontOblique,maxDistance,shotId:finalLeader?'final-lead':forming?'opening-wide':stageShot.id+'-'+focusType,label:caption+'｜先頭 '+leader.number+'番 ／ 3番手 '+third.number+'番'};
}
