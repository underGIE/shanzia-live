const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const publicDir = path.resolve(__dirname, '../public');
const harness = `<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ui.css"><header class="mast"><div class="wrap top-line">Shanzia</div></header><main class="wrap" id="root"></main><nav id="nav" class="navigation"><div class="navin"><a>מפה</a></div></nav><script type="module">
import {mountMusic} from '/modules/music/index.js';
window.events=[]; let teardown;
window.openMusic=(mode,entry,sharedSong)=>{teardown?.();teardown=mountMusic(document.getElementById('root'),{store:localStorage,sharedSong,backRoute:window.testOrigin,backLabel:window.testOrigin?'חזרה לגילוי':null,shareSong:(song,name)=>window.shared={song,name},go:r=>{window.route=r;teardown?.()},award:(...args)=>window.events.push(args)},mode,entry)};
openMusic('stage');
</script></html>`;
const type = {'.js':'text/javascript','.css':'text/css','.png':'image/png'};
const server = http.createServer(async (req,res)=>{
  if(req.url==='/') {res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(harness);}
  const file=path.resolve(publicDir,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(publicDir+path.sep)){res.writeHead(403);return res.end();}
  try {res.setHeader('Content-Type',type[path.extname(file)] || 'application/octet-stream');res.end(await fs.readFile(file));}
  catch {res.writeHead(404);res.end();}
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
      args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.locator('.mu-performer').first().waitFor();
    assert.equal(await page.locator('.mu-performer').count(),6);
    await page.waitForFunction(()=>[...document.querySelectorAll('.mu-performer canvas')].every(c=>c._frames?.length===3));
    assert(await page.evaluate(()=>[...document.querySelectorAll('.mu-performer canvas')].every(c=>c._frames[0].data.some((v,i)=>v!==c._frames[1].data[i]))));
    await page.waitForFunction(()=>[...document.querySelectorAll('.mu-performer img')].every(i=>i.complete && i.naturalWidth>0));
    const range=async(id,value)=>page.locator('[data-range="'+id+'"]').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},value);
    const click=(action)=>page.locator('[data-action="'+action+'"]').first().tap();
    const layout=async()=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Document overflows horizontally');
      for (const n of await page.locator('.mu-performer').all()) {
        const box=await n.boundingBox(); assert(box.width>=44 && box.height>=44,'Performer target too small');
      }
    };
    await layout();
    const open=async(mode,entry)=>page.evaluate(([m,e])=>openMusic(m,e),[mode,entry]);
    const pro=()=>page.locator('[data-action=view][data-id=pro]').tap();
    const named=async(name)=>{await click('name');await page.locator('[data-title]').fill(name);await page.locator('.mu-save-form button').tap();await page.locator('[data-action=handoff]').last().waitFor();assert.equal(await page.locator('.mu-tape-name strong,.mu-current-title').innerText(),name,'The open editor must show the saved name while its receipt is visible');assert(await page.locator('dialog h2').evaluate(el=>document.activeElement===el));};
    const rec=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('music.library'))[0]);
    const seeDock=async()=>assert(await page.locator('.mu-dock-inner').evaluate(d=>{const b=d.getBoundingClientRect(),n=document.querySelector('#nav').getBoundingClientRect();return b.top>=0&&b.bottom<=n.top+1&&b.height>=44;}));
    await seeDock();assert.equal(await page.locator('[data-action=layer][aria-pressed=true]').count(),2);assert(await page.locator('.mu-first-touch').isVisible());
    await page.locator('[data-action=groove][data-id=harbour]').tap();await page.waitForSelector('.mu-live');
    assert.equal(await page.locator('.mu-bpm').innerText(),'68 BPM');
    await page.locator('[data-action=layer][data-id=horns]').tap();await page.waitForFunction(()=>document.querySelector('[data-action=layer][data-id=horns] canvas')?._pose>0);
    assert.equal(await page.locator('.mu-first-touch').count(),0);await click('undo');assert.equal(await page.locator('[data-action=layer][data-id=horns]').getAttribute('aria-pressed'),'false');
    await page.locator('[data-action=layer][data-id=guitar]').tap();await click('section-menu');await page.locator('[data-action=append][data-id=chorus]').tap();
    assert.equal(await page.locator('[data-action=quick-section][aria-pressed=true]').getAttribute('data-index'),'1');
    await named('טייק ראשון');const savedTake=await rec();assert.equal(savedTake.song.bpm,68);assert.equal(savedTake.name,'טייק ראשון');assert(savedTake.song.bars[0].parts.includes('guitar'));assert.equal(savedTake.song.bars[1].type,'chorus');
    await click('share');assert.equal(await page.evaluate(()=>window.shared.name),'טייק ראשון');await click('handoff');assert.equal(await page.evaluate(()=>window.route),'studio/handoff');
    await open('studio','handoff');assert.equal(await page.locator('.mu-tape-name strong').innerText(),'טייק ראשון');await page.locator('[data-action=channel][data-id=guitar]').tap();
    assert.equal(await page.locator('[data-action=solo]').getAttribute('aria-pressed'),'true');await page.selectOption('[data-select=quick-variation]','2');
    await page.locator('[data-action=effect][data-id=tape]').tap();assert.equal(await page.locator('[data-action=solo]').getAttribute('aria-pressed'),'false');
    await named('טייק <דאב>');const mixed=await rec();assert.equal(mixed.song.fx.echo,.82);assert.equal(mixed.song.tracks.guitar.variation,2);assert.deepEqual(mixed.song.bars,savedTake.song.bars);assert.notEqual(mixed.id,savedTake.id);
    const tailEnergy=await page.evaluate(async song=>{
      const {renderWav}=await import('/modules/music/engine.js');song.bars=[{...song.bars[0],bars:1}];
      const tail=async()=>{const pcm=new Int16Array(await (await renderWav(song,16000)).arrayBuffer(),44);const start=Math.ceil((240/song.bpm+.3)*16000);let sum=0;for(let i=start;i<pcm.length;i++)sum+=pcm[i]*pcm[i];return sum;};
      const wet=await tail();song.fx.echo=0;song.fx.spring=0;return [wet,await tail()];
    },mixed.song);assert(tailEnergy[0]>tailEnergy[1]+10000,'The chosen tape preset must create an audible delay tail');
    await click('handoff');assert.equal(await page.evaluate(()=>window.route),'stage/handoff');await open('stage','handoff');assert.equal(await page.locator('.mu-tape-name strong').innerText(),'טייק <דאב>');
    await click('library');assert.equal(await page.locator('[data-action=open-record]').count(),2);await page.locator('[data-action=open-record]').last().tap();assert.equal(await page.locator('.mu-tape-name strong').innerText(),'טייק ראשון');
    await open('jukebox','saved');assert.equal(await page.locator('.mu-turntable h2').innerText(),'טייק <דאב>');assert.equal(await page.locator('[data-action=cut]').first().getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-action=cut]').count(),14);await page.locator('[data-action=cut][data-index="-1"]').tap();assert.equal(await page.locator('.mu-turntable h2').innerText(),'טייק <דאב>');
    await page.locator('[data-action=cut][data-index="-2"]').tap();await page.getByRole('button',{name:'עריכת היצירה'}).tap();assert.equal(await page.evaluate(()=>window.route),'stage/handoff');await open('stage','handoff');assert.equal(await page.locator('.mu-tape-name strong').innerText(),savedTake.name);assert.equal(await page.locator('[data-action=quick-section]').count(),savedTake.song.bars.length);
    await open('jukebox','saved');await click('edit-record');assert.equal(await page.evaluate(()=>window.route),'studio/handoff');await open('studio','handoff');assert.equal(await page.locator('.mu-tape-name strong').innerText(),mixed.name);assert.equal(await page.locator('[data-action=effect][data-id=tape]').getAttribute('aria-pressed'),'true');
    for(const [id,title] of [['needle','Needle at Dawn'],['silver','Silver Antenna'],['last','Last Light Version']]){await open('stage',id);assert.equal(await page.locator('.mu-tape-name strong').innerText(),title);const sections=await page.locator('[data-action=quick-section]').count();assert(sections>=5);assert.equal(await page.locator('.mu-section-count').innerText(),'1 מתוך '+sections);await page.locator('[data-action=quick-section]').last().tap();assert.equal(await page.locator('.mu-section-count').innerText(),sections+' מתוך '+sections);await seeDock();}
    await page.evaluate(()=>window.testOrigin='discover');await open('jukebox','silver');assert.equal(await page.locator('.mu-turntable h2').innerText(),'Silver Antenna');await page.getByRole('button',{name:'חזרה לגילוי'}).tap();assert.equal(await page.evaluate(()=>window.route),'discover');await page.evaluate(()=>window.testOrigin=null);
    await page.evaluate(()=>openMusic('stage','remix',{name:'גרסה משותפת',song:JSON.parse(localStorage.getItem('music.library'))[0].song}));await named('גרסה משותפת');assert.notEqual((await rec()).id,mixed.id);await click('close-dialog');
    await open('stage','saved');assert.equal(await page.locator('.mu-tape-name strong').innerText(),'גרסה משותפת');
    await page.setViewportSize({width:320,height:568});await seeDock();await layout();await page.evaluate(()=>window.scrollTo(0,0));assert(await page.locator('.mu-pads').evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('.mu-dock-inner').getBoundingClientRect().top),'All six instrument names must sit above the fixed dock in the initial 320px viewport');assert(await page.locator('.mu-pad').evaluateAll(pads=>pads.every(p=>{const b=p.getBoundingClientRect();return ['strong','canvas','i'].every(sel=>{const c=p.querySelector(sel).getBoundingClientRect();return c.width>0&&c.height>0&&c.top>=b.top&&c.bottom<=b.bottom&&c.left>=b.left&&c.right<=b.right;});})));await page.locator('[data-action=layer][data-id=keys]').focus();await page.keyboard.press('Enter');assert(await page.locator('[data-action=layer][data-id=keys]').evaluate(el=>el===document.activeElement));
    await page.setViewportSize({width:390,height:844});await open('stage','lantern');
    if(process.env.SHANZIA_SHOTS){await page.screenshot({path:path.join(process.env.SHANZIA_SHOTS,'new-stage-quick.png')});await open('studio','saved');await page.screenshot({path:path.join(process.env.SHANZIA_SHOTS,'new-studio-quick.png')});}
    // An unnamed edit survives an exit, a foreign-link audition and a full page reload.
    await open('stage','silver');await page.locator('[data-action=layer][data-id=horns]').tap();await click('exit');
    const draftRaw=()=>page.evaluate(()=>localStorage.getItem('music.draft.stage'));
    const stageDraft=await draftRaw(), namesBefore=await page.evaluate(()=>localStorage.getItem('music.library'));
    assert.equal(JSON.parse(stageDraft).song.bpm,102);await open('stage','last');await click('play');await page.waitForSelector('.mu-live');await click('exit');assert.equal(await draftRaw(),stageDraft);
    await page.reload();await page.locator('.mu-work').waitFor();assert((await page.locator('.mu-status').innerText()).includes('הטיוטה'));assert.equal(await page.locator('.mu-tape-name strong').innerText(),'Silver Antenna');assert.equal(await page.locator('[data-action=layer][data-id=horns]').getAttribute('aria-pressed'),'true');
    await open('studio','saved');await page.locator('[data-action=effect][data-id=spring]').tap();
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;});
    const sd=await page.evaluate(()=>JSON.parse(localStorage.getItem('music.draft.studio')));assert.equal(sd.song.fx.spring,.85);assert.equal(await draftRaw(),stageDraft);
    await open('studio');assert((await page.locator('.mu-status').innerText()).includes('הטיוטה'));assert.equal(await page.locator('[data-action=effect][data-id=spring]').getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>localStorage.getItem('music.library')),namesBefore);
    await named('טיוטה שהושלמה');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('music.draft.studio'))),null);await click('close-dialog');
    // Exercise the pro controls from an original v1 profile with no named library.
    await page.evaluate(async()=>{localStorage.clear();const {makeSong}=await import('/modules/music/score.js');localStorage.setItem('music.stage',JSON.stringify(makeSong()));openMusic('stage');});
    await pro();
    await page.locator('[data-id="bass"][data-action=artist]').tap();
    await page.selectOption('[data-select=variation]','2'); await range('gain','74');
    assert((await page.locator('[data-action=artist][data-id=bass] img').getAttribute('src')).endsWith('band_bass_1.png'));
    await click('add-section'); await page.selectOption('[data-select=bars]','1');await click('part-track');
    await page.locator('.mu-settings summary').tap(); await named('הסט שלי');await click('close-dialog');
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('music.stage')));
    assert.equal(saved.bars.length,4);assert.equal(saved.bars[3].bars,1);assert.equal(saved.tracks.bass.gain,.74);assert.equal(saved.tracks.bass.variation,2);
    await range('gain','16');await click('library');await click('open-record');assert.equal(await page.locator('[data-range=gain]').inputValue(),'74');
    await click('play');await page.waitForSelector('.mu-live .mu-on');await click('fill');
    const playing=await page.locator('.mu-position').innerText();assert(playing.includes('תיבה'));
    if(process.env.SHANZIA_SHOTS){await page.locator('.mu-heading').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.SHANZIA_SHOTS,'stage-live.png')});}
    await click('play');await named('הסט שלי');await click('close-dialog');
    assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('music.stage')).bars.some(b=>b.fills.length>0)));
    await range('bpm',130);
    for(const part of await page.locator('[data-action=select-section]').all()){
      await part.tap();await page.selectOption('[data-select=bars]','1');
    }
    await click('play');await page.waitForSelector('.mu-live .mu-on');
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const clock=document.querySelector('.mu-clock');let beat=-1,claps=0;
      const timeout=setTimeout(()=>{observer.disconnect();reject(Error('No beat callbacks'));},7000);
      const observer=new MutationObserver(()=>{
        const n=[...clock.children].findIndex(el=>el.classList.contains('mu-on'));
        if(n===beat||n<0)return;beat=n;document.querySelector('[data-action=clap]').click();
        if(++claps>=4){clearTimeout(timeout);observer.disconnect();resolve();}
      });observer.observe(clock,{attributes:true,subtree:true});
    }));
    await page.waitForFunction(()=>window.events.some(e=>e[0]==='music-set'),{},{timeout:15000});
    assert(await page.evaluate(()=>window.events.some(e=>e[0]==='music-pulse')));
    await click('exit');assert.equal(await page.evaluate(()=>window.route),'map');

    await page.evaluate(()=>window.openMusic('studio'));await pro();await layout();
    await page.locator('[data-select=seq-track]').selectOption('bass');
    const cell=page.locator('[data-step="5"]'), before=await cell.getAttribute('aria-pressed');
    await cell.tap();assert.notEqual(await cell.getAttribute('aria-pressed'),before);
    for(const id of ['guitar','keys','horns','perc'])await page.locator('[data-action=studio-mute][data-id="'+id+'"]').tap();
    await click('play');await page.waitForFunction(()=>document.querySelector('.mu-position')?.textContent.includes('תיבה 2/'),{},{timeout:12000});
    await click('check');assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-0').length),1);
    await click('check');assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-0').length),1);
    await click('next-task');await click('check');assert((await page.locator('.mu-status').innerText()).includes('הגיטרה'));
    await page.locator('[data-action=studio-mute][data-id=guitar]').tap();await range('echo',65);await click('check');
    assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-1').length),1);
    await range('filter',45);await range('spring',44);await click('next-task');await page.locator('[data-action=studio-mute][data-id=horns]').tap();await click('check');
    assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-2').length),1);
    await click('next-task');await page.selectOption('[data-select=seq-track]','drums');
    for(const n of [12,13,14,15]){const c=page.locator('[data-step="'+n+'"]');if(await c.getAttribute('aria-pressed')==='true')await c.tap();}
    await click('check');assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-3').length),1);
    await click('next-task');await page.selectOption('[data-select=seq-track]','horns');
    for(let n=0;n<8;n++){const c=page.locator('[data-step="'+n+'"]');if(await c.getAttribute('aria-pressed')==='true')await c.tap();}
    await click('check');assert.equal(await page.evaluate(()=>window.events.filter(e=>e[0]==='music-challenge-4').length),1);
    if(process.env.SHANZIA_SHOTS){await page.locator('.mu-heading').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.SHANZIA_SHOTS,'studio-live.png')});}
    await click('play');
    await page.evaluate(()=>{const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{const stream=await original(constraints);window.testAudioTracks=stream.getTracks();return stream;};});
    await click('voice-start');await page.waitForFunction(()=>document.querySelector('[data-action=voice-stop]')?.textContent.includes('עצירת'));await page.waitForTimeout(700);await click('voice-stop');
    await page.waitForSelector('[data-action=voice-include]');assert(await page.evaluate(()=>window.testAudioTracks.every(t=>t.readyState==='ended')));
    await click('voice-include');assert.equal(await page.locator('[data-action=voice-include]').getAttribute('aria-pressed'),'true');
    await page.locator('.mu-settings summary').tap();await named('מיקס בדיקה');await click('close-dialog');await click('wav');
    const dl=page.locator('.mu-download a');await dl.waitFor({timeout:45000});
    const header=await dl.evaluate(async a=>{const b=await (await fetch(a.href)).arrayBuffer(),dv=new DataView(b);return [new TextDecoder().decode(b.slice(0,4)),dv.getUint16(22,true),dv.getUint32(24,true),dv.getUint16(34,true),b.byteLength];});
    assert.deepEqual(header.slice(0,4),['RIFF',1,32000,16]);assert(header[4]>100000);

    await click('voice-discard');assert.equal(await page.locator('.mu-booth audio').count(),0);
    // A late permission reply cannot reopen a recorder after the page was hidden.
    await page.evaluate(()=>{const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{
        const stream=await real(constraints);
        await new Promise(resolve=>{window.releasePermission=resolve;});
        return stream;
      };window.restoreCapture=()=>{navigator.mediaDevices.getUserMedia=real;};});
    await click('voice-start');await page.waitForFunction(()=>typeof window.releasePermission==='function');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));window.releasePermission();});
    await page.waitForFunction(()=>window.testAudioTracks.every(t=>t.readyState==='ended'));
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));window.restoreCapture();});
    await click('voice-start');await page.waitForFunction(()=>document.querySelector('[data-action=voice-stop]')?.textContent.includes('עצירת'));
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForFunction(()=>window.testAudioTracks.every(t=>t.readyState==='ended'));
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await click('handoff');assert.equal(await page.evaluate(()=>window.route),'stage/handoff');
    await page.evaluate(()=>window.openMusic('stage','handoff'));assert((await page.locator('.mu-status').innerText()).includes('האולפן'));
    await pro();await page.emulateMedia({reducedMotion:'reduce'});await click('play');await page.waitForSelector('.mu-live .mu-on');await page.waitForTimeout(350);
    assert(await page.evaluate(()=>[...document.querySelectorAll('.mu-performer canvas')].every(c=>c._pose===0)));
    await page.evaluate(()=>window.openMusic('jukebox'));await layout();
    assert.equal(await page.locator('.mu-records [data-action=cut]').count(),14);
    await page.locator('[data-action=cut][data-index="-2"]').tap();assert((await page.locator('.mu-turntable h2').innerText()).includes('הסט שלי'));
    await click('play');await page.waitForSelector('.mu-live');
    await page.locator('[data-action=cut][data-index="2"]').tap();await page.waitForSelector('.mu-live');
    assert((await page.locator('.mu-turntable h2').innerText()).includes('Harbour'));
    await click('exit');assert.equal(await page.locator('.mu-room').count(),0);
    const stats=await page.evaluate(async()=>{
      const {makeSong,section,tracks,scoreStep,cuts,totalBars,restoreSong}=await import('/modules/music/score.js');
      const scores = cuts.map(c=>{const s=makeSong(c,true); return JSON.stringify(Array.from({length:totalBars(s)*16},(_,i)=>scoreStep(s,i).map(e=>[e.id,e.voice,e.midi,e.length])));});
      if(new Set(scores).size!==12 || !cuts.every(c=>JSON.stringify(restoreSong(makeSong(c,true)))===JSON.stringify(makeSong(c,true))))throw Error('House score identity/persistence mismatch');
      const {renderWav}=await import('/modules/music/engine.js');
      const song=makeSong();song.bars=[section('chorus',1)];song.fx.echo=0;song.fx.spring=0;
      async function render(){
        const data=await (await renderWav(song,16000)).arrayBuffer(),pcm=new Int16Array(data,44);
        let squares=0,peak=0, crossings=0;
        for(let i=1;i<pcm.length;i++){squares+=(pcm[i]/32768)**2;peak=Math.max(peak,Math.abs(pcm[i])/32768);if(pcm[i]>0&&pcm[i-1]<=0)crossings++;}
        return {rms:Math.sqrt(squares/pcm.length),peak,crossings,bytes:data.byteLength};
      }
      const mix=await render(), stems={};
      for(const {id} of tracks){for(const {id:other} of tracks)song.tracks[other].muted=id!==other;stems[id]=await render();}
      for(const {id} of tracks)song.tracks[id].muted=true;
      const silence=await render();const kick=[];
      song.tracks.drums.muted=false;
      for(let v=0;v<3;v++){song.tracks.drums.variation=v;kick.push(Array.from({length:16},(_,i)=>scoreStep(song,i).some(e=>e.voice==='kick')?i:null).filter(i=>i!==null));}
      return {mix,stems,silence,kick};
    });
    assert(stats.mix.rms>.015 && stats.mix.peak<1,'Mixed WAV must have headroom and signal');
    assert.equal(stats.silence.peak,0);for(const [id,stem] of Object.entries(stats.stems))assert(stem.rms>.0005,id+' silent');
    assert.deepEqual(stats.kick,[[8],[0,8,14],[0,4,8,12]]);assert.deepEqual(errors,[]);
    console.log('Passed: starter grooves, live layers, section loop, undo, named library and v1 saves, automatic drafts and playback-only links, complete handoff, shared remix, fixed dock at 320 and 390 px, studio solo and wet delay tail, WAV, six stems, five challenges, twelve house scores, three rhythms, microphone lifecycle and reduced motion.');console.log(JSON.stringify(stats));
  }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
