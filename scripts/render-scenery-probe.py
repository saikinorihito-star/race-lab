"""Opt-in, local browser probe; never upload the user's model.

Requires Python Playwright, a local Chromium, an unpacked Three.js r173 npm
package, and the user's approved Design01 GLB. See docs/RENDER_PERFORMANCE.md.
This measures CPU-side scene updates, not GPU rendering or live FPS.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlencode, urlparse

from playwright.sync_api import sync_playwright

PROBE = """
const sceneUpdate=scene.updateMatrixWorld.bind(scene);
// Skip just the GPU work. Bring up the actual scene, controls and rigs.
renderer.render=()=>{};
window.measureSceneUpdates=()=>{
  const nodes=[];
  scene.traverse(o=>{if(o!==scene)nodes.push([o,o.updateMatrixWorld,Object.hasOwn(o,'updateMatrixWorld')]);});
  let visits=0;
  for(const [o,fn] of nodes)o.updateMatrixWorld=function(force){visits++;return fn.call(this,force)};
  try{sceneUpdate(true);}
  finally{for(const [o,fn,own] of nodes){if(own)o.updateMatrixWorld=fn;else delete o.updateMatrixWorld;}}
  const saved=nodes.filter(([, ,own])=>own);
  const matrices=nodes.map(([o])=>[o,o.matrixWorld.elements.slice(),o.visible]);
  function setMode(useCache){
    for(const [o,fn] of saved)o.updateMatrixWorld=useCache?fn:Object.getPrototypeOf(o).updateMatrixWorld;
  }
  function sample(useCache){
    setMode(useCache);
    const t=performance.now();
    for(let i=0;i<300;i++)sceneUpdate(true);
    return (performance.now()-t)/300;
  }
  const timings=[];
  let identicalWorldTransforms;
  try{
    setMode(false);sceneUpdate(true);
    identicalWorldTransforms=matrices.every(([o,m,visible])=>o.visible===visible&&m.every((x,i)=>Object.is(x,o.matrixWorld.elements[i])));
    if(saved.length)for(let i=0;i<13;i++){
      let before,after;
      if(i%2){after=sample(true);before=sample(false)}else{before=sample(false);after=sample(true)}
      if(i>=2)timings.push({withoutCache:before,withCache:after});
    }
  }finally{setMode(true);}
  return {visits,objects:nodes.length,identicalWorldTransforms,timings};
};
"""


def measure(browser, args, venue):
    tokyo = venue == "tokyo"
    filename = "tokyo-turf-a-elevation-rebuild.html" if tokyo else "nakayama-course-preview.html"
    params = {"relief": 3, "model": "design01", "group": 18} if tokyo else {"group": "full", "venue": venue}
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, device_scale_factor=1, service_workers="block")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    prefix = "https://cdn.jsdelivr.net/npm/three@0.173.0/"

    def local_three(route):
        path = Path(urlparse(route.request.url).path).relative_to("/npm/three@0.173.0")
        route.fulfill(path=args.three / path, content_type="text/javascript",
                      headers={"Access-Control-Allow-Origin": "*"})

    def instrument(route):
        response = route.fetch()
        marker = "function animate("
        html = response.text()
        if html.count(marker) != 1:
            raise RuntimeError("Unexpected animation entry point")
        route.fulfill(response=response, body=html.replace(marker, PROBE + marker, 1))

    # The probe uses a fresh, local profile and never runs model or settings
    # sync. Optional remote audio and sync requests are irrelevant here.
    page.route("https://**/*", lambda route: local_three(route)
               if route.request.url.startswith(prefix) else route.abort())
    page.route("**/" + filename + "?*", instrument)
    try:
        page.goto(args.url.rstrip("/") + "/" + filename + "?" + urlencode(params),
                  timeout=60000, wait_until="domcontentloaded")
        page.wait_for_function("typeof window.measureSceneUpdates==='function'")
        if not tokyo:
            page.wait_for_function("!document.querySelector('#watchModelPick').disabled")
        page.locator("#design01File" if tokyo else "#modelFile").set_input_files(args.model)
        selector = "#stageStartBtn" if tokyo else "#watchPlay"
        play = page.locator(selector)
        page.wait_for_function(f"!document.querySelector('{selector}').disabled", timeout=90000)
        idle = page.evaluate("measureSceneUpdates()")
        play.click()
        page.wait_for_function(f"document.querySelector('{selector}').textContent.includes('一時停止')")
        page.wait_for_timeout(1000)
        moving = page.evaluate("measureSceneUpdates()")
        field = page.evaluate("raceLabPerformance().main.total")
        play.click()
        page.wait_for_function(f"document.querySelector('{selector}').textContent.includes('再開')")
        if errors or field != (16 if venue == "nakayama" else 18):
            raise RuntimeError(f"{venue}: unexpected field ({field}) or JS errors ({errors})")
        if not idle["identicalWorldTransforms"] or not moving["identicalWorldTransforms"]:
            raise RuntimeError(f"{venue}: scenery world matrices changed")
        return dict(venue=venue, field=field, idle=idle, moving=moving)
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="Local HTTP checkout URL")
    parser.add_argument("--chrome", required=True, type=Path)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--three", required=True, type=Path)
    args = parser.parse_args()
    if urlparse(args.url).hostname not in {"127.0.0.1", "localhost", "::1"}:
        parser.error("Only loopback checkouts are supported")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chrome, args=["--no-sandbox", "--use-gl=angle",
                                         "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        results = [measure(browser, args, v) for v in ["tokyo", "nakayama", "hanshin", "kyoto"]]
        browser.close()
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
