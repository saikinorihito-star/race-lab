// Shared settings panel, independent worker; textContent for all user names.
export function mountRaceBatch(panel,getConfig){
 const by=id=>panel.querySelector('[data-batch="'+id+'"]');
 const count=by('count'),start=by('start'),stop=by('stop'),status=by('status'),progress=by('progress'),rows=by('rows'),summary=by('summary'),conditions=by('conditions'),roleRows=by('roleRows'),diagnosticRows=by('diagnosticRows'),diagnosticSummary=by('diagnosticSummary');
 let worker=null,last=null,requested=0;
 const fmt=v=>Number.isFinite(v)?v.toFixed(2):'—';
 const unit=(v,s)=>Number.isFinite(v)?fmt(v)+s:'—';
 function row(parent,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}parent.append(tr)}
 function render(result){
  if(!result)return;last=result;progress.value=result.completed;
  summary.textContent=result.completed+'回完走｜平均勝ち時計 '+fmt(result.averageWinningTime)+'秒';
  rows.replaceChildren();
  for(const r of result.rows)row(rows,[r.number+' '+r.name,r.role,r.wins+'回',fmt(r.winRate)+'%',fmt(r.top3Rate)+'%',fmt(r.averageRank),unit(r.averageTime,'秒'),unit(r.averageTraffic,'秒'),unit(r.averagePassAttempts,'回')]);
  diagnosticRows.replaceChildren();
  const d=result.passDiagnostics||{},reasons={innerCorridor:'内側の空き不足',crossingSafety:'横切る進路に他馬',trackLimit:'コース幅の制約',futureSafety:'移動先の接触リスク',noBlocker:'対象となる前方馬なし',lowBenefit:'混雑改善が不足',outsidePolicy:'外へ出る条件を満たさない'};
  diagnosticSummary.textContent='進路検討 '+(d.evaluations||0)+'回｜採用 '+(d.chosen||0)+'回｜候補なし '+(d.noChoice||0)+'回';
  for(const [key,label] of Object.entries(reasons).sort((a,b)=>(d[b[0]]||0)-(d[a[0]]||0)))row(diagnosticRows,[label,(d[key]||0).toLocaleString('ja-JP')]);
  roleRows.replaceChildren();
  for(const r of result.roles||[])row(roleRows,[r.role,r.horseStarts,r.wins,fmt(r.winRate)+'%',fmt(r.top3Rate)+'%',fmt(r.averageRank),unit(r.averageTraffic,'秒'),unit(r.averagePassAttempts,'回')]);
 }
 function finish(message){worker?.terminate();worker=null;start.disabled=false;stop.disabled=true;status.textContent=message}
 start.onclick=()=>{
  if(worker)return;
  try{
   const config=getConfig();requested=Number(count.value);if(config.mode==='standard'&&requested>1)throw Error('固定モードは毎回同じ結果です。展開をリアル等に変更するか1回を選んでください。');
   conditions.textContent=(config.venue==='tokyo'?'東京 芝A':(config.venue==='kyoto'?'京都':config.venue==='hanshin'?'阪神':'中山')+' 芝'+config.rail)+' '+config.distance+'m｜'+config.ratings.length+'頭｜'+config.mode+' / '+config.pace+' / '+config.going+'｜開始seed '+config.seed+(config.venue==='tokyo'?'｜地形0.25m間隔の近似':'');
   last=null;rows.replaceChildren();roleRows.replaceChildren();diagnosticRows.replaceChildren();diagnosticSummary.textContent='集計中';summary.textContent='集計中';progress.max=requested;progress.value=0;
   worker=new Worker(new URL('./race-batch-worker.mjs?v=kyoto1',import.meta.url),{type:'module'});
   start.disabled=true;stop.disabled=false;status.textContent='計算中：0 / '+requested+'回';
   worker.onmessage=({data})=>{render(data.result);if(data.type==='done')finish('完了：'+data.result.completed+' / '+requested+'回');else if(data.type==='error')finish('中断：'+data.message);else status.textContent='計算中：'+data.result.completed+' / '+requested+'回'};
   worker.onerror=()=>finish('計算処理の読み込みまたは実行に失敗しました。');
   worker.postMessage({config,count:requested});
  }catch(e){finish(e.message)}
 };
 stop.onclick=()=>finish('中止：'+(last?.completed||0)+' / '+requested+'回（完走済み集計のみ）');
 window.addEventListener('pagehide',()=>{if(worker)finish('画面移動により中止')});
}
