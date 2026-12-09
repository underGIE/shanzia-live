const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

async function main(){
 const url=new URL(process.argv[2]||'http://127.0.0.1:8000/');url.hash='conductor';
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'he-IL'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.soundChecks=[];
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        const analyser=this.context.createAnalyser();analyser.fftSize=1024;
        const run={ctx:this.context,peak:0,significant:0};window.soundChecks.push(run);
        connect.call(this,analyser);
        const samples=new Float32Array(analyser.fftSize);
        const timer=setInterval(()=>{
          if(run.ctx.state==='closed'){clearInterval(timer);return;}
          analyser.getFloatTimeDomainData(samples);
          const peak=samples.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
          run.peak=Math.max(peak,run.peak);if(peak>.005)run.significant++;
        },32);
      }
      return connect.call(this,target,...args);
    };
  });
  await page.goto(url.href);await page.locator('.cd-pad').waitFor();
  assert.equal(await page.evaluate(()=>window.soundChecks.length),0);
  await page.evaluate(()=>{
    window.cues={accent:0,dub:0};const room=document.querySelector('.cd-room');
    new MutationObserver(changes=>{for(const key of ['accent','dub'])if(changes.some(r=>r.attributeName==='data-'+key)&&room.dataset[key]==='true')window.cues[key]++;}).observe(room,{attributes:true,attributeFilter:['data-accent','data-dub']});
  });
  await page.locator('[data-start]').tap();
  await page.waitForFunction(()=>document.querySelector('.cd-room').dataset.playing==='true');
  const session=await page.context().newCDPSession(page),pad=page.locator('.cd-pad');
  const box=await pad.boundingBox();
  const point=(id,x,y)=>({id,x:box.x+box.width*x,y:box.y+box.height*y,force:.7,radiusX:5,radiusY:5});
  const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const origin=await page.evaluate(()=>scrollY);
  await touch('touchStart',[point(1,.5,.59)]);
  for(let i=1;i<=14;i++){
    await touch('touchMove',[point(1,.5+.25*i/14,.59-.34*i/14)]);await sleep(32);
  }
  await page.waitForFunction(()=>Number(document.querySelector('.cd-room').dataset.appliedEnergy)>.65&&Number(document.querySelector('.cd-room').dataset.appliedColor)>.2);
  await page.waitForFunction(()=>Number(document.querySelector('.cd-room').dataset.charge)>.55,{},{timeout:6000});
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>window.cues.accent>0,{},{timeout:7500});
  await touch('touchStart',[point(1,.46,.51)]);
  await touch('touchStart',[point(1,.46,.51),point(2,.54,.51)]);
  assert.equal(await page.locator('.cd-contact:not([hidden])').count(),2);
  for(let i=1;i<=12;i++){
    await touch('touchMove',[point(1,.46-.23*i/12,.51),point(2,.54+.23*i/12,.51)]);await sleep(32);
  }
  await page.waitForFunction(()=>Number(document.querySelector('.cd-room').dataset.appliedSpread)>.4,{},{timeout:6000});
  await touch('touchCancel',[]);
  assert.equal(await page.locator('.cd-contact:not([hidden])').count(),0);
  await touch('touchStart',[point(1,.84,.5)]);
  for(let i=1;i<=38;i++){
    const angle=i*Math.PI*2/34;
    await touch('touchMove',[point(1,.5+.34*Math.cos(angle),.5+.34*Math.sin(angle))]);await sleep(33);
  }
  await page.waitForFunction(()=>window.cues.dub>0,{},{timeout:7500});
  await touch('touchEnd',[]);
  assert(Math.abs((await page.evaluate(()=>scrollY))-origin)<=2,'pad changed page scroll');
  await page.locator('[data-stop]').tap();
  await page.waitForFunction(()=>document.querySelector('.cd-room').dataset.playing==='false');
  await page.waitForFunction(()=>window.soundChecks.every(r=>r.ctx.state==='closed'));
  await page.locator('[data-start]').tap();
  await page.waitForFunction(()=>window.soundChecks.some(r=>r.ctx.state==='running'&&r.significant>2));
  await page.locator('[data-exit]').tap();
  await page.waitForFunction(()=>!document.querySelector('.cd-pad'));
  await page.waitForFunction(()=>window.soundChecks.every(r=>r.ctx.state==='closed'));
  const sound=await page.evaluate(()=>window.soundChecks.map(({peak,significant})=>({peak,significant})));
  assert(sound.some(s=>s.significant>10&&s.peak>.01),'expected sustained live audio');
  assert(sound.every(s=>s.peak<=1.001),'unexpected clipped meter');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({verified:['single-finger energy and harmonic color','held release landed','two-finger spread','cancel clears contacts','circular dub throw','fixed page during touch','audio stopped on stop and on exit'],sound}));
 }finally{await browser.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
