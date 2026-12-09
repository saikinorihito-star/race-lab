// Usage: node scripts/race-perf.mjs BASE_CHECKOUT CANDIDATE_CHECKOUT [OUTPUT_DIR]
import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import os from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {percentChange,summarizeMs} from './perf-metrics.mjs';

const ticks=1800, repeats=5, block=30;
const workloads=[
 {rail:'A',distance:2000,count:18,seed:47,mode:'real',pace:'auto',going:'good'},
 {rail:'B',distance:3600,count:18,seed:47,mode:'real',pace:'auto',going:'good'},
];
function rev(root){
 const r=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'});
 if(r.status!==0)throw Error('Expected a Git checkout: '+root);
 return r.stdout.trim();
}
async function version(dir){
 const root=resolve(dir);
 const {createNakayamaRace}=await import(pathToFileURL(join(root,'nakayama-race-engine.mjs')));
 return {revision:rev(root),createNakayamaRace};
}
function sample(createRace,options){
 const ratings=Array.from({length:options.count},(_,i)=>({preferredDistance:options.distance,startRisk:1+i%5,speed:3+i%5,stamina:3+i%5}));
 const t0=performance.now(),race=createRace({...options,ratings}),initMs=performance.now()-t0;
 if(race.horses.length!==options.count)throw Error('Wrong field size');
 const blockMs=[];
 const t=performance.now(),cpu=process.cpuUsage();
 for(let i=0;i<ticks;i+=block){
  const started=performance.now();
  for(let n=0;n<block;n++)race.step();
  blockMs.push(performance.now()-started);
 }
 const wallMs=performance.now()-t;
 const {user,system}=process.cpuUsage(cpu);
 if(race.finished||Math.abs(race.elapsed-ticks/60)>1e-5||race.horses.some(h=>!Number.isFinite(h.distance)||h.distance<=0))
  throw Error('Invalid measured workload');
 return {initMs,wallMs,cpuMs:(user+system)/1000,blockMs};
}
function stats(rows){
 return {init:summarizeMs(rows.map(x=>x.initMs)),simulation:summarizeMs(rows.map(x=>x.wallMs)),
  cpu:summarizeMs(rows.map(x=>x.cpuMs)),blocks:summarizeMs(rows.flatMap(x=>x.blockMs)),samples:rows};
}
function markdown(r){
 const fmt=x=>x.toFixed(2), delta=x=>x>=0?'+'+fmt(x)+'%':fmt(x)+'%';
 return [
 '# Race Lab シミュレーター性能（描画なし）','',
 `Node ${r.host.node} / ${r.host.platform} ${r.host.arch} / ${r.host.cpu}`,
 `基準 \`${r.base}\` / 変更後 \`${r.candidate}\``, '',
 `各条件: ウォームアップ各1回、計測各${r.repeats}回、${r.ticks} tick / 回。比較は参考値で、自動合否には使用しません。`, '',
 '| 中山 条件 | エンジン準備の中央値 (ms) | 走行計算の中央値 (ms) | `30 tick` 区間 p95 (ms) |',
 '|---|---:|---:|---:|',
 ...r.cases.map(x=>{
  const pair=(key,metric,change)=>`${fmt(x.before[key][metric])} → ${fmt(x.after[key][metric])} (${delta(x.changePct[change])})`;
  return `| 芝 ${x.options.rail}${x.options.distance}m・${x.options.count}頭 | ${pair('init','medianMs','init')} | ${pair('simulation','medianMs','simulation')} | ${pair('blocks','p95Ms','p95')} |`;
 }), '', '描画や端末の起動時間・FPSではありません。小さな差は同条件で再計測してください。',''
 ].join('\n');
}
const [baseDir,candidateDir,outDir='perf-results']=process.argv.slice(2);
if(!baseDir||!candidateDir)throw Error('Usage: node scripts/race-perf.mjs BASE_CHECKOUT CANDIDATE_CHECKOUT [OUTPUT_DIR]');
const before=await version(baseDir),after=await version(candidateDir);
const cases=[];
for(const options of workloads){
 const a=[],b=[];
 sample(before.createNakayamaRace,options);
 sample(after.createNakayamaRace,options);
 for(let i=0;i<repeats;i++){
  for(const version of i%2?[after,before]:[before,after]){
   (version===before?a:b).push(sample(version.createNakayamaRace,options));
  }
 }
 const x=stats(a),y=stats(b);
 cases.push({options,before:x,after:y,changePct:{
  init:percentChange(x.init.medianMs,y.init.medianMs),simulation:percentChange(x.simulation.medianMs,y.simulation.medianMs),
  p95:percentChange(x.blocks.p95Ms,y.blocks.p95Ms),
 }});
}
const result={schemaVersion:1,kind:'node-simulation',createdAt:new Date().toISOString(),base:before.revision,candidate:after.revision,
 host:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model??'unknown'},ticks,repeats,block,cases};
mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'timings.json'),JSON.stringify(result,null,2)+'\n');
const md=markdown(result);
writeFileSync(join(outDir,'summary.md'),md);
process.stdout.write(md);
