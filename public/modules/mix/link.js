import {restoreSong} from '../music/score.js';

// Stable wire order for links shared between game versions.
const parts=['intro','verse','chorus','dub','outro'];
const lanes=['drums','bass','guitar','keys','horns','perc'];
const knobs=['echo','spring','filter','master'];
const nameOf=value=>Array.from(String(value??'').normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'').trim()).slice(0,64).join('');
const mask=(items,all)=>all.reduce((n,id,i)=>n+(items.includes(id)?2**i:0),0);
const unmask=(n,all)=>all.filter((_,i)=>(n&(1<<i))!==0);
const stepsCode=steps=>steps.reduceRight((n,step)=>3*n+(step===0?1:step===1?2:0),0);
const stepsOf=code=>Array.from({length:16},()=>{const digit=code%3;code=Math.floor(code/3);return [null,0,1][digit];});
const num=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const int=(n,min,max)=>Number.isInteger(n)&&num(n,min,max);
const tuple=(a,n)=>Array.isArray(a)&&a.length===n;
export function packMix(raw,name){
  const song=restoreSong(raw);
  if(!song)throw Error('היצירה אינה זמינה לשיתוף.');
  const form=song.bars.map(s=>[parts.indexOf(s.type),s.bars,mask(s.parts,lanes),mask(s.fills,[0,1,2,3])]);
  const settings=lanes.map(id=>{const t=song.tracks[id];return [t.gain,+t.muted,t.variation,stepsCode(t.steps)];});
  const payload=[1,nameOf(name),song.bpm,song.key,song.progression,song.hook,song.swing,form,settings,knobs.map(k=>song.fx[k])];
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function unpackMix(code){
  if(typeof code!=='string'||!code.length||code.length>3800||!/^[a-zA-Z0-9_-]+$/.test(code))return null;
  try {
    const bytes=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!tuple(data,10))return null;
    const [version,name,bpm,key,progression,hook,swing,form,settings,fx]=data;
    if(version!==1||typeof name!=='string'||nameOf(name)!==name||!int(bpm,60,130)||!int(key,36,52)||!num(swing,0,.35))return null;
    if(![progression,hook].every(a=>tuple(a,4)&&a.every(n=>int(n,-7,12))))return null;
    if(!Array.isArray(form)||form.length<1||form.length>8||!form.every(a=>tuple(a,4)&&int(a[0],0,4)&&int(a[1],1,4)&&int(a[2],0,63)&&int(a[3],0,15)))return null;
    if(!tuple(settings,6)||!settings.every(a=>tuple(a,4)&&num(a[0],0,1)&&int(a[1],0,1)&&int(a[2],0,2)&&int(a[3],0,3**16-1)))return null;
    if(!tuple(fx,4)||!fx.every(n=>num(n,0,1)))return null;
    const song={version,bpm,key,progression,hook,swing,
      bars:form.map(([part,bars,instruments,fills])=>({type:parts[part],bars,parts:unmask(instruments,lanes),fills:unmask(fills,[0,1,2,3])})),
      tracks:Object.fromEntries(lanes.map((id,i)=>{const [gain,muted,variation,code]=settings[i];return [id,{gain,muted:!!muted,variation,steps:stepsOf(code)}];})),
      fx:Object.fromEntries(knobs.map((k,i)=>[k,fx[i]]))};
    return {name,song};
  }catch{return null;}
}
export function mixURL(song,name,base){
  const url=new URL(base);
  url.search='';url.hash='mix/'+packMix(song,name);
  return url.href;
}
