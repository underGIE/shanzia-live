import { makeSong, restoreSong, tracks, sections, cuts, section, locate, scoreStep, totalBars } from './score.js';
import { makeTransport, renderWav } from './engine.js';
import { bindPerformers, showPose } from './performers.js';
import { createBooth } from './voice.js';
import { draftKeeper, restoreDraft } from './draft.js';
import { starter, effects, library, makeRecord, monitorSong, workspace, workingTitle, editorDock, dialogBody, escapeText } from './workbench.js';

const url=file=>new URL(file,import.meta.url).href;
const art=id=>url('art/'+id+'.png');
const button=(action,label,extra='')=>`<button type="button" data-action="${action}" ${extra}>${label}</button>`;
const slider=(id,label,value,min=0,max=100,suffix='%')=>`<label class="mu-slider"><span>${label}<output data-value="${id}"><bdi>${value}${suffix}</bdi></output></span><input dir="ltr" data-range="${id}" type="range" min="${min}" max="${max}" value="${value}" aria-label="${label}"></label>`;
const titles={stage:'הבמה הלאומית',studio:'אולפן הדאב',jukebox:'הג׳וקבוקס'};
const names={stage:'NATIONAL STADIUM',studio:'DUB STUDIO',jukebox:'RECORD ROOM'};
const challenges=[
  { title:'חטיבת הקצב', brief:'השאירו רק תופים ובס בעוצמה של חצי ומעלה.', check:s=>{
    const audible=t=>!s.tracks[t].muted && s.tracks[t].gain>.05;
    if(!['drums','bass'].every(t=>audible(t)&&s.tracks[t].gain>=.5)) return 'פתחו תופים ובס לחצי ומעלה.';
    if(['guitar','keys','horns','perc'].some(audible)) return 'עדיין נשמעים כלים מלבד התופים והבס.';
  }},
  { title:'זריקת אקו', brief:'השמיעו גיטרה עם אקו בעוצמה של 55% ומעלה. השאירו את הקפיץ מתחת ל־30%.', check:s=>{
    if(s.tracks.guitar.muted || s.tracks.guitar.gain<.25) return 'החזירו את הגיטרה למיקס בעוצמה של רבע ומעלה.';
    if(s.fx.echo<.55) return 'העלו את שליחת האקו ל־55% ומעלה.';
    if(s.fx.spring>.3) return 'הורידו את הקפיץ ל־30% ומטה.';
  }},
  { title:'כניסת הפזמון', brief:'פתחו בס וכלי נשיפה, העלו את מסנן הבס לאזור 35%–65% והוסיפו קפיץ מעל 30%.', check:s=>{
    if(['bass','horns'].some(t=>s.tracks[t].muted||s.tracks[t].gain<.4)) return 'פתחו את הבס והנשיפה ל־40% ומעלה.';
    if(s.fx.filter<.35 || s.fx.filter>.65) return 'הביאו את המסנן אל האמצע, בין 35% ל־65%.';
    if(s.fx.spring<.3) return 'הוסיפו עוד החזר קפיץ.';
  }},
  { title:'ברייק בסוף התיבה', brief:'בסיקוונסר התופים השאירו מכות בתחילת התיבה וכבו את כל המכות בצעדים 13–16.', check:s=>{
    if(s.tracks.drums.muted||s.tracks.drums.gain<.2)return 'פתחו את ערוץ התופים לעוצמה של 20% ומעלה.';
    const hits=Array.from({length:16},(_,i)=>scoreStep(s,i).some(e=>e.id==='drums'));
    if(!hits.slice(0,12).some(Boolean))return 'השאירו מכה אחת לפחות לפני הברייק.';
    if(hits.slice(12).some(Boolean))return 'עדיין יש מכה ברבע האחרון. כבו את הצעדים המוארים מ־13 עד 16.';
  }},
  { title:'שאלה ותשובה', brief:'תנו לבס להתחיל את התיבה. כלי הנשיפה יענו רק בחצי השני, בצעדים 9–16.', check:s=>{
    if(['bass','horns'].some(t=>s.tracks[t].muted||s.tracks[t].gain<.2))return 'פתחו את ערוצי הבס והנשיפה ל־20% ומעלה.';
    const events=Array.from({length:16},(_,i)=>scoreStep(s,i));
    if(!events.slice(0,4).some(es=>es.some(e=>e.id==='bass')))return 'הוסיפו תו בס באחד מארבעת הצעדים הראשונים.';
    if(events.slice(0,8).some(es=>es.some(e=>e.id==='horns')))return 'כבו את תווי הנשיפה בצעדים 1–8 כדי להשאיר מקום לשאלה.';
    if(!events.slice(8).some(es=>es.some(e=>e.id==='horns')))return 'הוסיפו תו נשיפה בצעדים 9–16 כתשובה לבס.';
  }}
];

