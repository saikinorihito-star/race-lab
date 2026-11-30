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
 // Preserve the gate and initial break, then let the leaders take over
 // even while the field is still spread across the starting lanes.
 return progress<36;
}
// Continuous leader anchor: do not aim halfway back to a distant third.
// Near ties blend smoothly regardless of rank identity. Farther runners
// never pull the lens off the leader. Only used for leader shots.
export function leaderCameraAnchor(ranked){
 if(!ranked?.length)return null;
 const progress=h=>h.distance+(h.postDistance||0);
 const front=Math.max(...ranked.map(progress));
 const weighted=ranked.map(h=>{
  const gap=Math.max(0,front-progress(h)),u=Math.max(0,1-gap/3);
  return {horse:h,weight:u*u*(3-2*u)};
 }).filter(x=>x.weight>0);
 const total=weighted.reduce((sum,x)=>sum+x.weight,0);
 const entries=weighted.map(x=>({horse:x.horse,weight:x.weight/total}));
 const distance=entries.reduce((sum,x)=>sum+x.weight*progress(x.horse),0);
 const lane=entries.reduce((sum,x)=>sum+x.weight*x.horse.lane,0);
 return {distance,lane,entries};
}
export function planRaceBroadcast({distance,straight=525.9,leadDistance,lead,horses}){
 const context={horses};const remaining=distance-leadDistance;
 const stageShot=officialBroadcastStage(remaining,leadDistance,straight);
 const ranked=(context.horses||[{...lead,distance:leadDistance,postDistance:0}])
  .map((h,i)=>({...h,number:h.number??i+1}))
  .sort((a,b)=>(b.distance+(b.postDistance||0))-(a.distance+(a.postDistance||0))||a.number-b.number);
 const leader=ranked[0]||lead;
 const third=ranked[Math.min(2,ranked.length-1)]||leader;
 // Leader-first coverage: 300m following the leaders, then at most 120m
 // of stable auxiliary coverage. Always return to the leaders between
 // midfield, rear and whole-field shots. Rank changes never trigger cuts.
 const offset=Math.max(0,leadDistance-230);
 const slot=Math.floor(offset/420);
 const auxiliary=offset%420>=300;
 const auxiliaryType=['midPack','tailPack','wide'][slot%3];
 const finalLeader=remaining<=400;
 const forming=!finalLeader&&officialOpeningFormationWide(leadDistance,ranked);
 const openingLead=!finalLeader&&!forming&&leadDistance<230;
 const focusType=finalLeader?'lead':forming?'opening':openingLead?'lead':stageShot.id==='gate'?'gate':
  auxiliary?auxiliaryType:'lead';
 const groupShot=focusType==='midPack'||focusType==='tailPack';
 // Track a region of the field, not individual runners.
 const selected=forming||focusType==='wide'?ranked:
  focusType==='lead'?(finalLeader?[leader]:ranked.slice(0,Math.min(3,ranked.length))):
  focusType==='midPack'?ranked.slice(Math.min(Math.floor(ranked.length*2/9),ranked.length-1),Math.max(1,Math.ceil(ranked.length*2/3))):
  focusType==='tailPack'?ranked.slice(Math.min(Math.floor(ranked.length*2/3),ranked.length-1)):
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
 else if(groupShot){
  // Fixed medium-wide framing from outside the course; no runner-dependent zoom.
  outside=31;height=5.5;ahead=9;fov=47;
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
  groupShot?42:
  focusType==='sidePack'?47:focusType==='frontPack'?38:
  focusType==='side'?31:focusType==='horseEye'?27:
  focusType==='third'?32:30;
 const caption=finalLeader?'残り400m〜ゴール・先頭馬追走':forming?'スタート・全'+ranked.length+'頭':openingLead?'序盤・先頭3頭を追走':
  focusType==='gate'?'ゲート・発走':
  focusType==='lead'?'先頭集団・低い斜め前':
  focusType==='midPack'?'中団馬群・固定画角で追走':
  focusType==='tailPack'?'後方馬群・固定画角で追走':
  focusType==='third'?'3番手付近・斜め前':
  focusType==='side'?'中団後方・低い横位置':
  focusType==='frontPack'?'中団馬群・斜め前から隊列を映す':
  focusType==='sidePack'?'後方馬群・低い真横の追走映像':
  focusType==='horseEye'?'中団・馬の目線':'馬群全景';
 return {ranked,leader,third,selected,focusType,groupShot,forming,finalLeader,outside,height,ahead,fov,frontOblique,maxDistance,shotId:finalLeader?'final-lead':forming?'opening-wide':openingLead||(!auxiliary&&slot===0)?'opening-lead':'field-'+slot+'-'+focusType,label:caption+'｜先頭 '+leader.number+'番 ／ 3番手 '+third.number+'番'};
}

// The finish camera is fixed on the OUTER extension of the goal line.
// Pan toward the leading pack on approach; lock to the goal plane for the
// crossing, and keep the same view for the remaining finishers.
export const FINISH_CAMERA_START=45;
export function finishCameraActive(distance,leadDistance){
 return Number.isFinite(distance)&&Number.isFinite(leadDistance)&&distance-leadDistance<=FINISH_CAMERA_START;
}
export function finishCameraPose({goal,tangent,width,aspect=1,remaining,outerSign=1,eyeY=null}){
 const len=Math.hypot(tangent.x,tangent.z);
 if(!len||!(width>0)||![goal.x,goal.y,goal.z,remaining,aspect].every(Number.isFinite))throw Error('invalid finish geometry');
 const tx=tangent.x/len,tz=tangent.z/len,ox=-tz*outerSign,oz=tx*outerSign;
 // Keep the nearest lane in view on portrait as well as desktop screens.
 const a=Math.max(.3,aspect),margin=Math.max(18,9/(a*Math.tan(50*Math.PI/180)));
 const radius=width/2+margin;
 // Inherit the actual preceding broadcast height; keep the fixed goal-plane position.
 const eye={x:goal.x+ox*radius,y:Number.isFinite(eyeY)?eyeY:goal.y+5.5,z:goal.z+oz*radius};
 const pan=Math.max(-FINISH_CAMERA_START,Math.min(0,6-remaining));
 const target={x:goal.x+tx*pan,y:goal.y+1.6,z:goal.z+tz*pan};
 const fov=Math.max(42,Math.min(100,2*Math.atan(9/(margin*a))*180/Math.PI));
 return {eye,target,fov,pan};
}
export function finishCameraWinner(horses){
 const finishers=horses.filter(h=>h.finished&&Number.isFinite(h.finishTime)).sort((a,b)=>a.finishTime-b.finishTime||a.number-b.number);
 if(!finishers.length)return [];
 return finishers.filter(h=>Math.abs(h.finishTime-finishers[0].finishTime)<1e-9);
}
export function finishCameraText(horses){
 const winners=finishCameraWinner(horses);
 return winners.length?winners.length>1?'同着 '+winners.map(h=>h.number+'番 '+(h.name||'')).join(' / '):'1着 '+winners[0].number+'番 '+(winners[0].name||''):'決勝線・真横カメラ';
}
