import test from 'node:test';
import assert from 'node:assert/strict';
import {createConductorScore,createEnsemble} from '../public/modules/conductor/ensemble.js';

function playBar(intent,bar=0){
  const score=createConductorScore(intent);
  return Array.from({length:16},(_,pos)=>score.prepare(bar*16+pos).events);
}
const notes=(frames,id)=>frames.flat().filter(e=>e.id===id).map(e=>e.midi);

test('energy changes the written band, the bass line, kick pattern and end-of-phrase fill',()=>{
  const quiet=playBar({energy:.04},1),loud=playBar({energy:.94},1);
  assert.deepEqual(new Set(quiet.flat().map(e=>e.id)),new Set(['drums','bass']));
  assert.equal(new Set(loud.flat().map(e=>e.id)).size,6);
  assert(loud.flat().length>quiet.flat().length*3);
  assert(notes(loud,'bass').length>notes(quiet,'bass').length);
  const kicks=frames=>frames.flatMap((events,i)=>events.some(e=>e.voice==='kick')?[i]:[]);
  assert.deepEqual(kicks(quiet),[8]);assert.deepEqual(kicks(loud),[0,4,8,12]);
  assert(loud.slice(12).every(frame=>frame.some(e=>e.voice==='rim')));
});

test('five conducting colors move the same diatonic harmony across bass, guitar and horns',()=>{
  const palettes=[-1,-.5,0,.5,1].map(color=>playBar({color,energy:.9}));
  const allowed=new Set([9,11,0,2,4,5,7]);
  for(const id of ['bass','guitar','horns']){
    const each=palettes.map(frames=>notes(frames,id));
    assert.equal(new Set(each.map(n=>n.join(','))).size,5,id);
    for(const pitches of each){assert(pitches.length>0);assert(pitches.every(m=>allowed.has(m%12)),id);}
  }
  for(const frames of palettes){
    const root=notes(frames,'bass')[0]%12;
    const chord=frames.find(events=>events.some(e=>e.id==='guitar')).filter(e=>e.id==='guitar');
    assert(chord.some(e=>e.midi%12===root));
    assert(chord.some(e=>(e.midi%12-root+12)%12===7));
  }
});

test('gesture intent is immediate, ensemble execution is beat-locked and harmony stays pitched',()=>{
  const score=createConductorScore();score.prepare(0);score.gesture({energy:9,color:-9,spread:4});
  assert.deepEqual(score.status().intent,{energy:1,color:-1,spread:1,held:false});
  for(const step of [1,2,3])assert.equal(score.prepare(step).state.applied.color,0);
  assert.deepEqual(score.prepare(4).state.applied,{energy:1,color:-1,spread:1});
  score.gesture({energy:NaN,color:Infinity});assert.equal(score.status().intent.energy,1);assert.equal(score.status().intent.color,-1);
  const narrow=playBar({energy:.9,spread:0}),wide=playBar({energy:.9,spread:1});
  assert.deepEqual(notes(wide,'bass'),notes(narrow,'bass'));
  assert.notDeepEqual(notes(wide,'guitar'),notes(narrow,'guitar'));
  assert(notes(wide,'horns').length>=notes(narrow,'horns').length*2);
});

test('held gesture builds a pickup, release schedules one coordinated hit and a three-step roll',()=>{
  const score=createConductorScore({energy:.16});score.prepare(0);score.gesture({held:true});
  for(let step=1;step<=6;step++)score.prepare(step);
  assert.equal(score.status().charge,.75);
  assert.equal(score.release(),true);assert.equal(score.status().targetStep,8);
  assert.equal(score.cue(),false);assert.equal(score.prepare(7).state.accent,false);
  const hit=score.prepare(8);assert.equal(hit.state.accent,true);
  assert.deepEqual(new Set(hit.events.map(e=>e.id)),new Set(['drums','bass','guitar','horns']));
  assert.equal(score.status().queued,'accent');score.acknowledge(8);assert.equal(score.status().queued,null);
  assert([9,10,11].every(step=>score.prepare(step).events.some(e=>e.voice==='rim')));
  assert.equal(score.prepare(12).state.accent,false);
  score.gesture({held:true});score.prepare(13);assert.equal(score.release(),false);
  score.gesture({held:true});score.prepare(14);score.prepare(15);score.gesture({held:false});assert.equal(score.status().queued,null);
});

test('dub throw opens one two-beat echo pocket on the clock, with an audible space for its tail',()=>{
  const score=createConductorScore({energy:.92,spread:0});score.prepare(0);score.prepare(1);
  assert.equal(score.dubThrow(),true);assert.equal(score.status().dubTargetStep,4);assert.equal(score.dubThrow(),false);
  for(const i of [2,3])assert.equal(score.prepare(i).state.dub,false);
  const start=score.prepare(4);assert.equal(start.state.dubLanded,true);assert(start.mix.fx.echo>.9);
  assert(start.events.some(e=>e.id==='horns'));score.acknowledge(4);
  for(let i=5;i<12;i++){
    assert.equal(score.dubThrow(),false);
    const tick=score.prepare(i);assert.equal(tick.state.dub,true);assert.equal(tick.state.dubLanded,false);
    assert(tick.events.every(e=>['bass','drums'].includes(e.id)));score.acknowledge(i);
  }
  const end=score.prepare(12);assert.equal(end.state.dub,false);assert.equal(end.mix.fx.echo,.11);
  score.acknowledge(12);assert.equal(score.dubThrow(),true);
});