function panelStage(song,selected,partIndex) {
  const part=song.bars[partIndex], t=tracks.find(t=>t.id===selected), lane=song.tracks[selected];
  return `<div class="mu-venue" role="group" aria-label="בחירת נגן על הבמה">
    <div class="mu-rig" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="mu-deck"></div>${tracks.map((t,i)=>`<button type="button" data-action="artist" data-id="${t.id}" aria-pressed="${selected===t.id}" aria-label="${t.label} · ${t.players[song.tracks[t.id].variation]}" data-silent="${song.tracks[t.id].muted || song.tracks[t.id].gain===0}" class="mu-performer mu-seat-${i}"><span class="mu-player-art"><img alt="" src="${art('band_'+t.id+'_'+t.art[song.tracks[t.id].variation])}" draggable="false"><canvas hidden aria-hidden="true"></canvas></span><span>${t.label}</span></button>`).join('')}<div class="mu-crowd" aria-hidden="true"></div></div>
    <div class="mu-strip mu-player"><div><small>הנגן שנבחר</small><strong>${t.label} · <bdi>${t.players[song.tracks[t.id].variation]}</bdi></strong></div>
      <label>סגנון<select data-select="variation" aria-label="סגנון הנגן">${t.patterns.map((v,i)=>`<option value="${i}" ${lane.variation===i?'selected':''}>${v}</option>`).join('')}</select></label>
      ${button('mute',lane.muted?'החזרת הערוץ':'השתקת הערוץ',`aria-pressed="${lane.muted}"`)}</div>
    ${slider('gain', 'עוצמת '+t.label,Math.round(lane.gain*100))}
    <section class="mu-block"><h2>מבנה השיר</h2><div class="mu-order" aria-label="חלקי השיר">${song.bars.map((p,i)=>button('select-section',`<bdi class="mu-num">${String(i+1).padStart(2,'0')}</bdi><strong>${sections[p.type].label}</strong><small>${p.bars} תיבות</small>`,`class="mu-part" data-index="${i}" aria-pressed="${partIndex===i}"`)).join('')}</div>
      <div class="mu-form"><label>חלק<select data-select="section" aria-label="סוג חלק">${Object.entries(sections).map(([id,p])=>`<option value="${id}" ${part.type===id?'selected':''}>${p.label}</option>`).join('')}</select></label>
      <label>תיבות<select data-select="bars" aria-label="מספר תיבות">${[1,2,3,4].map(n=>`<option value="${n}" ${n===part.bars?'selected':''}>${n}</option>`).join('')}</select></label>
      ${button('earlier','הקדמת החלק',partIndex===0?'disabled':'')}${button('later','דחיית החלק',partIndex===song.bars.length-1?'disabled':'')}
      ${button('add-section','הוספת חלק',song.bars.length>=8?'disabled':'')}
      ${button('remove-section','הסרת חלק',song.bars.length===1?'disabled':'')}</div>
      <fieldset class="mu-parts"><legend>מי מנגן בחלק הזה?</legend>${tracks.map(t=>button('part-track',t.label,`data-id="${t.id}" aria-pressed="${part.parts.includes(t.id)}"`)).join('')}</fieldset>
    </section>`;
}

function studioControls(song,model) {
  const selected=tracks.find(t=>t.id===model.selected), stepBase=0;
  const active=Array.from({length:16},(_,i)=>scoreStep(song,stepBase+i).some(e=>e.id===selected.id));
  const task=challenges[model.task];
  return `<div class="mu-studiohero"><div class="mu-meters" aria-hidden="true">${tracks.map(t=>`<i data-meter="${t.id}"><b></b></i>`).join('')}</div><div><small>חדר הבקרה</small><strong>DUB DESK</strong></div></div>
    <section class="mu-block"><h2>שולחן המיקס</h2><div class="mu-mixgrid">${tracks.map(t=>`<div class="mu-channel">${slider('level-'+t.id,t.label,Math.round(song.tracks[t.id].gain*100))}${button('studio-mute',song.tracks[t.id].muted?'מושתק':'פתוח',`data-id="${t.id}" aria-label="השתקה · ${t.label}" aria-pressed="${song.tracks[t.id].muted}"`)}</div>`).join('')}</div>
    <div class="mu-fx">${slider('echo','אקו סרט',Math.round(song.fx.echo*100))}${slider('spring','החזר קפיץ',Math.round(song.fx.spring*100))}${slider('filter','מסנן בס',Math.round(song.fx.filter*100))}</div></section>
    <section class="mu-block"><h2>סיקוונסר</h2><div class="mu-form"><label>ערוץ<select data-select="seq-track">${tracks.map(t=>`<option value="${t.id}" ${t.id===model.selected?'selected':''}>${t.label}</option>`).join('')}</select></label>
    <label>סגנון<select data-select="variation">${selected.patterns.map((v,i)=>`<option value="${i}" ${song.tracks[selected.id].variation===i?'selected':''}>${v}</option>`).join('')}</select></label>${button('restore-pattern','שחזור המקצב')}</div>
    <div class="mu-seq" dir="ltr" aria-label="16 צעדים בתיבה">${active.map((on,i)=>button('step',String(i+1),`data-step="${i}" aria-label="${selected.label}, צעד ${i+1}" aria-pressed="${on}"`)).join('')}</div></section>
    <section class="mu-block mu-task"><div><small>משימת מיקס · ${model.task+1}/${challenges.length}</small><h2>${task.title}${model.done.includes(model.task)?' ✓':''}</h2><p>${task.brief}</p></div><div class="mu-actions">${button('check','בדיקת המיקס','class="mu-primary"')}${button('next-task','למשימה הבאה')}</div></section>`;
}

