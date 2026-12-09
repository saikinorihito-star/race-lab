// Reproduce and locate contact-envelope audit events without changing the simulator.
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';

const [rail='B',distanceText='3600',countText='18',seedText='47',scenario='default']=process.argv.slice(2);
const [distance,count,seed]=[distanceText,countText,seedText].map(Number);
if(!['A','B','C'].includes(rail)||![distance,count,seed].every(Number.isInteger)||!['mixed','default'].includes(scenario)){
 console.error('Usage: node tests/nakayama-contact-report.mjs [A|B|C] [distance] [count] [seed] [mixed|default]');
 process.exit(2);
}
const options={...auditOptions(rail,distance,seed),count};
if(scenario==='mixed')Object.assign(options,{pace:'high',going:'heavy',ratings:Array.from({length:count},(_,i)=>({
 preferredDistance:distance,speed:1+i%10,stamina:10-i%10,startRisk:1+(i*3)%10,traffic:1+(i*7)%10,
 role:['逃げ','先行','中団','差し','追込'][i%5]
}))});
const kinds=['body','worldBody'];
const contacts=Object.fromEntries(kinds.map(kind=>[kind,{first:null,closest:null}]));
const result=auditNakayamaRace(options,undefined,event=>{
 const log=contacts[event.kind];
 log.first??=event;
 if(!log.closest||event.ratio<log.closest.ratio)log.closest=event;
});
console.log(JSON.stringify({scenario,result,contacts},null,2));
if(!result.finished||result.done!==count||['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'].some(key=>result[key]>0))process.exitCode=1;
