const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=path.resolve(__dirname,'../public');
const harness='<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ui.css"><main class="wrap" id="root"></main><script type="module">import {mountIntro} from "/modules/intro/index.js";let leave;window.mount=()=>{leave?.();leave=mountIntro(root,{go:r=>{window.destination=r;leave?.();}})};window.teardown=()=>{leave?.();leave?.()};mount();</script></html>';
const server=http.createServer(async(req,res)=>{
 try{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(harness);}
  const p=path.join(base,route);
  if(!p.startsWith(base+path.sep)) throw Error();
  const b=await fs.readFile(p);
  res.setHeader('Content-Type',({'.js':'text/javascript','.mp4':'video/mp4','.png':'image/png','.css':'text/css'})[path.extname(p)]||'application/octet-stream');
  if(path.extname(p)==='.mp4'){
    res.setHeader('Accept-Ranges','bytes');
    const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    if(m){const lo=Number(m[1]),hi=Math.min(m[2]?Number(m[2]):b.length-1,b.length-1);
      if(lo>hi){res.writeHead(416,{'Content-Range':'bytes */'+b.length});return res.end();}
      res.writeHead(206,{'Content-Range':'bytes '+lo+'-'+hi+'/'+b.length,'Content-Length':hi-lo+1});return res.end(b.subarray(lo,hi+1));}
  }
  res.end(b);
 }catch{res.writeHead(404);res.end();}
});
(async()=>{
 await new Promise((ok,bad)=>server.listen(0,'127.0.0.1',ok).once('error',bad));
 let browser;
 try{
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});const origin='http://127.0.0.1:'+server.address().port;
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(origin);
  await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.18);
  assert(await p.locator('video').evaluate(v=>v.muted&&v.playsInline&&v.videoWidth===432));
  if(process.env.INTRO_SCREENSHOT) await p.screenshot({path:process.env.INTRO_SCREENSHOT});
  await p.locator('[data-audio]').tap();
  assert(await p.locator('video').evaluate(v=>!v.muted));
  await p.locator('[data-play]').tap();
  assert(await p.locator('video').evaluate(v=>v.paused));
  await p.locator('[data-play]').tap();
  await p.waitForFunction(()=>!document.querySelector('video')?.paused);
  const previous=await p.locator('video').elementHandle();
  await p.locator('[data-route=stage]').tap();
  assert.equal(await p.evaluate(()=>window.destination),'stage');
  assert(await previous.evaluate(v=>v.paused&&!v.getAttribute('src')&&!v.isConnected));
  for(const [width,height] of [[320,568],[390,844],[667,375],[1280,780]]){
    await p.setViewportSize({width,height});await p.evaluate(()=>window.mount());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const link of await p.locator('[data-route]').all()){const r=await link.boundingBox();assert(r.width>=44&&r.height>=44);}
    if(width===667){const first=await p.locator('[data-route=stage]').boundingBox();assert(first.y>=0 && first.y+first.height<=height,'First beat must fit on landscape phones');}
  }
  await p.emulateMedia({reducedMotion:'reduce'});await p.evaluate(()=>window.mount());
  assert(await p.locator('video').evaluate(v=>v.paused&&!v.getAttribute('src')&&!!v.poster));
  await p.locator('[data-audio]').tap();await p.waitForFunction(()=>!document.querySelector('video').paused&&!document.querySelector('video').muted);
  await p.locator('[data-route=discover]').tap();assert.equal(await p.evaluate(()=>window.destination),'discover');
  await p.emulateMedia({reducedMotion:'no-preference'});await p.route('**/kingston-at-dusk*.mp4',r=>r.abort());
  await p.evaluate(()=>window.mount());await p.locator('[role=status]').waitFor({state:'visible'});
  await p.locator('[data-route=map]').tap();assert.equal(await p.evaluate(()=>window.destination),'map');await p.evaluate(()=>window.teardown());
  assert.deepEqual(errors,[]);console.log('Intro browser checks passed: playback, audio gesture, pause/replay, all exits, reduced motion, broken media, mobile tap sizes, cleanup.');
 }finally{await browser?.close();await new Promise(ok=>server.close(ok));}
})().catch(error=>{console.error(error);process.exitCode=1;});
