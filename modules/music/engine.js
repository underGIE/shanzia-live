import { tracks, scoreStep, totalBars } from './score.js';

const frequency = note => 440 * 2 ** ((note - 69)/12);

function noiseBuffer(context, seconds, seed) {
  const data = context.createBuffer(1, Math.ceil(context.sampleRate*seconds), context.sampleRate);
  const channel = data.getChannelData(0);
  let state=seed;
  for (let i=0; i<channel.length; i++) {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    channel[i]=state/2147483648-1;
  }
  return data;
}

function makeGraph(context, song) {
  const mix=context.createGain(), filter=context.createBiquadFilter(), master=context.createGain();
  const limiter=context.createDynamicsCompressor();
  filter.type='highpass'; filter.Q.value=.65;
  limiter.threshold.value=-13; limiter.ratio.value=4; limiter.attack.value=.006; limiter.release.value=.13;
  mix.connect(filter); filter.connect(master); master.connect(limiter); limiter.connect(context.destination);
  const echo=context.createDelay(2), echoSend=context.createGain(), echoTone=context.createBiquadFilter(), feedback=context.createGain();
  echoTone.type='lowpass'; echoTone.frequency.value=2500; feedback.gain.value=.38;
  filter.connect(echoSend); echoSend.connect(echo); echo.connect(echoTone); echoTone.connect(feedback);
  feedback.connect(echo); echoTone.connect(master);
  const spring=context.createConvolver(), reverbSend=context.createGain();
  const impulse=noiseBuffer(context,1.1,127); const chan=impulse.getChannelData(0);
  for(let i=0;i<chan.length;i++) chan[i]*=Math.exp(-8*i/chan.length);
  spring.buffer=impulse; filter.connect(reverbSend); reverbSend.connect(spring); spring.connect(master);
  const channels=Object.fromEntries(tracks.map(t => {
    const gain=context.createGain(); gain.connect(mix); return [t.id,gain];
  }));
  const graph={ context,channels,filter,master,echo,echoSend,reverbSend,noise:noiseBuffer(context,.12,91) };
  applyMix(graph,song,true);
  return graph;
}

function applyMix(g,song,initial=false,time=g.context.currentTime) {
  const set=(param,value) => {
    if(initial) param.value=value;
    else param.setTargetAtTime(value,time,.014);
  };
  for(const t of tracks) set(g.channels[t.id].gain,song.tracks[t.id].muted ? 0 : song.tracks[t.id].gain);
  set(g.master.gain,song.fx.master*.86); set(g.filter.frequency,26*(68**song.fx.filter));
  set(g.echo.delayTime,(60/song.bpm)*.75); set(g.echoSend.gain,song.fx.echo*.6);
  set(g.reverbSend.gain,song.fx.spring*.66);
}

function envelope(ctx,bus,t,attack,duration,level) {
  const env=ctx.createGain();
  env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(Math.max(.0002,level),t+attack);
  env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  env.connect(bus); return env;
}
function oscillator(g,bus,type,hz,t,duration,level,attack=.005,to=hz,brightness=0) {
  const c=g.context, osc=c.createOscillator(), env=envelope(c,bus,t,attack,duration,level);
  osc.type=type; osc.frequency.setValueAtTime(hz,t);
  if(to!==hz) osc.frequency.exponentialRampToValueAtTime(to,t+duration*.76);
  let lp;
  if (brightness) {
    lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(brightness,t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(150,brightness*.22),t+duration*.83);
    osc.connect(lp); lp.connect(env);
  } else osc.connect(env);
  osc.onended=()=>{osc.disconnect(); lp?.disconnect(); env.disconnect();};
  osc.start(t); osc.stop(t+duration+.003);
}
function noise(g,bus,t,duration,level,cutoff,type='highpass') {
  const ctx=g.context, source=ctx.createBufferSource(), tone=ctx.createBiquadFilter();
  const env=envelope(ctx,bus,t,.002,duration,level); source.buffer=g.noise;
  tone.type=type; tone.frequency.value=cutoff; tone.Q.value=.8;
  source.connect(tone); tone.connect(env);
  source.onended=()=>{source.disconnect(); tone.disconnect(); env.disconnect();};
  source.start(t); source.stop(t+duration);
}

