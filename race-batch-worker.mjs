import {batchSeed,createBatchTotals,addBatchResult,summarizeBatch,runBatchRace} from './race-batch-core.mjs?v=hanshin1-5';
self.onmessage=({data})=>{
 let totals=null;
 try{
  const {config,count}=data;if(![1,10,100,1000].includes(count))throw Error('実行回数が不正です');
  totals=createBatchTotals(config);
  for(let i=0;i<count;i++){
   const diagnostics={};
   addBatchResult(totals,runBatchRace(config,batchSeed(config.seed,i,config.mode),diagnostics),diagnostics);
   if(i===0||i===count-1||(i+1)%Math.max(1,Math.floor(count/100))===0)self.postMessage({type:'progress',result:summarizeBatch(totals)});
  }
  self.postMessage({type:'done',result:summarizeBatch(totals)});
 }catch(e){self.postMessage({type:'error',message:String(e.message||e),result:totals?summarizeBatch(totals):null})}
};
