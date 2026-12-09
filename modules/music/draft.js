import { restoreSong, tracks } from './score.js';

export function restoreDraft(raw) {
  const song=restoreSong(raw?.song);
  if(!song)return null;
  const text=value=>typeof value==='string'?value.slice(0,64):'';
  return {
    song, name:text(raw.name), source:text(raw.source), id:text(raw.id)||null,
    groove:text(raw.groove), revision:text(raw.revision),
    selected:tracks.some(track=>track.id===raw.selected)?raw.selected:'drums',
    part:Number.isInteger(raw.part)?Math.min(song.bars.length-1,Math.max(0,raw.part)):0
  };
}

// Only score changes claim this room's draft. Opening a record, auditioning an
// instrument or following a shared link leaves a previous session's draft alone.
export function draftKeeper(model,mode,read,write,resumed) {
  const key='draft.'+mode;
  let baseline=JSON.stringify(model.song), ownership=resumed?.revision || null;
  let pending=false,timer;
  function flush() {
    clearTimeout(timer);
    if(!pending)return;
    const serialized=JSON.stringify(model.song);
    if(serialized===baseline){pending=false;return;}
    const revision=crypto.randomUUID();
    const {song,id,name,source,groove,selected,part}=model;
    if(write(key,{revision,song,id,name,source,groove,selected,part})){
      baseline=serialized;
      ownership=revision;
      pending=false;
    }
  }
  function changed() {
    pending=true;
    clearTimeout(timer);
    timer=setTimeout(flush,200);
  }
  function reset() {
    clearTimeout(timer);
    pending=false;
    ownership=null;
    baseline=JSON.stringify(model.song);
  }
  function named() {
    flush();
    if(ownership && read(key)?.revision===ownership)write(key,null);
    reset();
  }
  return {changed,flush,reset,named};
}
