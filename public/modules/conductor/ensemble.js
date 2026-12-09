import { makeTransport } from '../music/engine.js';
import { clamp, makeSong, scoreStep, section } from '../music/score.js';

export const initialIntent=Object.freeze({energy:.43,color:0,spread:0,held:false});
const scale=[0,2,3,5,7,8,10]; // A natural minor. All instruments share the chosen degree.
const roots=[45,47,48,50,52,41,43];
const progression=[0,3,0,4];
const colorDegrees=[3,6,0,2,5];
const interval=(root,steps)=>scale[(root+steps)%7]+12*Math.floor((root+steps)/7)-scale[root];
const nextBeat=last=>Math.ceil((last+1)/4)*4;
const note=(id,voice,midi,velocity,length)=>({id,voice,midi,velocity,length});

function conductorSong(){
  const song=makeSong();
  Object.assign(song,{bpm:86,key:45,swing:.13,progression:[0,0,0,0],hook:[0,0,0,0],bars:[section('chorus',4)]});
  Object.assign(song.fx,{echo:.11,spring:.08,filter:0,master:.80});
  return song;
}

function setGesture(previous,update){
  const intent={...previous};
  for(const field of ['energy','color','spread']){
    if(Number.isFinite(update[field]))intent[field]=clamp(update[field],field==='color'?-1:0,1);
  }
  if(typeof update.held==='boolean')intent.held=update.held;
  return intent;
}

// Rhythm comes from the existing six reggae instruments. Voicing comes from a
// common seven-note scale, including the bass approaches and the brass answers.
function phrase(song,step,applied,charge,held,accentAge,strength,dubAge){
  const bar=Math.floor(step/16),pos=step%16,energy=applied.energy,spread=applied.spread;
  const color=Math.round((applied.color+1)*2);
  const degree=(progression[bar%4]+colorDegrees[color])%7;
  const root=roots[degree],third=interval(degree,2),fifth=interval(degree,4);
  song.tracks.drums.variation=energy>.79?2:energy>.61?1:0;
  song.tracks.bass.variation=energy>.71?2:energy>.46?1:0;
  song.tracks.guitar.variation=energy>.72?1:energy<.25?2:0;
  song.tracks.keys.variation=spread>.33?1:0;
  song.tracks.horns.variation=bar%2===0?0:1;
  song.tracks.perc.variation=energy>.83?1:0;
  const dropout=dubAge>0&&dubAge<8;
  const events=[];
  const add=(event)=>{
    const same=events.find(e=>e.id===event.id&&e.voice===event.voice&&e.midi===event.midi);
    if(!same)events.push(event);
    else {same.velocity=Math.max(event.velocity,same.velocity);same.length=Math.max(event.length,same.length);}
  };
  for(const source of scoreStep(song,step%64,energy>.72&&bar%2===1)){
    const e={...source};
    if(e.id==='drums'){
      if(energy<.23&&e.voice==='hat'&&pos%4!==0)continue;
      if(dropout&&e.voice==='hat'&&pos%4!==0)continue;
    } else if(e.id==='bass'){
      if(energy<.2&&pos!==0&&pos!==10)continue;
      const delta=e.midi-(song.key-12);
      const walk=({0:0,3:2,5:3,7:4,10:6,12:7})[delta]??0;
      e.midi=root-12+interval(degree,walk);
    } else if(e.id==='guitar'){
      if(energy<.12||dropout)continue;
      const delta=e.midi-song.key-12;
      e.midi=root+12+(delta===0?0:delta===7?fifth:third);
      if(spread>=.67&&delta===0)e.midi+=12; // open the voicing, with a stable bass underneath.
    } else if(e.id==='keys'){
      if((energy<.36&&spread<.34)||dropout)continue;
      const degrees=[4,6,2,3];
      e.midi=root+12+interval(degree,degrees[Math.floor(pos/4)]+(e.midi-song.key-12>10?2:0));
    } else if(e.id==='horns'){
      if((energy<.61&&!(energy>=.36&&bar%2===1))||dropout)continue;
      const motif=bar%2===0?[4,6,4,2]:[2,4,2,0];
      const tone=motif[Math.floor(pos/4)];
      e.midi=root+12+interval(degree,tone);
      if(spread>=.34)add({...e,midi:root+12+interval(degree,tone+2),velocity:e.velocity*.62});
    } else if((energy<.51&&!(energy>=.36&&bar%2===1&&pos>7))||dropout)continue;
    e.velocity*=.82+.18*energy;
    add(e);
  }
  if(spread>=.67&&!dropout&&pos%8===6){
    add(note('keys','organ',root+24+interval(degree,6),.32,2.2));
  }
  if(held&&charge>=.45&&pos%4===3)add(note('drums','rim',0,.18+.24*charge,.55));
  if(accentAge===0){
    add(note('drums','kick',0,.92,.8));add(note('drums','rim',0,.62+strength*.22,.7));
    add(note('bass','bass',root-12,.82,2));
    add(note('guitar','guitar',root+12+third,.63,.7));
    add(note('horns','horn',root+12+fifth,.65+strength*.16,1.5));
    add(note('horns','horn',root+24,.53,.95));
  } else if(accentAge>0&&accentAge<4){
    if(accentAge===2)add(note('perc','conga',0,.66,.8));
    if(accentAge>1||strength>.6)add(note('drums','rim',0,.26+accentAge*.11,.55));
  }
  if(dubAge===0){
    for(const tone of [0,2,4])add(note('guitar','guitar',root+12+interval(degree,tone),.78,.72));
    add(note('keys','organ',root+24+third,.71,1.6));
    add(note('horns','horn',root+24+fifth,.56,1.05));
  }
  return events;
}

