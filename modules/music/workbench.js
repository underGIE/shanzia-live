import { cuts, makeSong, restoreSong, section, sections, totalBars, tracks } from './score.js';

export const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (action,text,attrs='') => `<button type="button" data-action="${action}" ${attrs}>${text}</button>`;
const grooves = ['One Drop','Steppers','Rockers'];
const glyphs = ['▂▂▆▂','▆▆▆▆','▆▂▆▃'];
const feel = ['מכה על השלוש','מכה בכל פעמה','דחיפה בסוף התיבה'];
export const effects = {
  clean:{label:'יבש',echo:0,spring:0,filter:0},
  tape:{label:'אקו סרט',echo:.82,spring:.04,filter:.12},
  spring:{label:'קפיץ',echo:.06,spring:.85,filter:.04}
};

export function starter(cut=cuts[0]) {
  const song=makeSong(cut);
  song.bars=[{...section('verse',2),parts:['drums','bass']}];
  return song;
}
export function library(read) {
  const raw=read('library');
  const entries=(Array.isArray(raw)?raw:[]).flatMap(record=>{
    const song=restoreSong(record?.song);
    return song && typeof record.id==='string' && typeof record.name==='string' && ['stage','studio'].includes(record.mode)
      ? [{id:record.id,name:record.name.slice(0,64),mode:record.mode,song}] : [];
  });
  if(Array.isArray(raw))return entries;
  for(const mode of ['stage','studio']) {
    if(entries.some(r=>r.mode===mode))continue;
    const song=restoreSong(read(mode));
    if(song)entries.push({id:'legacy-'+mode,name:mode==='stage'?'הסט שלי':'המיקס שלי',mode,song});
  }
  return entries;
}
export function makeRecord(model,mode,name) {
  return {id:model.id&&name===model.name?model.id:crypto.randomUUID(),name,mode,song:restoreSong(model.song)};
}
export function monitorSong(model,mode) {
  if(mode==='jukebox' || model.view==='pro' || model.whole)return model.song;
  const song=model.song, part=song.bars[model.part];
  const offset=song.bars.slice(0,model.part).reduce((sum,p)=>sum+p.bars,0);
  // The selected section keeps its original harmonic position when looped.
  const rotate = source => source.map((_,i)=>source[(i+offset)%source.length]);
  const local={...song,progression:rotate(song.progression),hook:rotate(song.hook),bars:[part]};
  if(mode==='studio' && model.solo) {
    local.bars=[{...part,parts:[model.selected]}];
    local.tracks={...song.tracks,[model.selected]:{...song.tracks[model.selected],muted:false}};
  }
  return local;
}
const art=(id,variant)=>new URL(`art/band_${id}_${variant}.png`,import.meta.url).href;
function sectionStrip(model,stage) {
  return `<div class="mu-timeline"><div role="group" aria-label="בחירת חלק לעריכה">${model.song.bars.map((p,i)=>button('quick-section',`<span>${sections[p.type].label}</span><small>${p.bars} ת׳</small>`,`data-index="${i}" aria-label="חלק ${i+1}, ${sections[p.type].label}, ${p.bars} תיבות" aria-pressed="${model.part===i}"`)).join('')}</div>${stage?button('section-menu','＋','class="mu-add" aria-label="הוספת חלק לשיר" '+(model.song.bars.length>=8?'disabled':'')):''}</div>`;
}
function pads(model,stage) {
  const part=model.song.bars[model.part];
  return `<div class="mu-pads" role="group" aria-label="${stage?'כלים בחלק':'ערוץ לעריכה'}">${tracks.map(t=>{
    const lane=model.song.tracks[t.id],on=stage?part.parts.includes(t.id)&&!lane.muted&&lane.gain>0:model.selected===t.id;
    return button(stage?'layer':'channel',`<span class="mu-player-art"><img src="${art(t.id,t.art[lane.variation])}" alt="" draggable="false"><canvas aria-hidden="true" hidden></canvas></span><strong>${t.label}</strong><i aria-hidden="true">${stage?(on?'✓':'＋'):(on?'●':'○')}</i>`,`class="mu-performer mu-pad" data-id="${t.id}" aria-label="${stage?(on?'הסרת ':'הוספת '):'עריכת '}${t.label}" aria-pressed="${on}"`);
  }).join('')}</div>`;
}
function artistControls(model) {
  const track=tracks.find(t=>t.id===model.selected), lane=model.song.tracks[track.id];
  return `<section class="mu-quick-section"><div class="mu-section-title"><h2>${track.label}</h2>${button('solo',model.solo?'חזרה למיקס':'האזנת סולו',`class="mu-line-button" aria-pressed="${model.solo}"`)}</div>
    <div class="mu-two"><label class="mu-quick-style">סגנון<select data-select="quick-variation" aria-label="סגנון ${track.label}">${track.patterns.map((p,i)=>`<option value="${i}" ${i===lane.variation?'selected':''}>${p}</option>`).join('')}</select></label><label class="mu-slider"><span>עוצמה<output data-value="level-${track.id}"><bdi>${Math.round(lane.gain*100)}%</bdi></output></span><input type="range" data-range="level-${track.id}" min="0" max="100" dir="ltr" value="${Math.round(lane.gain*100)}" aria-label="עוצמת ${track.label}"></label></div></section>`;
}
export function workingTitle(model,mode) {
  return model.name||model.source||((mode==='stage'?'גרוב ':'מיקס ')+tracks[0].patterns[model.song.tracks.drums.variation]);
}
export function workspace(model,mode) {
  const stage=mode==='stage', part=model.song.bars[model.part];
  const title=workingTitle(model,mode);
  return `<div class="mu-work">
    <div class="mu-tape"><div class="mu-tape-name"><span class="mu-lamp" aria-hidden="true"></span><strong dir="auto">${escapeText(title)}</strong></div><div class="mu-tape-time"><bdi class="mu-bpm">${model.song.bpm} BPM</bdi><span class="mu-clock" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div></div>
    ${stage?`<section class="mu-quick-section"><h2>בחרו גרוב</h2><div class="mu-grooves">${cuts.slice(0,3).map((cut,i)=>button('groove',`<span class="mu-wave" aria-hidden="true">${glyphs[i]}</span><strong lang="en">${grooves[i]}</strong><small>${feel[i]}</small>`,`data-id="${cut.id}" aria-pressed="${model.song.tracks.drums.variation===cut.variants[0]}"`)).join('')}</div></section>`:''}
    <section class="mu-quick-section"><div class="mu-section-title"><h2>${stage?'הלהקה שלך':'בחרו ערוץ'}</h2><span>${stage?'נגינה ב'+sections[part.type].label:'מיקס וסולו'}</span></div>${pads(model,stage)}${stage&&!model.touched?'<p class="mu-first-touch">געו בנגן כדי לצרף אותו לחלק או להוציא אותו.</p>':''}</section>
    ${stage?'':artistControls(model)}
    ${stage?'':`<section class="mu-quick-section"><h2>צבע למיקס</h2><div class="mu-effects">${Object.entries(effects).map(([id,effect])=>button('effect',effect.label,`data-id="${id}" aria-pressed="${['echo','spring','filter'].every(k=>model.song.fx[k]===effect[k])}"`)).join('')}</div></section>`}
    ${stage||model.song.bars.length>1?`<section class="mu-quick-section"><div class="mu-section-title"><h2>חלקי השיר${model.song.bars.length>1?` <small class="mu-section-count">${model.part+1} מתוך ${model.song.bars.length}</small>`:''}</h2>${stage?button('monitor',model.whole?'השיר המלא':'לולאת החלק',`class="mu-line-button" aria-pressed="${model.whole}" aria-label="${model.whole?'מעבר ללולאת החלק':'מעבר להשמעת השיר המלא'}"`):''}</div>${sectionStrip(model,stage)}</section>`:''}
  </div>`;
}
export function editorDock(model,playing) {
  return `<div class="mu-dock"><div class="mu-dock-inner">${button('play',playing?'■　עצירה':model.pending?'פותח שמע…':'▶　נגינה',`class="mu-primary" aria-pressed="${playing}" ${model.pending?'disabled':''}`)}${button('undo','↶　ביטול שינוי',model.history.length?'':'disabled')}${button('name','שמירה','class="mu-save"')}</div></div>`;
}
export function dialogBody(model,mode,kind,sharing) {
  if(kind==='section')return `<h2 id="mu-dialog-title">איזה חלק להוסיף?</h2><div class="mu-choices">${Object.entries(sections).map(([id,s])=>button('append',s.label,`data-id="${id}"`)).join('')}</div>`;
  if(kind==='library')return `<h2 id="mu-dialog-title">היצירות שלי</h2>${model.records.length?`<div class="mu-library-list">${model.records.map((r,i)=>button('open-record',`<strong dir="auto">${escapeText(r.name)}</strong><small>${totalBars(r.song)} תיבות · <bdi>${r.song.bpm} BPM</bdi></small>`,`data-index="${i}"`)).join('')}</div>`:'<p>כאן יופיעו השירים שתשמרו.</p>'}`;
  if(kind==='saved')return `<h2 id="mu-dialog-title">היצירה נשמרה</h2><p class="mu-saved-name" dir="auto">${escapeText(model.name)}</p><div class="mu-choices">${button('handoff',mode==='stage'?'למיקס באולפן':'לנגינה בבמה','class="mu-primary"')}${sharing?button('share','שיתוף היצירה'):''}${button('library','היצירות שלי')}</div>`;
  return `<h2 id="mu-dialog-title">שמירת היצירה</h2><form class="mu-save-form"><label>שם היצירה<input data-title dir="auto" type="text" required maxlength="64" autocomplete="off" value="${escapeText(model.name||model.source||'')}" placeholder="למשל, לילה בקינגסטון"></label><button type="submit" class="mu-primary">שמירה במכשיר</button></form>`;
}
