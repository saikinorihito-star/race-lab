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
export const OPENING_WIDE_METERS=110;
export function officialOpeningFormationWide(progress,horses){
 // Show the whole field through the initial contest for the lead.
 return progress<OPENING_WIDE_METERS;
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
 // Ordered sweep: leaders, midfield, rear, then leaders again.
 const offset=Math.max(0,leadDistance-36);
 const firstCycle=offset<660,slot=firstCycle?0:1+Math.floor((offset-660)/780);
 const phase=firstCycle?offset:(offset-660)%780,leadLength=firstCycle?360:480;
 const sweepStart=(firstCycle?36:696+(slot-1)*780)+leadLength;
 const fullSweepFits=sweepStart+300<=distance-400;
 const auxiliary=phase>=leadLength&&fullSweepFits&&ranked.length>1;
 const auxiliaryType=phase<leadLength+150?'midPack':'tailPack';
 const finalLeader=remaining<=400;
 const forming=!finalLeader&&officialOpeningFormationWide(leadDistance,ranked);
 const openingLead=!finalLeader&&!forming&&slot===0&&!auxiliary;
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
 else if(focusType==='lead'){
  // The first part of the return to the leaders remains a medium-wide shot.
  // Fade to the existing close-up over the following 90m, not at a cut.
  const returning=!finalLeader&&ranked.length>1&&slot>0&&phase<180&&(696+(slot-1)*780)<=distance-400;
  const u=returning?Math.max(0,Math.min(1,(phase-90)/90)):1;
  const w=1-u*u*(3-2*u);
  outside=8.5+13.5*w;height=3.15+1.85*w;ahead=15.5;fov=40+3*w;
 }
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
  focusType==='midPack'?'中団馬群へゆっくり移動':
  focusType==='tailPack'?'後続馬群へゆっくり移動':
  focusType==='third'?'3番手付近・斜め前':
  focusType==='side'?'中団後方・低い横位置':
  focusType==='frontPack'?'中団馬群・斜め前から隊列を映す':
  focusType==='sidePack'?'後方馬群・低い真横の追走映像':
  focusType==='horseEye'?'中団・馬の目線':'馬群全景';
 return {ranked,leader,third,selected,focusType,groupShot,forming,finalLeader,outside,height,ahead,fov,frontOblique,maxDistance,shotId:finalLeader?'final-lead':forming?'opening-wide':openingLead?'opening-lead':'field-'+slot+'-'+focusType,label:caption+'｜先頭 '+leader.number+'番 ／ 3番手 '+third.number+'番'};
}