function playEvent(graph,event,time,sixteenth) {
  const {voice,midi,velocity,length,id}=event, bus=graph.channels[id], f=frequency(midi);
  const duration=Math.max(.045,sixteenth*length);
  const note=(type,hz,len,level,attack=.005,end=hz,brite=0) =>
    oscillator(graph,bus,type,hz,time,len,level*velocity,attack,end,brite);
  switch(voice) {
    case 'kick':
      note('sine',149,.22,.82,.002,42);
      note('triangle',760,.021,.13,.002,110); break;
    case 'rim':
      note('triangle',760,.077,.32,.002,340);
      note('sine',288,.1,.16,.002,154);
      noise(graph,bus,time,.07,.22*velocity,1510,'bandpass'); break;
    case 'hat': noise(graph,bus,time,.056,velocity*.21,6170); break;
    case 'shaker': noise(graph,bus,time,.094,velocity*.19,3310); break;
    case 'conga': note('sine',216,.16,.56,.003,135);note('triangle',490,.045,.13,.002,300);break;
    case 'tambourine': noise(graph,bus,time,.11,velocity*.30,4000);note('sine',2160,.055,.055,.003);break;
    case 'wood': note('sine',867,.056,.39,.002,665); note('triangle',1640,.038,.07,.002); break;
    case 'bass':
      note('sine',f,duration+.045,.79,.012);
      note('triangle',f*2,duration*.76,.18,.008,f*2,720); break;
    case 'guitar':
      note('sawtooth',f,duration+.027,.15,.003,f,2400);
      note('triangle',f*2,duration*.62,.08,.003); break;
    case 'organ':
      note('sine',f,duration+.065,.3,.018); note('sine',f*2,duration+.04,.13,.012);
      note('sine',f*3,duration*.82,.052,.018); break;
    case 'horn':
      note('sawtooth',f*.996,duration+.075,.25,.028,f,2100);
      note('triangle',f*1.004,duration+.045,.22,.022); break;
  }
}
function schedule(graph,song,step,time,duration,prepared) {
  const events=prepared?.events ?? scoreStep(song,step);
  if(prepared?.mix)applyMix(graph,prepared.mix,false,time);
  const feel=step%2===1 ? song.swing*duration : 0;
  for (const event of events) playEvent(graph,event,time+feel,duration);
  return [...new Set(events.filter(e=>!song.tracks[e.id].muted && song.tracks[e.id].gain>.02).map(e=>e.id))];
}

