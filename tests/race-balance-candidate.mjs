// Reproducible, isolated candidate comparison. Does not edit production files.
// Run with Node: node tests/race-balance-candidate.mjs [ability|roles|safety|all] [seed]
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {abilityPair,rolePacePair,ABILITY_CASES} from './race-ability-role-audit.mjs';
import {auditNakayamaRace} from './nakayama-race-audit.mjs';
const root=new URL('../',import.meta.url);
const files=['nakayama-course.mjs','race-pass-audit.mjs','race-tactics-balance-v6.mjs','race-runner-profile.mjs','race-motion-core.mjs','nakayama-race-engine.mjs','tests/race-ability-role-audit.mjs','tests/nakayama-race-audit.mjs'];
const changes={
 'race-runner-profile.mjs':[
 ['early:16+(v.speed-5)*.14*balanceWeights.speed','early:16+(v.speed-5)*.20*balanceWeights.speed'],
 ['1+(v.stamina-5)*.09*balanceWeights.stamina','1+(v.stamina-5)*.065*balanceWeights.stamina']],
 'race-motion-core.mjs':[
 ['*.16*(1-energy)*(balanceWeights.stamina??1)','*.12*(1-energy)*(balanceWeights.stamina??1)'],
 ['*.085*balanceWeights.going','*.13*balanceWeights.going'],
 ['*.10*balanceWeights.start*launchPhase','*.16*balanceWeights.start*launchPhase'],
 ['1-THREE.MathUtils.smoothstep(h.distance,12,110)','1-THREE.MathUtils.smoothstep(h.distance,12,145)']],
 'race-tactics-balance-v6.mjs':[
 ['(.18+.27*hardPace+.36*context.contest+.25*Math.max(0,context.tempo))',"((context.paceKind==='slow'?.08:.18)+.27*hardPace*(context.paceKind==='slow'?.55:1)+.36*context.contest+.25*Math.max(0,context.tempo))"]]
};
const select=process.argv[2]||'all',seeds=process.argv[3]?[Number(process.argv[3])]:[47,83];
if(!['ability','roles','safety','all'].includes(select)||seeds.some(s=>!Number.isInteger(s)||s<1||s>999999))throw Error('invalid options');
const dir=await mkdtemp(join(tmpdir(),'race-balance-candidate-'));
try{
 for(const file of files){
  let code=await readFile(new URL(file,root),'utf8');
  for(const [before,after] of changes[file]||[]){
   if(code.split(before).length!==2)throw Error('candidate baseline has changed: '+file);
   code=code.replace(before,after);
  }
  const path=join(dir,file);await mkdir(dirname(path),{recursive:true});await writeFile(path,code);
 }
 const candidate=await import(pathToFileURL(join(dir,'tests/race-ability-role-audit.mjs')).href);
 const safety=await import(pathToFileURL(join(dir,'tests/nakayama-race-audit.mjs')).href);
 if(['ability','all'].includes(select))for(const seed of seeds)for(const key of ['speed','stamina','start','going']){
  const args=ABILITY_CASES.find(a=>a[0]===key);
  console.log(JSON.stringify({type:'ability',baseline:abilityPair(...args,seed),candidate:candidate.abilityPair(...args,seed)}));
 }
 if(['roles','all'].includes(select))for(const seed of seeds)for(const pace of ['slow','high']){
  console.log(JSON.stringify({type:'roles',baseline:rolePacePair(pace,seed),candidate:candidate.rolePacePair(pace,seed)}));
 }
 if(['safety','all'].includes(select))for(const [rail,distance,count,seed,pace,going] of [['A',1800,16,47,'auto','good'],['A',2000,18,731,'high','heavy']]){
  const ratings=Array.from({length:count},(_,i)=>({role:['逃げ','先行','中団','差し','追込'][i%5],preferredDistance:distance,speed:3+i%5,stamina:3+(i*3)%7,acceleration:3+i%7,going:3+(i*2)%7,start:3+i%5,traffic:i%2?1:10,startRisk:1}));
  const opt={rail,distance,count,seed,mode:'real',pace,going,ratings};
  console.log(JSON.stringify({type:'safety',options:opt,baseline:auditNakayamaRace(opt),candidate:safety.auditNakayamaRace(opt)}));
 }
}finally{await rm(dir,{recursive:true,force:true})}