test('stop clears an armed conductor before audio permission or the first downbeat',()=>{
  const updates=[];const band=createEnsemble(s=>updates.push(s));
  band.cue();band.dubThrow();assert(updates.at(-1).queuedDub);
  band.stop();const state=updates.at(-1);assert.equal(state.queued,null);assert.equal(state.queuedDub,false);assert.equal(state.playing,false);
});

test('touch release retries the original suspended audio context and stop cancels pending playback',async t=>{
  const contexts=[];
  class SuspendedContext {
    constructor(){ this.state='suspended';this.resumes=0;this.waiters=[];contexts.push(this); }
    resume(){this.resumes++;return new Promise(resolve=>this.waiters.push(resolve));}
    close(){this.state='closed';this.waiters.forEach(resolve=>resolve());return Promise.resolve();}
  }
  t.mock.method(globalThis,'setInterval',()=>{throw Error('cancelled playback must not run');});
  const previousWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  Object.defineProperty(globalThis,'window',{configurable:true,value:{AudioContext:SuspendedContext}});
  t.after(()=>{
    if(previousWindow)Object.defineProperty(globalThis,'window',previousWindow);
    else delete globalThis.window;
  });
  const band=createEnsemble();
  band.unlock();
  const pending=band.start();
  band.unlock();
  assert.equal(contexts.length,1);
  assert.equal(contexts[0].resumes,2);
  band.stop();
  band.unlock();
  await pending;
  assert.equal(contexts[0].state,'closed');
  assert.equal(contexts[0].resumes,2);
});

// Opt in with SHANZIA_CONDUCTOR_AUDIO=1 and Playwright's Chromium installed.
// CHROMIUM_PATH and PLAYWRIGHT_MODULE follow the project's other device checks.
if(process.env.SHANZIA_CONDUCTOR_AUDIO==='1'){
  test('Chromium renders audible gestures, echoes and a sample-aligned accent through the real graph',async()=>{
    const {createRequire}=await import('node:module');
    const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
    const {createServer}=await import('node:http');
    const {readFile}=await import('node:fs/promises');
    const root=new URL('../public/',import.meta.url);
    const server=createServer(async(req,res)=>{
      if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<button>Play</button>');}
      if(!/^\/modules\/(conductor|music)\/[a-z]+\.js$/.test(req.url)){res.writeHead(404);return res.end();}
      try{res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL(req.url.slice(1),root)));}catch{res.writeHead(404);res.end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    let browser;
    try{
      browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
      const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
      const stats=await page.evaluate(async()=>{
        const {createConductorScore,createEnsemble}=await import('/modules/conductor/ensemble.js');
        const {renderWav}=await import('/modules/music/engine.js');
        const rate=16000;
        async function bounce(intent,action){
          const score=createConductorScore(intent);score.song.bars[0].bars=1;
          const blob=await renderWav(score.song,rate,null,step=>{
            score.acknowledge(step-1);if(step===5&&action)score[action]();return score.prepare(step);
          });
          return new Int16Array(await blob.arrayBuffer(),44);
        }
        const quiet=await bounce({energy:.04}),full=await bounce({energy:.93}),color=await bounce({energy:.93,color:1});
        const open=await bounce({energy:.93,spread:1}),cue=await bounce({energy:.93},'cue'),dub=await bounce({energy:.93},'dubThrow');
        const beat=60/86;const t=step=>Math.floor((.02+beat*step/4)*rate);
        function rms(a,b,start,end){let sum=0;for(let i=start;i<end;i++){const v=(a[i]-(b?.[i]||0))/32768;sum+=v*v;}return Math.sqrt(sum/(end-start));}
        const audible={mixRms:rms(full,null,0,t(16)),peak:full.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0)/32768,
          energyDifference:rms(full,quiet,0,t(16)),colorDifference:rms(color,full,0,t(16)),spreadDifference:rms(open,full,0,t(16)),
          beforeCue:rms(cue,full,0,t(8)-64),afterCue:rms(cue,full,t(8),t(12)),dubTail:rms(dub,null,t(16)+4000,t(16)+12000),normalTail:rms(full,null,t(16)+4000,t(16)+12000)};
        window.updates=[];window.band=createEnsemble(s=>window.updates.push(s));document.querySelector('button').onclick=()=>window.band.start();
        return audible;
      });
      assert(stats.mixRms>.02&&stats.peak<.99);
      assert(stats.energyDifference>.015&&stats.colorDifference>.02&&stats.spreadDifference>.003);
      assert(stats.beforeCue<.0001&&stats.afterCue>.012);assert(stats.dubTail>stats.normalTail*1.8);
      await page.getByRole('button').click();await page.waitForFunction(()=>window.updates.some(s=>s.playing&&s.step>=0));
      await page.evaluate(()=>{window.band.gesture({energy:.95,color:1,spread:.9,held:true});window.band.dubThrow();window.band.cue();});
      await page.waitForFunction(()=>window.updates.some(s=>s.dubLanded&&s.accent&&s.applied.color===1&&s.hits.includes('horns')));
      const before=await page.evaluate(()=>{window.band.stop();return window.updates.length;});await page.waitForTimeout(350);
      assert.equal(await page.evaluate(()=>window.updates.length),before);console.log('Conductor PCM',stats);
    }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  });
}