function jukebox(model,controls) {
  const cut=model.cut<0?{title:model.records[-1-model.cut].name,sleeve:'#d88d70',bpm:model.song.bpm}:cuts[model.cut];
  const personal=model.records.map((r,i)=>button('cut',`<i style="--sleeve:#d88d70"></i><span><strong dir="auto">${escapeText(r.name)}</strong><small>היצירה שלי · ${r.song.bpm} BPM</small></span>`,`data-index="${-1-i}" aria-pressed="${model.cut===-1-i}"`)).join('');
  const house=cuts.map((c,i)=>button('cut',`<i style="--sleeve:${c.sleeve}"></i><span><strong lang="en" dir="ltr">${c.title}</strong><small><bdi>${c.bpm} BPM</bdi></small></span>`,`data-index="${i}" aria-pressed="${model.cut===i}"`)).join('');
  return `<div class="mu-turntable" style="--sleeve:${cut.sleeve}"><div class="mu-disc" aria-hidden="true"></div><div><small>${model.cut<0?'היצירות שלי':'הקלטות הבית · Shanzia'}</small><h2 dir="auto">${escapeText(cut.title)}</h2><span>${totalBars(model.song)} תיבות · <bdi>${cut.bpm} BPM</bdi></span>${model.cut<0?button('edit-record','עריכת היצירה','class="mu-edit-record"'):''}</div></div>
    ${controls}<div class="mu-records" aria-label="בחירת תקליט">${model.personalFirst?personal+house:house+personal}</div>`;
}

