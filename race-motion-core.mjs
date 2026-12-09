// Shared numerical movement and 60Hz integration for Tokyo and Nakayama.
// Extracted from the approved implementations without retuning.
// Geometry, race session, and legacy small-field adapters are supplied by callers.
import {raceTacticalContext,tacticalRaceTarget,tacticalEnergyCost} from './race-tactics-balance-v6.mjs?v=3';
import {recordPassDecision,updatePassAudit} from './race-pass-audit.mjs?v=1';
// Candidate lanes are expressed relative to the current inner rail. A fixed
// inner-rail clearance must fit the narrowest sampled width ahead.
export function passingOuterLimit(activePlan,fieldCenterAt,distance,width){
 const lookAhead=Math.max(0,Math.min(60,activePlan.distance-distance));
 let futureWidth=width;
 for(let n=1;n<=6;n++)futureWidth=Math.min(futureWidth,fieldCenterAt(activePlan,distance+lookAhead*n/6).width);
 return width/2-futureWidth+2.0;
}
export function sharedSafeStep(h,snapshot,dt,targetSpeed,context){
 const {THREE,activePlan,fieldCenterAt,fourHorseInnerLane,cornerPacePenalty,cornerPathFactor,cornerDataAt,EIGHTEEN_PACE_PROFILES,balanceWeights,raceFlowAtStart,launchAssist=false,anticipateOutsideMerge=false,finalStraightLength=310,FOUR_INWARD_RATE,FOUR_MAX_LATERAL_PER_FORWARD,EIGHTEEN_SPACING_FROM,EIGHTEEN_MIN_ROLL_BASE}=context;
 const finalStraight=activePlan.distance-h.distance<=finalStraightLength;
 // Snapshot widths are sampled once per tick, rather than for every runner.
 // Standalone callers without the enriched snapshot retain exact lookup behavior.
 const widthOf=o=>o.trackWidth??fieldCenterAt(activePlan,o.distance).width;
 const own=snapshot[h.idx];
 const width=own?.idx===h.idx&&own.distance===h.distance?widthOf(own):fieldCenterAt(activePlan,h.distance).width;
 const inner=fourHorseInnerLane(width);
 const lateralRate=FOUR_INWARD_RATE*(.68+.32*THREE.MathUtils.clamp(h.distance/15,0,1));
 // Physical pace is converted into reference-distance progress. Wide
 // routes cover more ground; the outer runners need more effort to keep up.
 let desiredSpeed=Math.max(9.5,targetSpeed-cornerPacePenalty(
  h.distance,h.raceProfile||EIGHTEEN_PACE_PROFILES[h.idx]))/
  cornerPathFactor(h.distance,h.lane);
 // When the course narrows again later in a long-distance race,
 // gently stagger close runners instead of forcing two horses sideways
 // into the same coordinates. Delay until 300m so the opening pack stays compact.
 if(h.distance>=EIGHTEEN_SPACING_FROM){
  for(const other of snapshot){
   if(other.idx===h.idx||other.finished)continue;
   const ahead=other.distance-h.distance,sideGap=Math.abs(other.lane-h.lane);
   if(sideGap<1.95&&ahead<8&&ahead>-.5&&(ahead>.002||(Math.abs(ahead)<=.002&&(h.raceProfile?.identity??h.idx)>(other.identity??other.idx)))){
    const pace=other.speed+THREE.MathUtils.clamp((ahead-3.8)*.5,-1.3,.8);
    desiredSpeed=Math.min(desiredSpeed,pace);
   }
  }
 }
 // In a larger pack, anticipate both the front horse AND the target
 // inner lane. Pace harmonization keeps following horses rolling.
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const ahead=other.distance-h.distance;
  if(ahead>0&&ahead<15&&Math.abs(other.lane-h.lane)<1.95){
   desiredSpeed=Math.min(desiredSpeed,other.speed+Math.max(-1.25,(ahead-3.6)*.72));
  }
 }
 // All gates release together; delayed horses enter this step later.
 // Opening gap management: keep an unobstructed horse on its own pace.
 const role=h.raceProfile?.role;
 if(h.distance>=12&&h.distance<310){
  const railGap=inner-h.lane;
  let neighbour=null;
  for(const o of snapshot){
   if(o.idx===h.idx||o.finished||o.lane<=h.lane+.10||o.lane-h.lane>=3.8||Math.abs(o.distance-h.distance)>=5.6)continue;
   if(!neighbour||Math.abs(o.distance-h.distance)<Math.abs(neighbour.distance-h.distance))neighbour=o;
  }
  const phase=1-THREE.MathUtils.smoothstep(h.distance,185,310);
  // Avoid adding a second disadvantage when a runner is already well behind.
  const front=snapshot.reduce((d,o)=>o.finished?d:Math.max(d,o.distance),h.distance);
  const regroup=1-THREE.MathUtils.smoothstep(front-h.distance,20,35);
  const wide=THREE.MathUtils.clamp((railGap-2.5)/8,0,1);
  const intent=role==='逃げ'?.28:role==='先行'?.85:1.05;
  // If already ahead, retain own pace and merge when clear; otherwise
  // concede space behind the neighbouring runner.
  if(neighbour&&!(h.distance-neighbour.distance>1.2&&h.speed>=neighbour.speed-.25))
   desiredSpeed-=phase*wide*intent*regroup*(2.2+Math.max(0,h.raceFlow?.trafficPatience??0));
 }
 const commonLaunch=h.distance<12;
 if(commonLaunch)desiredSpeed=15.8;
 const profile=h.raceProfile||EIGHTEEN_PACE_PROFILES[h.idx];
 // First 12m after each horse reacts preserves the existing acceleration model.
 const launchPhase=commonLaunch?0:
  1-THREE.MathUtils.smoothstep(h.distance,12,110);
 desiredSpeed+=((profile.startAbility??5)-5)*.10*balanceWeights.start*launchPhase;
 // Alternate adjacent runners' initial acceleration so the pack forms
 // longitudinal gaps before squeezing inward. Swap phase with the seed
 // rather than permanently favouring odd or even stalls. No extra delay.
 const openingPhase=(h.idx+(raceFlowAtStart.seed%2===0?1:0))%2===0?1:-1;
 const launchStagger=launchAssist?1+openingPhase*.13*(1-THREE.MathUtils.smoothstep(h.distance,15,55)):1;
 const acceleration=commonLaunch?3.32*launchStagger*(1+((profile.startAbility??5)-5)*.028*balanceWeights.start):
  THREE.MathUtils.lerp(profile.accel,profile.baseAccel??profile.accel,launchPhase)*
   (1+((profile.startAbility??5)-5)*.065*balanceWeights.start*launchPhase);
 // Smoothly retire the temporary spacing intent by 75m.
 if(launchAssist&&!commonLaunch)desiredSpeed+=openingPhase*1.2*(1-THREE.MathUtils.smoothstep(h.distance,25,75));
 let speed=h.speed+THREE.MathUtils.clamp(desiredSpeed-h.speed,
  -(desiredSpeed<h.speed?4.4:acceleration)*dt,acceleration*dt);
 speed=Math.max(Math.min(EIGHTEEN_MIN_ROLL_BASE,Math.max(0,h.speed)),speed);
 let distance=Math.min(activePlan.distance,h.distance+speed*dt);
 // The lateral coordinate is relative to track CENTRE, which itself moves
 // when width changes. Follow the INNER rail instead of drifting outward.
 const widthAtNext=fieldCenterAt(activePlan,distance).width;
 const railFrameShift=(widthAtNext-width)*.5;
 const railHoldingLane=h.lane+railFrameShift;
 if(h.passGoal!==null)h.passGoal+=railFrameShift;
 const inwardBudget=Math.max(0,distance-h.distance)*FOUR_MAX_LATERAL_PER_FORWARD;
 // A committed outside pass must not immediately trigger an automatic
 // inward reversal. Keep that line until the manoeuvre has paid off and
 // there is a safe margin ahead of the horse we were passing.
 const passedHorse=snapshot.find(o=>o.idx===h.passOpponentIdx&&!o.finished);
 // A completed overtake must not leave a runner cruising outside for an
 // arbitrary distance. Release only when the overtaken runner is safely behind.
 const clearOfPassed=!!passedHorse&&h.distance-passedHorse.distance>=
  5.0+Math.max(0,passedHorse.speed-h.speed)*.80;
 if(h.passOpponentIdx!=null&&(!passedHorse||clearOfPassed)){
  h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
  if(h.passGoal!==null&&h.passGoal<railHoldingLane)h.passGoal=null;
 }
 const stillAlongside=passedHorse&&!clearOfPassed&&h.distance<(h.outsideHoldMax||0);
 // A failed attempt is not a reason to keep stepping outward against the
 // same opponent. Return toward the rail when safe, and retry later.
 if(passedHorse&&!clearOfPassed&&(h.distance>=(h.outsideHoldMax||0)||(h.passGoal!==null&&h.distance>=h.passUntil))){
  h.failedPassOpponentIdx=passedHorse.idx;
  h.failedPassRetryDistance=h.distance+65;
  h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
  if(h.passGoal!==null&&h.passGoal<railHoldingLane)h.passGoal=null;
 }
 const holdingOutside=h.distance<(h.outsideHoldUntil||0)||stillAlongside;
 const stableInner=fourHorseInnerLane(widthAtNext)-.05;
 // Check the entire inward corridor in rail-relative coordinates, including
 // where an approaching horse will be in .65s, not just its current position.
 // An already-cleared horse behind needs less room than a horse ahead.
 let inwardLimit=stableInner;
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const ow=widthOf(other);
  const ol=other.lane+(widthAtNext-ow)*.5;
  if(ol<=railHoldingLane+.04)continue;
  const gap=other.distance-h.distance;
  const future=gap+(other.speed-speed)*.65;
  const rear=gap<0&&future<0;
  const openingMerge=1-THREE.MathUtils.smoothstep(h.distance,120,260);
  const buffer=rear?4.2-openingMerge*.55:5.8-openingMerge*.65;
  const closest=gap*future<=0?0:Math.min(Math.abs(gap),Math.abs(future));
  if(closest<buffer)inwardLimit=Math.min(inwardLimit,ol-2.35);
 }
 // Open track permits a smooth, somewhat quicker inward move. In traffic
 // use the approved rate and lateral budget, never push through a runner.
 const openCorridor=inwardLimit>=stableInner-.02;
 const normalStep=Math.min(lateralRate*dt,inwardBudget);
 const clearStep=Math.min(lateralRate*1.22*dt,Math.max(0,distance-h.distance)*.36);
 // Once the opening formation is established, do not chase tiny gaps.
 const inwardRoom=inwardLimit-railHoldingLane;
 // After formation, ordinary merging is permitted only toward a clear inner rail.
 // Deliberate passing still has its own target and safety checks below.
 const merging=h.distance<310||(openCorridor&&(inwardRoom>=1.5||((h.smoothedSideSpeed??0)>.15&&inwardRoom>=.25)));
 let lane=holdingOutside||!merging?railHoldingLane:
  Math.max(railHoldingLane,Math.min(inwardLimit,railHoldingLane+(openCorridor?clearStep:normalStep)));
 // On a bend, a trapped runner checks an inside gap first. If it is not
 // open, it uses the existing outside passing option. A tight corridor is
 // never crossed instantaneously, even when it is the shorter path.
 if(h.distance>105&&h.distance<activePlan.distance-20&&
    h.blockedFor>THREE.MathUtils.clamp(
     .46-((h.raceProfile?.trafficAbility??5)-5)*.06*balanceWeights.traffic+
      (h.raceFlow?.trafficPatience??0),.25,.90)&&
    h.passUntil<=h.distance&&h.passCooldown<=h.distance&&
    !holdingOutside){
  const diagnostic=context.passDiagnostics;
  if(diagnostic)diagnostic.evaluations=(diagnostic.evaluations||0)+1;
  const reject=reason=>{if(diagnostic)diagnostic[reason]=(diagnostic[reason]||0)+1;return null};
  const sampledWidths=new Map();
  const opponentWidth=o=>{
   if(sampledWidths.has(o.idx))return sampledWidths.get(o.idx);
   const value=widthOf(o);
   sampledWidths.set(o.idx,value);
   return value;
  };
  const bend=cornerDataAt(h.distance);
  const skill=THREE.MathUtils.clamp(((h.raceProfile?.trafficAbility??5)-5)*balanceWeights.traffic,-4,5);
  // Compare safe inside/outside choices and 0.65s predicted congestion.
  // The path-length advantage of the inside lane matters most on bends.
  const insideLimit=fourHorseInnerLane(widthAtNext)-.05;
  const outsideLimit=passingOuterLimit(activePlan,fieldCenterAt,distance,widthAtNext);
  // Only a specifically identified slower runner immediately ahead can
  // justify an outward passing move away from the inner rail.
  // Race-replay-inspired driving rule: an outside move is exceptional.
  // Require sustained obstruction by a specific slower horse directly ahead.
  // Merely detecting congestion somewhere in the pack is insufficient.
  const blockingHorse=snapshot.filter(o=>o.idx!==h.idx&&!o.finished&&
   o.distance-h.distance>2.2&&o.distance-h.distance<(finalStraight?24:18)&&
   Math.abs(o.lane+(width-opponentWidth(o))*.5-h.lane)<2.15&&
   targetSpeed/cornerPathFactor(h.distance,h.lane)>o.speed+.22)
   .sort((a,b)=>a.distance-b.distance)[0];
  const outsideAllowed=Boolean(blockingHorse)&&(finalStraight||targetSpeed/cornerPathFactor(h.distance,h.lane)>blockingHorse.speed+.65)&&!(blockingHorse.idx===h.failedPassOpponentIdx&&h.distance<(h.failedPassRetryDistance||0))&&h.blockedFor>=THREE.MathUtils.clamp(
    (finalStraight?.45:1.05)-((h.raceProfile?.trafficAbility??5)-5)*.085*balanceWeights.traffic,finalStraight?.30:.75,finalStraight?1.02:1.62)&&
   h.distance>125&&h.distance<activePlan.distance-25;
  const congestionAt=destination=>snapshot.reduce((total,o)=>{
   if(o.idx===h.idx||o.finished)return total;
   const gap=o.distance+o.speed*.65-(h.distance+Math.max(h.speed,13)*.65);
   // A 2.85m lateral pass actually clears a runner in the old lane.
   // Compare congestion in the same inner-rail coordinate frame as the candidate lane.
   const projectedLane=o.lane+(widthAtNext-opponentWidth(o))*.5;
   if(gap<=-3||gap>34||Math.abs(projectedLane-destination)>2.55)return total;
   return total+Math.max(0,1-gap/35)*
    (o.speed<h.speed+.3?1.25:.52);
  },0);
  const currentCongestion=congestionAt(railHoldingLane);
  // Higher traffic ability searches a finer set of viable lanes, not a
  // smaller body or a higher intrinsic top speed.
  const offsets=skill>=2?[2.4,2.7,3.1,3.6,4.4,5.2]:skill< -1?[3.0,3.6]:[2.7,3.6,4.4];
  const choices=offsets.flatMap(v=>[railHoldingLane+v,railHoldingLane-v]).map(destination=>{
   if(destination>railHoldingLane&&destination>inwardLimit+.08)return reject('innerCorridor');
   const low=Math.min(railHoldingLane,destination),high=Math.max(railHoldingLane,destination);
   if(snapshot.some(o=>{
    if(o.idx===h.idx||o.finished)return false;
    const ol=o.lane+(widthAtNext-opponentWidth(o))*.5;
    const gap=o.distance-h.distance;
    if(o.idx===blockingHorse?.idx&&gap>3.25&&Math.abs(destination-ol)>Math.abs(railHoldingLane-ol)+1)return false;
    return Math.abs(gap)<4.7&&ol>=low-1.45&&ol<=high+1.45;
   }))return reject('crossingSafety');
   if(destination>insideLimit||destination<outsideLimit)return reject('trackLimit');
   const unsafe=snapshot.some(o=>{
    if(o.idx===h.idx||o.finished)return false;
    const longitudinal=o.distance-h.distance, future=longitudinal+(o.speed-h.speed)*.8;
    const closest=longitudinal*future<=0?0:Math.min(Math.abs(longitudinal),Math.abs(future));
    const ol=o.lane+(widthAtNext-opponentWidth(o))*.5;
    return closest<5.2&&Math.abs(ol-destination)<2.15;
   });
   if(unsafe)return reject('futureSafety');
   const congestion=congestionAt(destination);
   // A lane change is justified by a real congestion benefit,
   // not solely by a corner bonus or an arbitrary lateral preference.
   const benefit=currentCongestion-congestion;
   // A passing manoeuvre, inside or outside, needs an identified slower horse.
   if(!blockingHorse)return reject('noBlocker');
   if(benefit<.16)return reject('lowBenefit');
   const isInside=destination>railHoldingLane;
   if(!isInside&&(!outsideAllowed||benefit<(finalStraight?.20:.50)))return reject('outsidePolicy');
   const bendPreference=THREE.MathUtils.clamp(bend.kappa*105,0,1);
   const score=benefit+
    (isInside?.24:0)+(isInside?.70:-.12)*bendPreference-
    .06*Math.abs(destination-railHoldingLane);
   if(diagnostic)diagnostic.viable=(diagnostic.viable||0)+1;
   return {destination,score,isInside};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  // Prefer the inside in the score, but do not commit to an inferior
  // inside route solely because it exists. Outside still requires a blocker.
  // Before the home straight, take a viable inside pass first.
  const chosen=finalStraight?choices[0]:(choices.find(c=>c.isInside)||choices[0]);
  if(diagnostic){const key=chosen?'chosen':'noChoice';diagnostic[key]=(diagnostic[key]||0)+1}
  if(chosen){
   const {destination}=chosen;
   h.passGoal=destination;h.passSteerOpponentIdx=blockingHorse?.idx??null;h.passUntil=h.distance+42;
   h.passCooldown=h.distance+THREE.MathUtils.clamp((activePlan.distance>=2600?52:32)-skill*3,18,70);
   recordPassDecision(h,blockingHorse,destination>railHoldingLane);
   h.blockedFor=0;h.passAttempts++;
   if(destination>railHoldingLane){
    h.insidePassAttempts++;
    h.passOpponentIdx=null;h.outsideHoldUntil=0;h.outsideHoldMax=0;
   }else{
    h.outsidePassAttempts++;
    h.passOpponentIdx=blockingHorse.idx;
    // Hold a committed pass until clear, but do not cruise outside forever.
    h.outsideHoldUntil=h.distance+20;
    h.outsideHoldMax=h.distance+125;
   }
  }
 }
 // Do not keep steering outward after the actual horse has been passed or
 // disappeared (finished). Retaining the lane is allowed; further outward
 // movement requires a fresh, explicitly justified passing decision.
 const passTarget=snapshot.find(o=>o.idx===h.passOpponentIdx&&!o.finished);
 if(h.passGoal!==null&&h.passGoal<railHoldingLane-.08&&
    (!passTarget||h.distance>passTarget.distance+8))h.passGoal=null;
 const passing=h.passGoal!==null&&h.passUntil>h.distance&&
  Math.abs(h.passGoal-railHoldingLane)>.08;
 if(passing){
  const low=Math.min(railHoldingLane,h.passGoal),
   high=Math.max(railHoldingLane,h.passGoal);
  const clear=snapshot.every(o=>{
   if(o.idx===h.idx||o.finished)return true;
   const longitudinal=o.distance+o.speed*dt-distance;
   // The horse directly ahead is the reason to leave this lane. It must
   // not veto moving AWAY from itself while a safe longitudinal gap exists.
   const ol=o.lane+(widthAtNext-widthOf(o))*.5;
   if(o.idx===h.passSteerOpponentIdx&&longitudinal>3.25&&Math.abs(h.passGoal-ol)>Math.abs(railHoldingLane-ol)+1.0)return true;
   return Math.abs(longitudinal)>4.7||ol<low-1.45||ol>high+1.45;
  });
  if(clear){
   const sign=Math.sign(h.passGoal-railHoldingLane);
   const step=Math.min(lateralRate*dt,inwardBudget,
    Math.abs(h.passGoal-railHoldingLane));
   lane=railHoldingLane+sign*step;
   if(sign>0)lane=Math.max(railHoldingLane,Math.min(lane,inwardLimit));
  }else lane=railHoldingLane;
 }else{
  if(h.passGoal!==null&&Math.abs(h.passGoal-railHoldingLane)<=.08)h.passUntil=h.distance;
  h.passGoal=null;
  // Keep the approved continuous lateral movement in normal formation.
  lane=Math.max(railHoldingLane,lane);
 }
 lane=THREE.MathUtils.clamp(lane,-widthAtNext/2+1.48,stableInner);
 // Recheck the final predicted two-dimensional spacing, including another
 // horse's own intended sideways move. Never teleport sideways out of danger.
 for(const other of snapshot){
  if(other.idx===h.idx||other.finished)continue;
  const predictedOtherDistance=other.distance+Math.max(0,other.speed)*dt;
  if(Math.abs(distance-predictedOtherDistance)>3.6)continue;
  const otherWidth=widthOf(other);
  const otherNextWidth=fieldCenterAt(activePlan,predictedOtherDistance).width;
  let otherLane=other.lane+(otherNextWidth-otherWidth)*.5;
  if(other.passGoal!==null&&other.passGoal!==undefined&&
    other.passUntil>other.distance){
   const sign=Math.sign(other.passGoal-other.lane);
   otherLane+=sign*Math.min(FOUR_INWARD_RATE*dt,
    Math.abs(other.passGoal-other.lane));
  }
  let longitudinal=distance-predictedOtherDistance;
  let side=lane-otherLane;
  // Approximate dynamic body envelope (not a mesh collision test).
  // Retain narrow-stall clearance at launch; then account for the
  // elongated body and its lateral projection while steering.
  const envelope=THREE.MathUtils.smoothstep(Math.min(h.distance,other.distance),12,30);
  const ownYaw=Math.atan(THREE.MathUtils.clamp((h.smoothedSideSpeed??0)/Math.max(.5,speed),-.30,.30));
  const otherYaw=Math.atan(THREE.MathUtils.clamp((other.sideSpeed??0)/Math.max(.5,other.speed),-.30,.30));
  const length=1.10+envelope*(3.20-1.10);
  const breadth=1.10+envelope*(.05+1.60*(Math.abs(Math.sin(ownYaw))+Math.abs(Math.sin(otherYaw))));
  const sideRequired=x=>Math.hypot(longitudinal/length,x/breadth)<1;
  // During an outside pass, yield the lateral move early if a different
  // runner is coming inward from that side. Holding the current lane buys
  // time without a late, abrupt loss of forward speed for either runner.
  const mergeLookahead=.10;
  if(anticipateOutsideMerge&&envelope===1&&passTarget&&passing&&lane<railHoldingLane-.001&&other.idx!==passTarget.idx&&otherLane<railHoldingLane&&other.sideSpeed>.6){
   const projectedAlong=longitudinal+(speed-other.speed)*mergeLookahead;
   const projectedSide=side-other.sideSpeed*mergeLookahead;
   if(Math.hypot(projectedAlong/length,Math.max(0,projectedSide)/breadth)<1){
    lane=railHoldingLane;
    side=lane-otherLane;
   }
  }
  if(!sideRequired(side))continue;
  const originalSide=railHoldingLane-otherLane;
  if(Math.abs(originalSide)>Math.abs(side)+.001){
   lane=railHoldingLane;
   // Wait in the current safe lane and re-evaluate next tick instead of discarding a still valid target.
   if(h.passGoal!==null&&(!passing||h.passSteerOpponentIdx==null))h.passGoal=null;
   side=lane-otherLane;
  }
  // The runner behind yields. If a side route is already clear no braking
  // is applied. A sub-centimetre tolerance avoids oscillatory deadlocks.
  if(sideRequired(side)&&
    other.distance>h.distance+.10&&Math.abs(side)<breadth){
   const required=length*Math.sqrt(Math.max(0,1-(side/breadth)**2));
   const safe=predictedOtherDistance-required-.005;
   // Do not freeze a runner at the gate or due to an already-close pack.
   // The earlier pace matching and rejected lateral move remain active.
   if(safe>=h.distance+.026&&safe<distance){
    distance=safe;
    speed=Math.max(0,(distance-h.distance)/dt);
   }
  }
 }
 // Physical invariant: relative to the INNER rail, outside motion cannot
 // occur unless currently overtaking an identified runner. This protects
 // against collision corrections and course-width changes inducing an
 // unintended lateral move.
 const activeOutsidePass=h.passGoal!==null&&
  h.passGoal<railHoldingLane-.08&&h.passUntil>h.distance&&
  !!passTarget&&h.distance<=passTarget.distance+8;
 if(lane<railHoldingLane-1e-5&&!activeOutsidePass)lane=railHoldingLane;
 return {distance,lane,speed};
}

export function sharedRaceTick(tick,context){
 const {THREE,activePlan,raceFinished,OFFICIAL_TEST_COUNT,raceHorses,isOfficialEighteenTest,isOfficialMultiTest,isOfficialEightTest,raceFlowAtStart,raceGoingAtStart,GOING_SEVERITY,DISPLAY_RELIEF,EIGHTEEN_PACE_PROFILES,EIGHT_PACE_PROFILES,FOUR_PACE_PROFILES,balanceWeights,fieldCenterAt,cornerPathFactor,cornerDataAt,fourHorseInnerLane,PAIR_LANE_SPACING,eighteenHorseSafeStep,eightHorseSafeStep,fourHorseSafeStep,officialReviewLane,captureRaceAnalysis,postFinishWidthCorrection=false}=context;
 let raceElapsed=context.raceElapsed;
 if(!activePlan||raceFinished.length>=OFFICIAL_TEST_COUNT)return;
 const previous=raceHorses.slice(0,OFFICIAL_TEST_COUNT).map(h=>({
  idx:h.idx,identity:h.raceProfile?.identity??h.idx,distance:h.distance,lane:h.lane,speed:h.speed,finished:h.finished,
  passGoal:h.passGoal,passUntil:h.passUntil,sideSpeed:h.smoothedSideSpeed??0,
  trackWidth:isOfficialEighteenTest&&!h.finished?fieldCenterAt(activePlan,h.distance).width:undefined
 }));
 const tactics=isOfficialEighteenTest?raceTacticalContext(previous,raceHorses.slice(0,OFFICIAL_TEST_COUNT),raceFlowAtStart):null;
 raceElapsed+=tick;
 context.setElapsed(raceElapsed);
 for(let i=0;i<OFFICIAL_TEST_COUNT;i++){
  const h=raceHorses[i];
  h.prevDistance=h.distance;
  h.prevPostDistance=h.postDistance||0;
  h.prevLane=h.lane;
  if(h.finished){
   if(isOfficialMultiTest){
    // 先にゴールした馬を24mで停止させない。残りの馬がゴールする間も
    // 緩やかに減速しながら走り抜ける（コース描画はG後90mまで継続）。
    // 2頭確認モードの従来のゴール処理は変更しない。
    h.postSpeed=Math.max(10.5,(h.postSpeed??h.speed)-.85*tick);
    const oldWidth=postFinishWidthCorrection?fieldCenterAt(activePlan,activePlan.distance+h.postDistance).width:0;
    h.postDistance+=h.postSpeed*tick;
    if(postFinishWidthCorrection){const newWidth=fieldCenterAt(activePlan,activePlan.distance+h.postDistance).width;
    h.lane=THREE.MathUtils.clamp(h.lane+(newWidth-oldWidth)*.5,-newWidth/2+1.65,fourHorseInnerLane(newWidth));}
    h.speed=h.postSpeed;
   }else{
    h.postDistance=Math.min(24,h.postDistance+12*tick);
   }
   continue;
  }
  // All gates open together; a delayed horse stays in its stall until reaction.
  if(isOfficialEighteenTest&&raceElapsed-tick+1e-9<(h.startDelay??0)){
   h.speed=0;h.sideSpeed=0;h.smoothedSideSpeed=0;
   continue;
  }
  if(!isOfficialMultiTest){
   const targetSpeed=i===0?16.25:15.85;
   h.speed=Math.min(targetSpeed,h.speed+3*tick);
   h.distance=Math.min(activePlan.distance,h.distance+h.speed*tick);
   const width=fieldCenterAt(activePlan,h.distance).width;
   const lane=officialReviewLane(width,i,h.distance);
   h.sideSpeed=(lane-h.lane)/tick;
   h.lane=lane;h.targetLane=lane;
  }else{
   const profile=isOfficialEighteenTest?
    (h.raceProfile||EIGHTEEN_PACE_PROFILES[i]):
    isOfficialEightTest?EIGHT_PACE_PROFILES[i]:FOUR_PACE_PROFILES[i];
   const progress=h.distance/Math.max(1,activePlan.distance);
   const launch=THREE.MathUtils.clamp((h.distance-180)/540,0,1);
   const late=THREE.MathUtils.clamp((progress-profile.kickStart)/.24,0,1);
   let targetSpeed=profile.early+profile.kick*launch+
    ((i===3||i===7)?late*.22:0);
   if(isOfficialEighteenTest){
    const remaining=Math.max(0,activePlan.distance-h.distance);
    const progress18=h.distance/Math.max(1,activePlan.distance);
    const energy=h.energy??1;
    const tactical=tacticalRaceTarget(h,profile,tactics,activePlan.distance),closing=tactical.closing,fit=tactical.fit;
    targetSpeed=tactical.target;
    // Resilience across distances beyond the runner's inherited preference.
    targetSpeed+=((profile.distanceAbility??5)-5)*.15*balanceWeights.distance*(1-fit);
     // Stamina affects fatigue; acceleration supplies the closing burst.
     targetSpeed+=((profile.staminaAbility??5)-5)*.16*(1-energy)*(balanceWeights.stamina??1);
     targetSpeed+=((profile.accelerationAbility??5)-5)*.085*closing*energy*(balanceWeights.acceleration??1);
    // Changing going is a race condition; 良/5 has zero new effect.
    const wet=GOING_SEVERITY[raceGoingAtStart]??0;
    targetSpeed+=wet*(-.34+((profile.goingAbility??5)-5)*.085*balanceWeights.going);
    // Use unexaggerated course elevation. DISPLAY_RELIEF affects 3D only.
    const next=Math.min(activePlan.distance,h.distance+12);
    const previousDist=Math.max(0,h.distance-12);
    const uphill=THREE.MathUtils.clamp(
     (fieldCenterAt(activePlan,next).p.y-
      fieldCenterAt(activePlan,previousDist).p.y)/
     Math.max(1,next-previousDist)/DISPLAY_RELIEF,0,.045);
    targetSpeed+=((profile.hillAbility??5)-5)*uphill*6.5*balanceWeights.hill;
    // Seeded pace variations preserve the same deterministic 60Hz engine.
    // Early pace pressure varies with role; the end of the race can reverse it.
    if(raceFlowAtStart.mode==='varied'&&h.raceFlow){
     const early=1-THREE.MathUtils.smoothstep(progress18,.18,.65);
     const mid=THREE.MathUtils.clamp(1-Math.abs(progress18-.55)*4,0,1);
     const lateRun=THREE.MathUtils.smoothstep(progress18,
      Math.max(.50,1-570/activePlan.distance),
      Math.max(.68,1-170/activePlan.distance));
     const pressure=profile.role==='逃げ'||profile.role==='先行'?1:.5;
     targetSpeed+=h.raceFlow.early*early+h.raceFlow.middle*mid+
      h.raceFlow.late*lateRun;
    }
    // Settling and release now apply to every role, preserving the registered speed ability.
    const freeProgress=targetSpeed/cornerPathFactor(h.distance,h.lane);
    const blocked=previous.some(o=>o.idx!==h.idx&&!o.finished&&
     o.distance>h.distance&&o.distance-h.distance<16&&
     Math.abs(o.lane-h.lane)<2.15&&o.speed+.20<freeProgress);
    h.blockedFor=blocked?(h.blockedFor||0)+tick:
     Math.max(0,(h.blockedFor||0)-tick*1.6);
    if(blocked)h.trafficSeconds=(h.trafficSeconds||0)+tick;
   }
   // 4頭は承認済みの挙動を維持。8頭はより大きな馬群用の独立AI。
   const result=isOfficialEighteenTest?
    eighteenHorseSafeStep(h,previous,tick,targetSpeed):
    isOfficialEightTest?eightHorseSafeStep(h,previous,tick,targetSpeed):
    fourHorseSafeStep(h,previous,tick,targetSpeed);
   let railFrameShift=0,newWidth;
   if(isOfficialEighteenTest){
    const travelled=Math.max(0,result.distance-h.distance);
    const oldWidth=previous[i].trackWidth;
    newWidth=fieldCenterAt(activePlan,result.distance).width;
    railFrameShift=(newWidth-oldWidth)*.5;
    const steeringDelta=result.lane-h.lane-railFrameShift;
    const midDistance=(h.distance+result.distance)/2,
     midLane=(h.lane+result.lane)/2;
    const forward=travelled*cornerPathFactor(midDistance,midLane);
    const physicalStep=Math.hypot(forward,steeringDelta);
    h.pathDistance=(h.pathDistance||0)+physicalStep;
    h.pathExtraMeters=h.pathDistance-result.distance;
    if(Math.abs(cornerDataAt(midDistance).kappa)>.0015)
     h.curveTravel=(h.curveTravel||0)+physicalStep;
    // Effort uses physical path speed rather than centreline progress.
    const earlyShare=Math.max(0,1-(h.distance/activePlan.distance)/.70);
    const composure=1-((profile.composureAbility??5)-5)*.06*balanceWeights.composure*earlyShare;
    const cost=tacticalEnergyCost({h,profile,context:tactics,snapshot:previous,distance:activePlan.distance,physicalStep,forward,tick,composure});
    // Exhausted horses continue to accumulate fatigue instead of being
    // protected forever by the previous artificial 2% reserve floor.
    const nextEnergy=(h.energy??1)-cost;
    h.fatigueDebt=Math.min(.30,(h.fatigueDebt??0)+Math.max(0,-nextEnergy));
    h.energy=THREE.MathUtils.clamp(nextEnergy,0,1);
   }
   // Compare the old and new widths BEFORE committing the new distance.
   // A shift of the lane coordinate origin is not a real steering motion.
   const lateralVelocity=(result.lane-h.lane-railFrameShift)/tick;
   h.distance=result.distance;h.speed=result.speed;
   if(isOfficialEighteenTest){
    // Dampen one-frame steering reversals in the 3D horse orientation;
    // actual race position and collision geometry remain unchanged.
    h.smoothedSideSpeed=THREE.MathUtils.lerp(
     h.smoothedSideSpeed??0,lateralVelocity,Math.min(1,tick*6));
    h.sideSpeed=h.smoothedSideSpeed;
   }else h.sideSpeed=lateralVelocity;
   h.lane=result.lane;h.targetLane=result.lane;
   // 現在位置からおおよそのレーンを表示。目標は常に最内0。
   const widthNow=isOfficialEighteenTest?newWidth:fieldCenterAt(activePlan,h.distance).width;
   const currentSlot=THREE.MathUtils.clamp(Math.round(
    (fourHorseInnerLane(widthNow)-h.lane)/PAIR_LANE_SPACING),0,3);
   h.slot=Math.min(h.slot,currentSlot);
  }
  if(isOfficialEighteenTest&&h.last600StartTime===null){
   const marker=activePlan.distance-600;
   if(h.prevDistance<marker&&h.distance>=marker){
    const ratio=THREE.MathUtils.clamp(
     (marker-h.prevDistance)/Math.max(1e-9,h.distance-h.prevDistance),0,1);
    h.last600StartTime=raceElapsed-tick+ratio*tick;
   }
  }
  if(h.distance>=activePlan.distance){
   h.finished=true;
   // 18-horse mode: resolve crossing time INSIDE the current 1/60s tick.
   // The movement/AI step already clamps distance to the goal; the
   // unclamped crossing displacement is h.speed*tick.
   if(isOfficialEighteenTest){
    const remaining=Math.max(0,activePlan.distance-h.prevDistance);
    const travelThisTick=Math.max(1e-9,h.speed*tick);
    const fraction=THREE.MathUtils.clamp(remaining/travelThisTick,0,1);
    h.finishTime=raceElapsed-tick+fraction*tick;
   }else{
    h.finishTime=raceElapsed;
   }
   h.postDistance=0;
   raceFinished.push(h.number);
  }
 }
 if(isOfficialEighteenTest){for(const h of raceHorses)updatePassAudit(h,raceHorses);captureRaceAnalysis();}
}