// Finish coverage: blend the moving close-up into the fixed exterior goal-plane
// camera over the approach, then pan without translating the camera at the line.
export const FINISH_CAMERA_START=45, FINISH_CAMERA_LOCK=8;
export function finishCameraActive(distance,leadDistance){
 return Number.isFinite(distance)&&Number.isFinite(leadDistance)&&distance-leadDistance<=FINISH_CAMERA_START;
}
export function finishCameraPose({goal,tangent,width,aspect=1,remaining,outerSign=1,eyeY=null}){
 const len=Math.hypot(tangent.x,tangent.z);
 if(!len||!(width>0)||![goal.x,goal.y,goal.z,remaining,aspect].every(Number.isFinite))throw Error('invalid finish geometry');
 const tx=tangent.x/len,tz=tangent.z/len,ox=-tz*outerSign,oz=tx*outerSign;
 const a=Math.max(.3,aspect),radius=width/2+8.5;
 const eye={x:goal.x+ox*radius,y:Number.isFinite(eyeY)?eyeY:goal.y+3.15,z:goal.z+oz*radius};
 const r=Math.max(0,Math.min(FINISH_CAMERA_START,remaining));
 const pan=-(r>=6?r:r*r*(12-r)/36)||0;
 const target={x:goal.x+tx*pan,y:goal.y+1.55,z:goal.z+tz*pan};
 // Match the preceding 8.5m/15.5m/40-degree close shot at a typical
 // inner-side leader; retain at least 7.6m horizontal span on narrow screens.
 const halfSpan=Math.max(Math.hypot(8.5,15.5)*Math.tan(20*Math.PI/180),3.8/a);
 const fov=Math.max(18,Math.min(85,2*Math.atan(halfSpan/(radius+width*.22))*180/Math.PI));
 return {eye,target,fov,pan};
}
const finishSmooth=u=>u*u*u*(u*(u*6-15)+10);
export function finishCameraEntry(tracking,previous,remaining){
 if(!previous||remaining<=FINISH_CAMERA_LOCK+4||remaining>FINISH_CAMERA_START)return null;
 const diff=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
 // Ignore an unrelated camera after a seek or a manual view change.
 if(Math.hypot(previous.eye.x-tracking.eye.x,previous.eye.z-tracking.eye.z)>12)return null;
 return {remaining,eyeOffset:diff(previous.eye,tracking.eye),targetOffset:diff(previous.target,tracking.target),fovOffset:previous.fov-tracking.fov};
}
export function blendFinishCameraPose({tracking,fixed,remaining,entry=null}){
 const start=entry?.remaining??FINISH_CAMERA_START;
 const u=Math.max(0,Math.min(1,(start-remaining)/(start-FINISH_CAMERA_LOCK)));
 const w=finishSmooth(u);
 if(u>=1)return {...fixed,blend:1};
 const mix=(a,b,offset)=>({x:a.x+(offset?.x||0)*(1-w),y:a.y+(offset?.y||0)*(1-w),z:a.z+(offset?.z||0)*(1-w)});
 const lerp=(a,b)=>({x:a.x+(b.x-a.x)*w,y:a.y+(b.y-a.y)*w,z:a.z+(b.z-a.z)*w});
 const eye=lerp(mix(tracking.eye,fixed.eye,entry?.eyeOffset),fixed.eye);
 const target=lerp(mix(tracking.target,fixed.target,entry?.targetOffset),fixed.target);
 eye.y=fixed.eye.y;
 // Blend focal length in tangent space; compensate for the changing distance
 // so the leader does not abruptly become smaller at the handoff.
 const trackFov=tracking.fov+(entry?.fovOffset||0)*(1-w);
 const depth=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const trackSpan=depth(tracking.eye,tracking.target)*Math.tan(trackFov*Math.PI/360);
 const fixedSpan=depth(fixed.eye,fixed.target)*Math.tan(fixed.fov*Math.PI/360);
 const span=trackSpan+(fixedSpan-trackSpan)*w;
 const fov=u===0&&entry?trackFov:Math.max(18,Math.min(85,2*Math.atan(span/Math.max(.1,depth(eye,target)))*180/Math.PI));
 return {eye,target,fov,pan:fixed.pan,blend:w};
}
// Conservative animated horse+rider envelope fitted in camera coordinates.
export function finishLeaderEnvelope(center,tangent){
 const len=Math.hypot(tangent.x,tangent.z),tx=tangent.x/len,tz=tangent.z/len,points=[];
 for(const along of [-2.65,2.65])for(const side of [-1.05,1.05])for(const y of [-.15,3.5])
  points.push({x:center.x+tx*along-tz*side,y:center.y+y,z:center.z+tz*along+tx*side});
 return points;
}
const finishVec=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const finishDot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const finishUnit=a=>{const n=Math.hypot(a.x,a.y,a.z)||1;return {x:a.x/n,y:a.y/n,z:a.z/n}};
export function finishProjection(pose,points,aspect){
 const f=finishUnit(finishVec(pose.target,pose.eye)),right=finishUnit({x:-f.z,y:0,z:f.x});
 const up={x:right.y*f.z-right.z*f.y,y:right.z*f.x-right.x*f.z,z:right.x*f.y-right.y*f.x};
 return points.map(p=>{const v=finishVec(p,pose.eye),d=finishDot(v,f);
  return {depth:d,x:finishDot(v,right)/(Math.max(.01,d)*Math.max(.01,aspect)),y:finishDot(v,up)/Math.max(.01,d)};
 });
}
export function frameFinishLeader({pose,center,tangent,aspect,remaining}){
 const r=Math.max(0,remaining);
 // Follow actual leader until just before the crossing; preserve exact
 // goal-plane aim at 0m and the previous camera height and location.
 const weight=finishSmooth(Math.max(0,Math.min(1,(45-r)/7)))*finishSmooth(Math.min(1,r/3));
 const target={x:pose.target.x+(center.x-pose.target.x)*weight,
  y:pose.target.y+(center.y+1.55-pose.target.y)*weight,
  z:pose.target.z+(center.z-pose.target.z)*weight};
 const result={...pose,target},marks=finishLeaderEnvelope(center,tangent);
 const projection=finishProjection(result,marks,aspect);
 // Minimum safety margin 12% on each screen edge; widen only as necessary.
 const required=Math.max(...projection.map(p=>Math.max(Math.abs(p.x),Math.abs(p.y))/.76));
 result.fov=Math.max(pose.fov,2*Math.atan(required)*180/Math.PI);
 return result;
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