// A live arrangement can supply events and optional mix automation at the same
// sample-clock time. Its visual state is released only when that step sounds.
export function makeTransport(getSong, onTick, onStop, prepareStep) {
  let context=null, graph=null, timer=null, frame=null, clock=[], active=false, run=0, lastStep=-1, lastTick=null;
  function stop(reason='stopped') {
    const current=context;
    ++run; active=false; context=null; graph=null; clock=[]; lastStep=-1; lastTick=null;
    if(timer!==null) clearInterval(timer); timer=null;
    if(frame!==null) cancelAnimationFrame(frame); frame=null;
    if(current) {
      current.onstatechange=null;
      if(current.state!=='closed') current.close().catch(()=>{});
      onStop(reason);
    }
  }
  async function start(repeat=true,maxSteps=Infinity) {
    if(maxSteps!==Infinity && (!Number.isSafeInteger(maxSteps)||maxSteps<1))throw new RangeError('Preview length must be a positive number of steps');
    if(context) return;
    const ctor=window.AudioContext || window.webkitAudioContext;
    if(!ctor) throw Error('Web Audio אינו זמין בדפדפן הזה');
    const ctx=new ctor(); context=ctx;
    const token=++run;
    try {
      await ctx.resume();
      if(token!==run) return;
      if(ctx.state!=='running') throw Error('יש לגעת שוב בכפתור ההשמעה');
      graph=makeGraph(ctx,getSong()); active=true;
      let step=0, absoluteStep=0, next=ctx.currentTime+.055, end=Infinity;
      const pump=()=>{
        if(token!==run) return;
        const song=getSong(), total=Math.min(totalBars(song)*16,maxSteps), length=60/song.bpm/4;
        // After a long browser stall, resume from now instead of scheduling a burst in the past.
        if(next<ctx.currentTime-.05) next=ctx.currentTime+.012;
        while(next<ctx.currentTime+.12 && Number.isFinite(next)) {
          if(step>=total) {
            if(!repeat) { end=next+.45; next=Infinity; break; }
            step=0;
          }
          const prepared=prepareStep?.(absoluteStep);
          const hits=schedule(graph,song,step,next,length,prepared);
          clock.push({time:next,step,hits,length,...(prepared?{absoluteStep,state:prepared.state}:{})});
          step++;absoluteStep++;next+=length;
        }
        if(ctx.currentTime>=end) stop('finished');
      };
      const paint=()=>{
        if(token!==run) return;
        while(clock.length && clock[0].time<=ctx.currentTime) {
          const entry=clock.shift(); lastStep=entry.step; lastTick=entry; onTick(entry);
        }
        frame=requestAnimationFrame(paint);
      };
      ctx.onstatechange=()=>{
        if(token===run && ctx.state!=='running') stop('interrupted');
      };
      pump(); paint(); timer=setInterval(pump,25);
    } catch(error) {
      if(token===run) stop('error');
      throw error;
    }
  }
  function beatOffset() {
    if (!context || !lastTick) return null;
    const beat=lastTick.length*4;
    const phase=context.currentTime-lastTick.time+(lastTick.step%4)*lastTick.length;
    return ((phase+beat/2)%beat)-beat/2;
  }
  // A touch-drag can create the context before iOS grants user activation.
  // Reuse that same context when a trusted touchend or tap arrives.
  function resumePending() {
    if(context && !active && context.state!=='running' && context.state!=='closed') {
      context.resume().catch(()=>{});
    }
  }
  return { start,stop,beatOffset,resumePending,update:()=>{if(graph) applyMix(graph,getSong());},
    get playing(){return active;}, get currentStep(){return lastStep;} };
}

export async function renderWav(song, rate=32000, voiceBlob=null, prepareStep) {
  const ctor=window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if(!ctor) throw Error('הדפדפן אינו תומך ביצוא שמע');
  const steps=totalBars(song)*16, length=60/song.bpm/4;
  let voice=null;
  if(voiceBlob){
    const decoder=new ctor(1,1,rate);
    voice=await decoder.decodeAudioData(await voiceBlob.arrayBuffer());
  }
  const duration=Math.max(steps*length,voice?.duration||0)+2.2;
  const context=new ctor(1,Math.ceil(duration*rate),rate), graph=makeGraph(context,song);
  if(voice){
    const src=context.createBufferSource(), gain=context.createGain();
    src.buffer=voice;gain.gain.value=.72;src.connect(gain);gain.connect(graph.filter);src.start(.02);
  }
  for(let i=0;i<steps;i++) schedule(graph,song,i,.02+i*length,length,prepareStep?.(i));
  const rendered=await context.startRendering(), pcm=rendered.getChannelData(0);
  const bytes=new ArrayBuffer(44+pcm.length*2), view=new DataView(bytes);
  const write=(offset,str)=>{ for(let i=0;i<str.length;i++) view.setUint8(offset+i,str.charCodeAt(i)); };
  write(0,'RIFF'); view.setUint32(4,bytes.byteLength-8,true); write(8,'WAVE'); write(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
  view.setUint32(24,rate,true); view.setUint32(28,rate*2,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
  write(36,'data'); view.setUint32(40,pcm.length*2,true);
  for(let i=0;i<pcm.length;i++) view.setInt16(44+i*2,Math.round(Math.min(1,Math.max(-1,pcm[i]))*32767),true);
  return new Blob([bytes],{type:'audio/wav'});
}
