import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const code=read('race-venue-navigation.js');
const tokyo='https://example.test/race-lab/tokyo-turf-a-elevation-rebuild.html?group=18';
function page({url=tokyo,standalone=false,host}={}){
 const location=new URL(url),calls=[],children=[],classes=new Set(),events={};
 location.assign=target=>calls.push(['navigate',new URL(target,location).href]);
 location.reload=()=>calls.push(['reload',location.href]);
 const context={URL,URLSearchParams,location,matchMedia:()=>({matches:false}),navigator:{standalone},history:{replaceState(_state,_title,hash){location.hash=hash;}},
  document:{documentElement:{classList:classes},body:{append(n){children.push(n);}},addEventListener(type,fn){events[type]=fn;},
   createElement(tag){return {tag,replaceWith(n){children.splice(children.indexOf(this),1,n);}};}},
 };
 context.window=context;context.top=host?.context??context;context.parent=context.top;
 runInNewContext(code,context);
 events.DOMContentLoaded?.();
 return {context,calls,children,classes,location,nav:context.raceVenueNavigation};
}
test('browser tab uses ordinary venue URLs while legacy standalone retains the installed path',()=>{
 const browser=page();browser.nav.select('hanshin');
 assert.match(browser.calls[0][1],/nakayama-course-preview\.html\?venue=hanshin/);
 const installed=page({standalone:true});installed.nav.select('nakayama');
 assert.deepEqual(installed.calls,[['reload',tokyo+'#race-venue=nakayama']]);
 assert.equal(installed.nav.select('invalid'),false);
});
test('standalone shell replaces the sole racing frame on Nakayama → Hanshin → Tokyo',()=>{
 const host=page({standalone:true,url:tokyo+'#race-venue=nakayama'});
 assert.equal(host.nav.shell,true);
 assert.equal(host.children.length,1);assert.match(host.children[0].src,/nakayama-course-preview\.html/);
 const nak=page({url:host.children[0].src,host});
 assert.equal(nak.nav.shell,false);assert.ok(nak.classes.has('ios-standalone'));
 nak.nav.select('hanshin');
 assert.equal(host.children.length,1);assert.equal(host.location.pathname,new URL(tokyo).pathname);
 assert.match(host.children[0].src,/venue=hanshin/);assert.deepEqual(nak.calls,[]);
 const han=page({url:host.children[0].src,host});han.nav.select('tokyo');
 assert.equal(host.children.length,1);assert.equal(host.location.hash,'#race-venue=tokyo');assert.match(host.children[0].src,/tokyo-turf-a-elevation-rebuild\.html/);
});
test('both replay entries use the standalone manifest and one direct selector for all venues',()=>{
 const manifest=JSON.parse(read('race-replay.webmanifest'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');
 for(const name of ['tokyo-turf-a-elevation-rebuild.html','nakayama-course-preview.html']){
  const html=read(name);assert.match(html,/rel="manifest" href="\.\/race-replay\.webmanifest"/);
  assert.match(html,/id="watchVenuePicker"[^>]*><option value="tokyo">東京<\/option><option value="nakayama">中山<\/option><option value="hanshin">阪神/);
  assert.match(html,/if\(!raceVenueNavigation\.shell\)\{/);
  assert.doesNotThrow(()=>new Function('(async()=>{'+html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import[^;]+;\s*$/gm,'')+'})'));
 }
});
