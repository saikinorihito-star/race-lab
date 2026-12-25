const {chromium}=require('playwright');
const data=require('./race-turf-cards.json'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'});
 const pg=await ctx.newPage();
 pg.setDefaultTimeout(30000);
 let errors=0;
 pg.on('pageerror',e=>{if(++errors<4)console.log('ERROR:',String(e.stack).slice(0,550))});
 pg.on('console',m=>{if(m.type()==='error'||m.text().includes('発馬機'))console.log('console:',m.text().slice(0,130))});
 await pg.route('https://cdn.jsdelivr.net/npm/three@0.173.0/**',r=>r.fulfill({path:'node_modules/three/'+r.request().url().split('0.173.0/')[1],contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
 await pg.route('https://raw.githubusercontent.com/**',async r=>{
   try{const resp=await r.fetch({timeout:8000});console.log('live feed',resp.status(),resp.headers()['access-control-allow-origin']);if(resp.ok())return r.fulfill({response:resp});}catch(e){console.log(String(e).slice(0,100))}
   return r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})
 });
 await pg.route('http://127.0.0.1:8173/*.html?*',async route=>{
  const res=await route.fetch(),html=await res.text();
  const tokyo=route.request().url().includes('tokyo-turf');
  const probe=tokyo?
    'window.fixture=()=>{for(let i=0;i<18000&&raceFinished.length<OFFICIAL_TEST_COUNT;i++)stepOfficialPair(RACE_TICK);return raceFinished}':
    'window.fixture=()=>{for(let i=0;i<18000&&!multiRace.finished;i++)multiRace.step();return multiRace.result().filter(h=>h.time).map(h=>h.number)}';
  await route.fulfill({response:res,body:html.replace('mountTurfCards({venue', 'mountTurfCards({venue').replace(/(mountTurfCards\(\{venue[^;]*;)/,'$1'+probe+';')})
 });
 const url='http://127.0.0.1:8173/tokyo-turf-a-elevation-rebuild.html?relief=3&model=design01&group=18';
 await pg.goto(url,{waitUntil:'domcontentloaded'});
 for(const c of data.races){
  await pg.locator('#watchRaceName.tcTitle').click();
  await pg.locator('.tcChoices button').filter({hasText:c.name}).click();
  await pg.locator('.tcFoot button:enabled').waitFor();
  if(c===data.races[0]){
   await pg.locator('.tcRunner summary').first().click();
   await pg.locator('.tcRatings select[name=speed]').first().selectOption('9');
   await pg.getByText('芝重賞用に保存').click();
   await pg.getByText('調整済 ▾').first().waitFor();
  }
  console.log(c.name,await pg.locator('.tcRunner').count(),await pg.locator('.tcInfo').textContent());
  await Promise.all([pg.waitForEvent('domcontentloaded'),pg.locator('.tcFoot button').click()]);
  await pg.locator('body.turf-active #watchRosterGrid .watchHorseRow').first().waitFor();
  const actual=await pg.locator('#watchRosterGrid .watchHorseName').allTextContents();
  assert.deepEqual(actual,c.entries.filter(e=>!e[3]).map(e=>e[2]));
  console.log('verified roster',actual.length,await pg.locator('#watchCourse').textContent());
  const finished=await pg.evaluate(()=>window.fixture());console.log('finish',finished.length);assert.equal(finished.length,actual.length);
  assert.equal(await pg.evaluate(()=>localStorage.getItem('race-lab-official-design01-horse-library-v1')),null);

 }
 const c={...data.races[0],venue:'tokyo',source:data.races[0].source.replace('dde0106','dde0105')};
 c.entries[1][3]='取消';
 await pg.evaluate(c=>sessionStorage.setItem('race-lab-active-turf-v1',JSON.stringify({card:c,at:Date.now()})),c);
 await pg.goto(url,{waitUntil:'domcontentloaded'});
 await pg.locator('body.turf-active #watchRosterGrid .watchHorseRow').first().waitFor();
 const order=await pg.evaluate(()=>window.fixture());
 assert.equal(order.length,16);assert.ok(!order.includes(2)&&order.includes(17));console.log('Tokyo finish',order.length);
 console.log('Tokyo test',await pg.locator('#watchRosterGrid .watchHorseFrame').allTextContents(),await pg.locator('#watchCourse').textContent());
 await pg.locator('#watchRaceName.tcTitle').click();
 await pg.getByText('通常に戻る',{exact:true}).click();
 await pg.locator('body:not(.turf-active) .tcEntry').waitFor({state:'attached'});
 assert.equal(errors,0);
 await b.close();
})().catch(e=>{console.log(e);process.exit(1)})
