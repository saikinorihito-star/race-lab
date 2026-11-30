// Shared settings panel, independent worker; textContent for all user names.
export function mountRaceBatch(panel,getConfig){
 const by=id=>panel.querySelector('[data-batch="'+id+'"]');
 const count=by('count'),start=by('start'),stop=by('stop'),status=by('status'),progress=by('progress'),rows=by('rows'),summary=by('summary'),conditions=by('conditions'),roleRows=by('roleRows');
 let worker=null,last=null,requested=0;
 const fmt=v=>Number.isFinite(v)?v.toFixed(2):'—';
 const unit=(v,s)=>Number.isFinite(v)?fmt(v)+s:'—';
 function row(parent,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}parent.append(tr)}
 function render(result){
  if(!result)return;last=result;progress.value=result.completed;
  summary.textContent=result.completed+'回完走｜平均勝ち時計 '+fmt(result.averageWinningTime)+'秒';
  rows.replaceChildren();
  for(const r of result.rows)row(rows,[r.number+' '+r.name,r.role,r.wins+'回',fmt(r.winRate)+'%',fmt(r.top3Rate)+'%',fmt(r.averageRank),unit(r.averageTime,'秒'),unit(r.averageTraffic,'秒'),unit(r.averagePassAttempts,'回')]);
  roleRows.replaceChildren();
  for(const r of result.roles||[])row(roleRows,[r.role,r.horseStarts,r.wins,fmt(r.winRate)+'%',fmt(r.top3Rate)+'%',fmt(r.averageRank),unit(r.averageTraffic,'秒'),unit(r.averagePassAttempts,'回')]);
 }
 function finish(message){worker?.terminate();worker=null;start.disabled=false;stop.disabled=true;status.textContent=message}
 start.onclick=()=>{
  if(worker)return;
  try{
   const config=getConfig();requested=Number(count.value);if(config.mode==='standard'&&requested>1)throw Error('固定モードは毎回同じ結果です。展開をリアル等に変更するか1回を選んでください。');
   conditions.textContent=(config.venue==='tokyo'?'東京 芝A':'中山 芝'+config.rail)+' '+config.distance+'m｜'+config.ratings.length+'頭｜'+config.mode+' / '+config.pace+' / '+config.going+'｜開始seed '+config.seed+(config.venue==='tokyo'?'｜地形0.25m間隔の近似':'');
   last=null;rows.replaceChildren();roleRows.replaceChildren();summary.textContent='集計中';progress.max=requested;progress.value=0;
   worker=new Worker(new URL('./race-batch-worker.mjs?v=2',import.meta.url),{type:'module'});
   start.disabled=true;stop.disabled=false;status.textContent='計算中：0 / '+requested+'回';
   worker.onmessage=({data})=>{render(data.result);if(data.type==='done')finish('完了：'+data.result.completed+' / '+requested+'回');else if(data.type==='error')finish('中断：'+data.message);else status.textContent='計算中：'+data.result.completed+' / '+requested+'回'};
   worker.onerror=()=>finish('計算処理の読み込みまたは実行に失敗しました。');
   worker.postMessage({config,count:requested});
  }catch(e){finish(e.message)}
 };
 stop.onclick=()=>finish('中止：'+(last?.completed||0)+' / '+requested+'回（完走済み集計のみ）');
 window.addEventListener('pagehide',()=>{if(worker)finish('画面移動により中止')});
}
