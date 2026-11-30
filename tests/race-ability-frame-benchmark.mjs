// Repeatable paired comparison of traffic ability and gate position.
// Run: node tests/race-ability-frame-benchmark.mjs [traffic|frame|all] [full]
// Diagnostic benchmark, not calibration against real JRA race results.
import {createNakayamaRace} from '../nakayama-race-engine.mjs';
import {summarizePassAudit} from '../race-pass-audit.mjs';
const roles=['逃げ','先行','差し','追込'];
const base=(distance,id)=>({role:roles[id%4],preferredDistance:distance,speed:5,stamina:5,acceleration:5,course:5,distance:5,composure:5,traffic:5,going:5,hill:5,start:5,startRisk:1});
export function benchmarkCase(kind,distance,seed,reverse,count=8){
 if(![8,16,18].includes(count))throw Error('invalid comparison field size');
 const identities=Array.from({length:count},(_,i)=>kind==='frame'&&reverse?count-1-i:i);
 if(!['traffic','frame'].includes(kind))throw Error('unknown benchmark');
 const ratings=identities.map((id,i)=>kind==='traffic'?{...base(distance,id),speed:4+id%3,stamina:5+id%3,traffic:i%2===Number(reverse)?10:1}:base(distance,id));
 const race=createNakayamaRace({rail:'A',distance,count,seed,mode:'real',ratings,identities});
 let ticks=0;while(!race.finished&&ticks<32000){race.step();ticks++}
 if(!race.finished||race.horses.some(h=>!h.finished||!Number.isFinite(h.finishTime)))throw Error('unfinished benchmark');
 const ranks=new Map(race.result().map((h,i)=>[h.number,i+1]));
 const group=kind==='traffic'?h=>h.idx%2===Number(reverse):h=>h.number<=count/2;
 const summarize=horses=>{
  const a=summarizePassAudit(horses);
  if(a.attempts!==a.success+a.unsuccessful+a.untracked+a.pending||a.pending!==0)throw Error('inconsistent passing telemetry');
  return {horses:horses.length,rank:horses.reduce((s,h)=>s+ranks.get(h.number),0),time:horses.reduce((s,h)=>s+h.finishTime,0),attempts:a.attempts,success:a.success,evaluated:a.evaluated,trafficSeconds:a.trafficSeconds};
 };
 return {kind,distance,seed,reverse,count,ticks,first:summarize(race.horses.filter(group)),second:summarize(race.horses.filter(h=>!group(h)))};
}
export function aggregateBenchmark(rows,key){
 const total={horses:0,rank:0,time:0,attempts:0,success:0,evaluated:0,trafficSeconds:0};
 for(const row of rows)for(const k of Object.keys(total))total[k]+=row[key][k];
 return {...total,meanRank:total.horses?total.rank/total.horses:null,meanTime:total.horses?total.time/total.horses:null,meanTrafficSeconds:total.horses?total.trafficSeconds/total.horses:null,successRate:total.evaluated?total.success/total.evaluated:null};
}
export function runBenchmark(kind,cases=kind==='traffic'?[[1600,47],[2000,83],[2000,1],[1600,2]]:[[1600,47],[2000,83]]){
 if(!['traffic','frame'].includes(kind))throw Error('unknown benchmark');
 const rows=cases.flatMap(([distance,seed,count=8])=>[false,true].map(reverse=>benchmarkCase(kind,distance,seed,reverse,count)));
 return {kind,labels:kind==='traffic'?['traffic10','traffic1']:['inner half','outer half'],races:rows.length,first:aggregateBenchmark(rows,'first'),second:aggregateBenchmark(rows,'second'),rows};
}
if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/race-ability-frame-benchmark.mjs')){
 const kind=process.argv[2]||'all';
 if(!['traffic','frame','all'].includes(kind))throw Error('use traffic, frame or all');
 const full=process.argv[3]==='full';
 for(const k of kind==='all'?['traffic','frame']:[kind])console.log(JSON.stringify(runBenchmark(k,full?[[1600,47,16],[2000,83,18]]:undefined),null,2));
}