// Pure control/score model shared by the live scheduler and offline sound checks.
export function createConductorScore(seed=initialIntent){
  const song=conductorSong();
  let intent=setGesture(initialIntent,seed),applied={...initialIntent},last=-1,heard=-1,charge=0;
  let accentTarget=null,accentStart=-Infinity,accentStrength=.65,dubTarget=null,dubStart=-Infinity,lastFx='';
  const status=()=>({intent:{...intent},charge,queued:accentTarget===null?null:'accent',targetStep:accentTarget,
    queuedDub:dubTarget!==null,dubTargetStep:dubTarget});
  function gesture(update={}){
    intent=setGesture(intent,update);
    if(!intent.held)charge=0;
  }
  function cue(strength=.72){
    if(accentTarget!==null)return false;
    accentTarget=nextBeat(last);accentStrength=clamp(strength,0,1);return true;
  }
  function release(){
    const armed=intent.held&&charge>=.25;
    if(armed)cue(charge);
    gesture({held:false,spread:0});
    return armed;
  }
  function dubThrow(){
    if(dubTarget!==null||heard<dubStart+8)return false;
    dubTarget=nextBeat(last);return true;
  }
  function acknowledge(step){
    heard=step;
    if(accentTarget!==null&&step>=accentTarget)accentTarget=null;
    if(dubTarget!==null&&step>=dubTarget)dubTarget=null;
  }
  function prepare(step){
    last=step;
    if(step%4===0){applied={energy:intent.energy,color:Math.round(intent.color*2)/2,spread:Math.round(intent.spread*3)/3};}
    charge=intent.held?Math.min(1,charge+1/8):0;
    if(step===accentTarget)accentStart=step;
    if(step===dubTarget)dubStart=step;
    const accentAge=step-accentStart,dubAge=step-dubStart,dub=dubAge<8;
    const events=phrase(song,step,applied,charge,intent.held,accentAge,accentStrength,dubAge);
    const fx=`${applied.spread}/${dub}`;
    let mix;
    if(fx!==lastFx){
      lastFx=fx;
      mix={...song,fx:{...song.fx,echo:dub ? .94 : .11+.36*applied.spread,spring:dub ? .26 : .08+.23*applied.spread,filter:dub ? .19 : 0}};
    }
    return {events,mix,state:{applied:{...applied},charge,accent:accentAge===0,dub,dubLanded:dubAge===0}};
  }
  return {song,gesture,cue,release,dubThrow,prepare,acknowledge,status};
}

export function createEnsemble(onUpdate=()=>{}){
  let score=createConductorScore(),playing=false,run=0,pending=null;
  const resting=()=>({step:-1,beat:1,bar:1,hits:[],applied:{...initialIntent},charge:0,accent:false,dub:false,dubLanded:false});
  let audible=resting();
  function report(reason,landed=false){
    onUpdate({...audible,...score.status(),accent:landed&&audible.accent,dubLanded:landed&&audible.dubLanded,playing,bpm:score.song.bpm,reason});
  }
  function stopped(reason){
    playing=false;pending=null;++run;
    score=createConductorScore({...score.status().intent,held:false});audible=resting();report(reason);
  }
  const player=makeTransport(()=>score.song,entry=>{
    const step=entry.absoluteStep;
    score.acknowledge(step);
    audible={...entry.state,step,beat:Math.floor((step%16)/4)+1,bar:Math.floor(step/16)+1,hits:entry.hits};
    report(undefined,true);
  },stopped,step=>score.prepare(step));
  function start(){
    if(playing)return Promise.resolve();
    if(pending)return pending;
    const token=++run;
    pending=player.start(true).then(()=>{if(token===run&&player.playing){playing=true;report();}})
      .finally(()=>{if(token===run)pending=null;});
    return pending;
  }
  function stop(){
    if(playing||pending)player.stop();
    else stopped('stopped');
  }
  return {start,stop,unlock:player.resumePending,gesture:update=>{score.gesture(update);report();},
    release:()=>{const armed=score.release();report();return armed;},
    cue:()=>{const queued=score.cue();report();return queued;},
    dubThrow:()=>{const queued=score.dubThrow();report();return queued;}};
}
