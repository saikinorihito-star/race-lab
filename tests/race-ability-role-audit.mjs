// Controlled comparison of ability 1 vs 10, identical registered identity,
// gate, role, pace, seed and opponents' base settings. Every runner has
// one high and one low observation per pair. This is a model diagnostic.
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {defaultHorseAbility,HORSE_ABILITY_KEYS} from '../race-runner-profile.mjs';
const ROLES=['逃げ','先行','中団','差し','追込'];
export const ABILITY_CASES=[
 ['speed',1600,'good','auto'],['stamina',2500,'good','auto'],
 ['acceleration',1600,'good','auto'],['course',2000,'good','auto'],
 ['distance',2500,'good','auto'],['composure',2000,'good','high'],
 ['traffic',2000,'good','auto'],['going',2000,'heavy','auto'],
 ['hill',2000,'good','auto'],['start',1600,'good','auto']
];
export function abilityPair(key,distance,going,pace,seed=47,count=8){
 if(!HORSE_ABILITY_KEYS.includes(key)||count%2!==0)throw Error('invalid pair');
 const identities=Array.from({length:count},(_,i)=>i);
 const weights=Object.fromEntries(HORSE_ABILITY_KEYS.map(k=>[k,1]));
 const runs=[];
 for(const flip of [0,1]){
  const ratings=identities.map(id=>({...defaultHorseAbility(id),role:ROLES[id%5],preferredDistance:key==='distance'?1600:distance,startRisk:1,[key]:id%2===flip?10:1}));
  const r=createNakayamaRace({rail:'A',distance,count,seed,mode:'real',pace,going,ratings,identities,weights});
  let ticks=0;while(!r.finished&&ticks++<36000)r.step();
  if(!r.finished||r.horses.some(h=>!Number.isFinite(h.finishTime)))throw Error('unfinished');
  const ranked=r.result(),rank=new Map(ranked.map((h,i)=>[h.number,i+1]));
  if(rank.size!==count)throw Error('duplicate rank');
  runs.push(r.horses.map(h=>({idx:h.idx,level:ratings[h.idx][key],rank:rank.get(h.number),time:h.finishTime,traffic:h.trafficSeconds||0,startDelay:h.startDelay})));
 }
 let rankGain=0,timeGain=0,trafficGain=0,startDelayGain=0,improved=0,worse=0,highWins=0,lowWins=0;
 for(let i=0;i<count;i++){
  const a=runs[0][i],b=runs[1][i],high=a.level===10?a:b,low=a.level===1?a:b;
  if(high.level!==10||low.level!==1||high.idx!==low.idx)throw Error('unpaired');
  rankGain+=low.rank-high.rank;timeGain+=low.time-high.time;trafficGain+=low.traffic-high.traffic;startDelayGain+=low.startDelay-high.startDelay;
  improved+=Number(high.rank<low.rank);worse+=Number(high.rank>low.rank);highWins+=Number(high.rank===1);lowWins+=Number(low.rank===1);
 }
 return {key,distance,going,pace,seed,count,races:2,meanRankGain:rankGain/count,meanTimeGain:timeGain/count,meanTrafficGain:trafficGain/count,meanStartDelayGain:startDelayGain/count,improved,worse,highWins,lowWins};
}
export function rolePacePair(pace,seed=83,distance=2000,count=10){
 if(count%5!==0)throw Error('need equal role populations');
 const groups=Object.fromEntries(ROLES.map(role=>[role,{n:0,rankSum:0,wins:0,top3:0}]));
 for(const reverse of [false,true]){
  const identities=Array.from({length:count},(_,i)=>reverse?count-1-i:i),ratings=identities.map(id=>({...defaultHorseAbility(id),role:ROLES[id%5],preferredDistance:distance,startRisk:1}));
  const r=createNakayamaRace({rail:'A',distance,count,seed,mode:'real',pace,ratings,identities});let ticks=0;while(!r.finished&&ticks++<36000)r.step();
  if(!r.finished||r.horses.some(h=>!Number.isFinite(h.finishTime)))throw Error('unfinished');
  for(const [i,h] of r.result().entries()){const g=groups[ratings[h.number-1].role];g.n++;g.rankSum+=i+1;g.wins+=Number(i===0);g.top3+=Number(i<3)}
 }
 return {pace,seed,distance,count,races:2,roles:Object.fromEntries(Object.entries(groups).map(([role,g])=>[role,{...g,meanRank:g.rankSum/g.n}]))};
}
if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/race-ability-role-audit.mjs')){
 const seed=Number(process.argv[2]||47);
 for(const args of ABILITY_CASES)console.log(JSON.stringify(abilityPair(...args,seed)));
 for(const pace of ['slow','middle','high'])console.log(JSON.stringify(rolePacePair(pace,seed)));
}