export function mountMusic(root,ctx,mode='stage',entry='') {
  if(!Object.hasOwn(titles,mode)) throw Error('Unknown music room');
  if(!document.querySelector('link[data-shanzia-music]')) {
    const css=document.createElement('link'); css.rel='stylesheet'; css.href=url('music.css'); css.dataset.shanziaMusic=''; document.head.append(css);
  }
  const read=key=>{try{return JSON.parse(ctx.store.getItem('music.'+key));}catch{return null;}};
  const write=(key,val)=>{try{ctx.store.setItem('music.'+key,JSON.stringify(val));return true;}catch{return false;}};
  const records=library(read), cutIndex=cuts.findIndex(c=>c.id===entry);
  const handoff=entry==='handoff'?read('handoff.'+mode):null;
  const legacyTransfer=mode==='stage'&&!entry?restoreSong(read('from-studio')):null;
  const shared=mode==='stage'&&entry==='remix'?ctx.sharedSong:null;
  const saved=entry==='saved'?records[0]:(records.find(r=>r.id===read('last.'+mode))||records.find(r=>r.mode===mode));
  const record=handoff&&restoreSong(handoff.song)?handoff:saved;
  const resumed=mode!=='jukebox'&&!entry&&!legacyTransfer?restoreDraft(read('draft.'+mode)):null;
  const fromCut=cutIndex>=0, defaultStudio=makeSong();defaultStudio.bars=[section('chorus',4)];
  const remix=restoreSong(shared?.song);
  const initial=resumed?.song||remix|| (fromCut?makeSong(cuts[cutIndex],true):restoreSong(record?.song)) || (mode==='studio'?defaultStudio:starter());
  if(legacyTransfer){
    initial.tracks=legacyTransfer.tracks;initial.fx=legacyTransfer.fx;initial.key=legacyTransfer.key;initial.bpm=legacyTransfer.bpm;
    write('from-studio',null);
  }
  if(handoff)write('handoff.'+mode,null);
  const loaded=!!record&&!fromCut&&!remix;
  const model={song:mode==='jukebox'?makeSong(cuts[Math.max(0,cutIndex)],true):initial, records, cut:Math.max(0,cutIndex),task:0,selected:'drums',part:0,
    id:loaded?record.id:null, name:loaded?record.name:'',source:remix?String(shared.name||'רמיקס').slice(0,64):fromCut?cuts[cutIndex].title:'',
    groove:!fromCut&&!loaded&&!remix&&mode==='stage'?cuts[0].id:'', view:'quick', whole:false,solo:false,touched:read('learned-layers')===true,history:[],
    done:challenges.map((_,n)=>n).filter(n=>read('task.'+n)===true),heard:false,authored:loaded||!!legacyTransfer,hits:0,lastClap:-Infinity,beat:-1,exporting:false,pending:false};
  if(mode==='jukebox'&&entry==='saved'&&records[0]){model.cut=-1;model.song=restoreSong(records[0].song);model.personalFirst=true;}
  if(resumed){Object.assign(model,{id:resumed.id,name:resumed.name,source:resumed.source,part:resumed.part,selected:resumed.selected,groove:resumed.groove,authored:true});}
  const draft=draftKeeper(model,mode,read,write,resumed);
  const shell=document.createElement('div');shell.className='mu-room mu-'+mode;shell.dir='rtl';root.replaceChildren(shell);
  let disposed=false,status=resumed?'הטיוטה המקומית שוחזרה.':handoff?.mode?'היצירה השמורה פתוחה לעריכה.':legacyTransfer||handoff?(mode==='stage'?'העיבוד מהאולפן נטען לבמה.':'העיבוד מהבמה נטען לאולפן.'):'',download=null,lastDisplayedBar=-1,rangeEdit='';
  const frame=document.createElement('div');shell.append(frame);
  const nav=document.querySelector('#nav');
  const adjustDock=()=>{const height=nav?.getBoundingClientRect().height||0;shell.style.setProperty('--mu-nav',height?height+'px':'env(safe-area-inset-bottom)');};
  const observer=nav&&window.ResizeObserver?new ResizeObserver(adjustDock):null;
  if(observer)observer.observe(nav);adjustDock();
  const transport=makeTransport(()=>monitorSong(model,mode),paint,stopped);
  const booth=mode==='studio'?createBooth(message=>{if(!disposed){showBooth();say(message);}}):null;
  function showBooth(){
    const host=shell.querySelector('.mu-booth');if(!host||!booth)return;
    const busy=booth.state!=='idle';
    host.innerHTML='<h2>תא הקלטה</h2><p>טייק קולי של עד 15 שניות נשמר בחדר עד היציאה. אפשר להוריד עותק למכשיר.</p>';
    const actions=document.createElement('div');actions.className='mu-actions';
    if(!booth.available){host.insertAdjacentHTML('beforeend','<p>הקלטה דורשת דפדפן עם מיקרופון וחיבור מאובטח.</p>');return;}
    actions.innerHTML=busy?button('voice-stop',booth.state==='pending'?'ביטול בקשת מיקרופון':booth.state==='saving'?'שומר טייק…':'■ עצירת הקלטה',booth.state==='saving'?'disabled':'class="mu-recording"'):
      button('voice-start',booth.url?'הקלטת טייק חדש':'● הקלטת קול');
    if(booth.url&&!busy){
      host.append(booth.player);
      const a=document.createElement('a');a.href=booth.url;a.download='Shanzia-voice.'+booth.ext;a.textContent='הורדת טייק';actions.append(a);
      actions.insertAdjacentHTML('beforeend',button('voice-include',booth.included?'הטייק כלול ביצוא WAV':'הכללת הטייק ביצוא WAV','aria-pressed="'+booth.included+'"')+button('voice-discard','מחיקת הטייק'));
    }
    host.append(actions);
  }
  function say(message){ status=message; const target=shell.querySelector('.mu-status'); if(target) target.textContent=message; }
  function award(key,points,label){if(read('award.'+key)!==true){ctx.award('music-'+key,points,label);write('award.'+key,true);}}
  function stopped(reason) {
    if(disposed) return;
    model.pending=false; shell.classList.remove('mu-live'); model.beat=-1; lastDisplayedBar=-1;
    if(reason==='finished') {
      if(mode==='stage' && model.authored && new Set(model.song.bars.map(p=>p.type)).size>=2 && totalBars(model.song)>=3){
        award('set',40,'הופעת בכורה'); say('הסט הגיע להדרן. ההופעה נרשמה.');
      } else say('הנגינה הסתיימה.');
    }
    if(reason==='interrupted') say('השמע הושהה. אפשר להמשיך בלחיצה על נגן.');
    draw();
  }
  function paint({step,hits}) {
    if(disposed) return;
    const bar=Math.floor(step/16), i=step%16, song=monitorSong(model,mode), loc=locate(song,bar);
    if(!loc) return;
    model.beat=step;
    if(step>=15) model.heard=true;
    if(lastDisplayedBar!==bar){
      lastDisplayedBar=bar;
      const text=shell.querySelector('.mu-position'); if(text) text.textContent=sections[loc.part.type].label+' · תיבה '+(bar+1)+'/'+totalBars(song);
      shell.querySelectorAll('.mu-part').forEach((el,n)=>el.classList.toggle('mu-sounding',n===loc.sectionIndex));
      shell.querySelectorAll('.mu-performer').forEach(el=>{el.dataset.resting=String(!loc.part.parts.includes(el.dataset.id));});
    }
    shell.querySelectorAll('.mu-clock i').forEach((el,n)=>el.classList.toggle('mu-on',n===Math.floor(i/4)));
    shell.querySelectorAll('.mu-seq button').forEach((el,n)=>el.classList.toggle('mu-now',n===i));
    const quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!quiet) {
      if(i%4===0) {
        const crowd=shell.querySelector('.mu-crowd');
        if(crowd) crowd.style.backgroundImage='url("'+art('crowd_row_'+[0,1,2,1][Math.floor(i/4)])+'")';
      }
      shell.querySelectorAll('.mu-performer').forEach(el=>{
        const active=hits.includes(el.dataset.id);
        const accent=el.dataset.id==='drums' ? i===8||i===0 : (i+tracks.findIndex(t=>t.id===el.dataset.id))%4<2;
        showPose(el.querySelector('canvas'),active?(accent?2:1):0);
      });
      shell.querySelectorAll('[data-meter]').forEach(el=>{
        if(hits.includes(el.dataset.meter)) el.firstElementChild?.animate?.([{transform:'scaleY(.92)'},{transform:'scaleY(.16)'}],{duration:250});
      });
    } else {
      shell.querySelectorAll('.mu-performer canvas').forEach(canvas=>showPose(canvas,0));
    }
  }
  function draw(focus='') {
    if(disposed) return;
    const playing=transport.playing, song=model.song;
    shell.classList.toggle('mu-live',playing);
    const active=document.activeElement;
    if(!focus&&frame.contains(active)){const {action,id,index,select,range}=active.dataset;if(action){focus=`[data-action="${action}"]`+(id?`[data-id="${id}"]`:'')+(index?`[data-index="${index}"]`:'');}else if(select||range)focus=`[data-${select?'select':'range'}="${select||range}"]`;}
    const pro=model.view==='pro',editor=mode!=='jukebox';
    shell.dataset.view=model.view;
    const header=`<header class="mu-heading"><div><small lang="en">${names[mode]}</small><h1>${titles[mode]}</h1></div>${button('exit',escapeText(ctx.backLabel||'חזרה למפה'))}</header>`;
    const clock=`<div class="mu-timing"><div class="mu-clock" aria-hidden="true"><i></i><i></i><i></i><i></i></div><span class="mu-position">${playing?'מנגן':totalBars(song)+' תיבות'}</span></div>`;
    const tools=editor?`<div class="mu-tabs">${button('view','יצירה מהירה',`data-id="quick" aria-pressed="${!pro}"`)}${button('view',mode==='stage'?'הפקה מלאה':'שולחן המיקס',`data-id="pro" aria-pressed="${pro}"`)}${button('library','היצירות שלי','class="mu-library-link"')}</div>`:'';
    const professional=pro&&editor?`<div class="mu-transport"><strong class="mu-current-title" dir="auto">${escapeText(workingTitle(model,mode))}</strong>${clock}<bdi class="mu-bpm">${song.bpm} BPM</bdi></div>
    ${mode==='stage'?panelStage(song,model.selected,model.part):mode==='studio'?studioControls(song,model)+'<section class="mu-block mu-booth"></section>':''}
    ${mode==='stage'?`<div class="mu-block mu-performance"><h2>הופעה חיה</h2><p>לחצו עם הדופק שלוש פעמים כדי להרים את הקהל.</p><div class="mu-actions">${button('clap','מחיאת כף · '+model.hits+'/3')}${button('fill','מילוי תופים בתיבה הבאה')}</div></div>`:''}
    ${mode!=='jukebox'?`<details class="mu-settings" ${model.settings?'open':''}><summary>קצב ויצוא שמע</summary>
        ${slider('bpm','קצב',song.bpm,60,130,' BPM')}${slider('master','עוצמה כללית',Math.round(song.fx.master*100))}
        <div class="mu-form"><label>סולם<select data-select="key">${[[36,'דו'],[38,'רה'],[40,'מי'],[41,'פה'],[43,'סול'],[45,'לה'],[47,'סי']].map(([n,label])=>`<option value="${n}" ${song.key===n?'selected':''}>${label} מינור</option>`).join('')}</select></label></div>
        <div class="mu-actions">${button('library','פתיחת יצירה שמורה')}${button('wav',model.exporting?'מכין קובץ…':'יצוא WAV',model.exporting?'disabled':'')}${button('handoff',mode==='studio'?'נגינת המיקס בבמה':'פתיחה באולפן')}</div>
        <div class="mu-download"></div></details>`:''}`:'';
    const recordRoom=!editor?jukebox(model,`<div class="mu-transport mu-record-controls">${button('play',playing?'■　עצירה':'▶　נגינה',`class="mu-primary" aria-pressed="${playing}"`)}${clock}<bdi class="mu-bpm">${song.bpm} BPM</bdi></div>`):'';
    frame.innerHTML=header+tools+recordRoom+(editor&&!pro?workspace(model,mode):'')+professional+
      '<p class="mu-status" role="status"></p>'+(editor?editorDock(model,playing):'');
    if(editor)bindPerformers(shell);
    if(booth)showBooth();
    const info=shell.querySelector('.mu-status'); info.textContent=status;
    if(download){
      const host=shell.querySelector('.mu-download');
      if(host){const a=document.createElement('a');a.href=download;a.download=(model.name||'Shanzia-'+mode)+'.wav';a.textContent='הורדת קובץ WAV';host.append(a);}
    }
    const chip=frame.querySelector('.mu-timeline [aria-pressed="true"]');
    if(chip){const row=chip.parentElement,cr=chip.getBoundingClientRect(),rr=row.getBoundingClientRect();if(cr.left<rr.left)row.scrollBy(cr.left-rr.left,0);else if(cr.right>rr.right)row.scrollBy(cr.right-rr.right,0);}
    if(focus&&!shell.querySelector('dialog[open]')){const el=shell.querySelector(focus); el?.focus({preventScroll:true});}
    lastDisplayedBar=-1;
  }
  async function play() {
    if(model.pending) return;
    if(transport.playing){transport.stop();say('הנגינה נעצרה.');return;}
    model.pending=true;draw();
    try {
      await transport.start(mode==='studio'||(mode==='stage'&&model.view==='quick'&&!model.whole));
      if(disposed || !transport.playing) return;
      model.pending=false; model.lastClap=-Infinity;model.hits=0;model.heard=false;
      draw();if(model.view==='pro'||mode==='jukebox')say(mode==='studio'?'המיקס מתנגן בלולאה.':'מנגן את העיבוד מתחילתו.');
    } catch {if(!disposed){model.pending=false;draw();say('השמע לא התחיל. בדקו את יציאת השמע ולחצו שוב על נגינה.');}}
  }
  function stopEditing(){if(transport.playing||model.pending) transport.stop();model.authored=true;}
  function snapshot(edit=true) {
    if(edit)draft.changed();
    const last=model.history.at(-1);
    const state=JSON.stringify({song:model.song,part:model.part,groove:model.groove,id:model.id,name:model.name,source:model.source});
    if(last!==state){model.history.push(state);if(model.history.length>32)model.history.shift();}
  }
  function preview(restart=false) {
    if(restart&&(transport.playing||model.pending))transport.stop();
    transport.update();
    if(!transport.playing&&!model.pending)void play();else draw();
  }
  function closeDialog(focus=true) {
    const dialog=shell.querySelector('dialog');if(!dialog)return;
    const trigger=dialog.dataset.trigger;dialog.close();dialog.remove();draw();
    if(focus)shell.querySelector(`[data-action="${trigger}"]`)?.focus({preventScroll:true});
  }
  const visualViewport=window.visualViewport;
  function positionNameForm(){
    const dialog=shell.querySelector('.mu-dialog[data-kind="name"]');
    if(!dialog || !visualViewport)return;
    dialog.style.setProperty('--mu-viewport-top',visualViewport.offsetTop+'px');
    dialog.style.setProperty('--mu-viewport-height',visualViewport.height+'px');
  }
  function openDialog(kind,trigger) {
    let dialog=shell.querySelector('dialog');
    if(!dialog){dialog=document.createElement('dialog');dialog.className='mu-dialog';dialog.setAttribute('aria-labelledby','mu-dialog-title');shell.append(dialog);
      dialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog();});}
    dialog.dataset.kind=kind;
    dialog.dataset.trigger=trigger||dialog.dataset.trigger||'name';
    dialog.innerHTML=button('close-dialog','×','class="mu-dialog-close" aria-label="סגירה"')+dialogBody(model,mode,kind,!!ctx.shareSong);
    positionNameForm();
    if(!dialog.open)dialog.showModal();
    const target=dialog.querySelector('[data-title]')||dialog.querySelector('h2');
    if(target.tagName==='H2')target.tabIndex=-1;
    target.focus({preventScroll:true});
  }
  function saveNamed(e){
    if(!e.target.matches('.mu-save-form'))return;e.preventDefault();
    const field=e.target.querySelector('[data-title]'),name=field.value.trim().slice(0,64);
    if(!name){field.setCustomValidity('הקלידו שם ליצירה.');field.reportValidity();return;}
    const record=makeRecord(model,mode,name),next=[record,...library(read).filter(r=>r.id!==record.id)];
    if(!write('library',next)){field.setCustomValidity('השמירה במכשיר נכשלה. נסו שוב.');field.reportValidity();return;}
    draft.named();write(mode,record.song);write('last.'+mode,record.id);model.records=next;model.id=record.id;model.name=name;
    say('נשמר במכשיר: '+name);draw();openDialog('saved');
  }
  function sendHandoff(){
    const dest=mode==='stage'?'studio':'stage';
    if(write('handoff.'+dest,{id:model.id,name:workingTitle(model,mode),song:model.song}))ctx.go(dest+'/handoff');
    else say('העברת העיבוד נכשלה. נסו שוב.');
  }
  function click(e){
    const el=e.target.closest('button[data-action]'); if(!el || !shell.contains(el))return;
    const a=el.dataset.action, song=model.song, part=song.bars[model.part], lane=song.tracks[model.selected], id=el.dataset.id;
    let selector=`[data-action="${a}"]`+(id?`[data-id="${id}"]`:'');
    rangeEdit='';
    if(['mute','studio-mute','add-section','earlier','later','remove-section','part-track','step','restore-pattern'].includes(a))snapshot();
    switch(a){
      case 'view': if(model.view===id)return;transport.stop();if(id==='quick'){booth?.stop();booth?.player.pause();}model.view=id;model.solo=false;break;
      case 'name':openDialog('name','name');return;
      case 'library':model.records=library(read);openDialog('library','library');return;
      case 'close-dialog':closeDialog();return;
      case 'share':ctx.shareSong?.(restoreSong(model.song),model.name,el);return;
      case 'handoff':sendHandoff();return;
      case 'open-record':{
        const record=model.records[Number(el.dataset.index)];if(!record)return;
        draft.flush();snapshot(false);closeDialog(false);transport.stop();Object.assign(model,{song:restoreSong(record.song),id:record.id,name:record.name,source:'',groove:'',part:0,whole:false,solo:false,authored:true});draft.reset();say('נטען: '+record.name);break;
      }
      case 'undo':{
        const previous=model.history.pop();if(!previous)return;const wasPlaying=transport.playing;
        draft.changed();transport.stop();Object.assign(model,JSON.parse(previous));say('השינוי האחרון בוטל.');
        if(wasPlaying){void play();return;}break;
      }
      case 'groove':{
        const cut=cuts.find(c=>c.id===id);if(!cut)return;
        if(model.groove!==id){
          snapshot();const next=makeSong(cut);song.bpm=next.bpm;song.key=next.key;song.swing=next.swing;song.progression=next.progression;song.hook=next.hook;
          for(const track of ['drums','bass'])song.tracks[track].variation=next.tracks[track].variation;
          model.groove=id;model.whole=false;model.authored=true;
        }
        say('מנגנים '+tracks[0].patterns[cut.variants[0]]+'.');preview(true);return;
      }
      case 'layer':{
        snapshot();const wasWhole=model.whole,channel=song.tracks[id],exists=part.parts.includes(id);
        if(exists&&!channel.muted&&channel.gain>0)part.parts=part.parts.filter(k=>k!==id);
        else{if(!exists)part.parts.push(id);channel.muted=false;if(channel.gain===0)channel.gain=.7;}
        model.authored=true;model.whole=false;model.selected=id;if(!model.touched){model.touched=true;write('learned-layers',true);}
        say(tracks.find(t=>t.id===id).label+(part.parts.includes(id)?' נוסף לחלק.':' יצא מהחלק.'));preview(wasWhole);return;
      }
      case 'quick-section':model.part=Number(el.dataset.index);model.whole=false;say(sections[song.bars[model.part].type].label+' בלולאה.');preview(true);return;
      case 'section-menu':openDialog('section','section-menu');return;
      case 'append':{
        if(!sections[id]||song.bars.length>=8)return;snapshot();closeDialog(false);song.bars.push(section(id));model.part=song.bars.length-1;model.whole=false;model.authored=true;
        say(sections[id].label+' נוסף לשיר.');preview(true);return;
      }
      case 'monitor':model.whole=!model.whole;say(model.whole?'נגינה מתחילת השיר.':'החלק הנבחר מתנגן בלולאה.');preview(true);return;
      case 'channel':model.selected=id;model.solo=true;model.whole=false;say('סולו · '+tracks.find(t=>t.id===id).label);preview();return;
      case 'solo':model.solo=!model.solo;model.whole=false;say(model.solo?'הערוץ מתנגן לבד.':'כל ההרכב מתנגן.');preview();return;
      case 'effect':{
        snapshot();const effect=effects[id];for(const k of ['echo','spring','filter'])song.fx[k]=effect[k];model.authored=true;
        model.solo=false;say('המיקס מתנגן עם '+effect.label+'.');preview();return;
      }
      case 'exit': ctx.go(ctx.backRoute||'map'); return;
      case 'play': void play(); return;
      case 'artist': model.selected=id;break;
      case 'mute': lane.muted=!lane.muted;transport.update();model.authored=true;break;
      case 'studio-mute': song.tracks[id].muted=!song.tracks[id].muted;transport.update();break;
      case 'select-section': model.part=Number(el.dataset.index);selector+=`[data-index="${model.part}"]`;break;
      case 'add-section': if(song.bars.length>=8)return;stopEditing();song.bars.push(section('dub'));model.part=song.bars.length-1;break;
      case 'earlier':
      case 'later': {
        const dest=model.part+(a==='earlier'?-1:1);if(dest<0||dest>=song.bars.length)return;
        stopEditing();song.bars.splice(dest,0,song.bars.splice(model.part,1)[0]);model.part=dest;break;
      }
      case 'remove-section': if(song.bars.length===1)return;stopEditing();song.bars.splice(model.part,1);model.part=Math.min(model.part,song.bars.length-1);break;
      case 'part-track': model.authored=true;part.parts=part.parts.includes(id)?part.parts.filter(k=>k!==id):[...part.parts,id];break;
      case 'fill': {
        if(!transport.playing){say('התחילו לנגן כדי להוסיף מילוי על התיבה הבאה.');return;}
        const target=Math.floor(Math.max(0,transport.currentStep)/16)+1, where=locate(song,target);
        if(!where){say('זו התיבה האחרונה. אפשר להוסיף מילוי בהשמעה הבאה.');return;}
        if(!where.part.parts.includes('drums')){say('הוסיפו תופים לחלק הבא כדי לשמוע בו מילוי.');return;}
        if(!where.part.fills.includes(where.localBar)){snapshot();where.part.fills.push(where.localBar);}
        model.authored=true;say('מילוי תופים נשמר לתיבה '+(target+1)+'.');return;
      }
      case 'clap': {
        const error=transport.beatOffset();
        if(error===null){say('נגנו את הסט ולחצו לפי ארבע הפעימות המוארות.');return;}
        const now=performance.now();
        if(now-model.lastClap<300) return;
        model.lastClap=now;
        if(Math.abs(error)<=.16){
          model.hits=Math.min(3,model.hits+1);
          el.textContent='מחיאת כף · '+model.hits+'/3';
          if(model.hits===3){award('pulse',20,'שלוש פעימות על הביט');say('שלוש על הביט. הקהל איתכם!');}
          else say('על הביט! '+model.hits+' מתוך 3.');
        } else say(error>0?'קצת מאוחר. נסו כשהנורה הבאה נדלקת.':'קצת מוקדם. חכו לפעימה הבאה.');
        return;
      }
      case 'step': {
        const pos=Number(el.dataset.step), active=scoreStep(song,pos).some(note=>note.id===model.selected);
        lane.steps[pos]=active?0:1;selector+=`[data-step="${pos}"]`;break;
      }
      case 'restore-pattern':lane.steps.fill(null);say('המקצב המקורי של הערוץ חזר.');break;
      case 'check':{
        if(!model.heard || !transport.playing){say('השמיעו לפחות תיבה אחת לפני בדיקת המיקס.');return;}
        if(song.fx.master<.1){say('העלו את העוצמה הכללית כדי לשמוע את המיקס.');return;}
        const feedback=challenges[model.task].check(song);
        if(feedback){say(feedback);return;}
        award('challenge-'+model.task,25,'משימת דאב · '+challenges[model.task].title);
        if(!model.done.includes(model.task))model.done.push(model.task);
        write('task.'+model.task,true);say('המיקס עומד במשימה. אפשר לעבור לבאה.');break;
      }
      case 'next-task':model.task=(model.task+1)%challenges.length; break;
      case 'edit-record':{
        const selected=model.records[-1-model.cut];if(!selected)return;
        if(write('handoff.'+selected.mode,selected))ctx.go(selected.mode+'/handoff');
        else say('פתיחת היצירה לעריכה נכשלה. נסו שוב.');
        return;
      }
      case 'cut':{
        const wasPlaying=transport.playing;transport.stop();model.cut=Number(el.dataset.index);
        model.song=model.cut<0?restoreSong(model.records[-1-model.cut].song):makeSong(cuts[model.cut],true);selector+=`[data-index="${model.cut}"]`;
        if(wasPlaying){void play();return;}break;
      }
      case 'voice-start':void booth.start();return;
      case 'voice-stop':booth.stop();return;
      case 'voice-discard':booth.discard();return;
      case 'voice-include':booth.toggle();return;
      case 'wav':void exportAudio();return;
      default:return;
    }
    draw(selector);
  }
  function input(e){
    if(e.target.matches('[data-title]'))e.target.setCustomValidity('');
    const id=e.target.dataset.range;if(!id)return;
    if(rangeEdit!==id){snapshot();rangeEdit=id;const undo=shell.querySelector('[data-action=undo]');if(undo)undo.disabled=false;}
    draft.changed();
    const song=model.song, val=Number(e.target.value);
    if(id==='bpm'){song.bpm=val;const stamp=shell.querySelector('.mu-bpm');stamp.textContent=val+' BPM';}
    else if(id==='gain')song.tracks[model.selected].gain=val/100;
    else if(id.startsWith('level-')) song.tracks[id.slice(6)].gain=val/100;
    else if(id in song.fx)song.fx[id]=val/100;
    transport.update();model.authored=true;
    const out=shell.querySelector(`[data-value="${id}"] bdi`); if(out)out.textContent=val+(id==='bpm'?' BPM':'%');
    if(id==='gain')shell.querySelector(`[data-action="artist"][data-id="${model.selected}"]`).dataset.silent=String(val===0||song.tracks[model.selected].muted);
  }
  function change(e){
    if(e.target.dataset.range){rangeEdit='';return;}
    const type=e.target.dataset.select;if(!type)return;
    if(type!=='seq-track')snapshot();
    const value=e.target.value,p=model.song.bars[model.part];
    switch(type){
      case 'quick-variation':model.song.tracks[model.selected].variation=Number(value);model.authored=true;model.solo=true;preview();return;
      case 'variation':model.song.tracks[model.selected].variation=Number(value);model.authored=true;break;
      case 'section':stopEditing();model.song.bars[model.part]=section(value,p.bars);break;
      case 'bars':stopEditing();p.bars=Number(value);p.fills=p.fills.filter(b=>b<p.bars);break;
      case 'seq-track':model.selected=value;break;
      case 'key':model.song.key=Number(value);model.authored=true;break;
    }
    draw(`[data-select="${type}"]`);
  }
  async function exportAudio(){
    if(model.exporting)return;
    const snap=restoreSong(model.song);
    model.exporting=true;draw();
    try{
      const wav=await renderWav(snap,32000,booth?.exportBlob);
      if(disposed)return;
      if(download)URL.revokeObjectURL(download);
      download=URL.createObjectURL(wav);
      say('ההקלטה מוכנה. לחצו על הורדת קובץ WAV.');
    }catch{if(!disposed)say('יצוא השמע נכשל. אפשר לנסות עיבוד קצר יותר.');}
    finally{if(!disposed){model.exporting=false;draw('.mu-download a');}}
  }
  function prefs(e){if(e.target.matches('details.mu-settings'))model.settings=e.target.open;}
  function hidden(){if(document.hidden){draft.flush();if(transport.playing||model.pending)transport.stop('interrupted');booth?.stop();booth?.player.pause();}}
  shell.addEventListener('submit',saveNamed);shell.addEventListener('click',click);shell.addEventListener('input',input);shell.addEventListener('change',change);shell.addEventListener('toggle',prefs,true);
  visualViewport?.addEventListener('resize',positionNameForm);
  visualViewport?.addEventListener('scroll',positionNameForm);
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',draft.flush);
  draw();
  return ()=>{draft.flush();window.removeEventListener('pagehide',draft.flush);disposed=true;observer?.disconnect();transport.stop();booth?.dispose();document.removeEventListener('visibilitychange',hidden);
    shell.removeEventListener('submit',saveNamed);shell.removeEventListener('click',click);shell.removeEventListener('input',input);shell.removeEventListener('change',change);shell.removeEventListener('toggle',prefs,true);
    visualViewport?.removeEventListener('resize',positionNameForm);
    visualViewport?.removeEventListener('scroll',positionNameForm);
    if(download)URL.revokeObjectURL(download);shell.remove();};
}
