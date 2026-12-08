import {streetRadio} from './street-radio.js';
import {asset,picture,escape,heading} from './shared.js';
import {makeStore,score,award} from './player.js';
import {mountProfile,mountEnding,mountCollection} from './collection.js';
import {mountBoard,mountQuiz} from './modules/social/quiz.js';
import {mountCinema,closeFilm} from './modules/culture/cinema.js';
const main=document.querySelector('#main'),nav=document.querySelector('#nav'),notice=document.querySelector('#notice');
const rooms=[
 ['stage','הבמה המרכזית','הרכבת שיר והופעה חיה','building_national_stadium'],
 ['studio','אולפן הדאב','סיקוונסר, מיקס ואתגרים','building_tubbys'],
 ['jukebox','הג׳וקבוקס','קטעי הבית של קינגסטון','ui_icon_speaker'],
 ['crosstune','תשבץ שירים','רמזים והאזנה ב־CROSSTUNE','building_skateland'],
 ['arrow','תשחצים','חצים ורמזים בתוך הלוח','ui_icon_grid'],
 ['crossword','תשבצים','תשעה לוחות עבריים','building_studio_one'],
 ['quiz','ביט סטריט','טריוויה בחנות התקליטים','building_record_shop'],
 ['fishing','מזח ריי טאון','חכה, חוט וסבלנות','building_rae_town_pier'],
 ['flights','שדה התעופה','16 יעדים וחותמות דרכון','building_airport'],
 ['cinema','קולנוע קינגסטון','סרטים על התרבות והצליל','intro_scene_people_1'],
 ['legends','חצר התרבות','אגדות הרגאיי וגלריה','building_culture_yard'],
 ['crate','ארגז התקליטים','20 עטיפות וסיפורי תקליטים','building_randys'],
 ['board','אתגר הסלקטורים','חמש שאלות וטבלת שיאים יומית','ui_icon_star']
];
const tabs=[['map','מפה','ui_icon_grid'],['stage','במה','ui_icon_drum'],['studio','אולפן','ui_icon_faders'],['rooms','תחנות','ui_icon_note'],['profile','דרכון','ui_icon_person']];
const allowed=new Set(['map','profile','rooms','ending','daily','record',...rooms.map(r=>r[0])]);
let revision=0,cleanup=()=>{},toastTimer;
function go(route){if(!allowed.has(String(route).split('/')[0]))return;const hash='#'+route;if(location.hash===hash)render();else location.hash=hash;}
function meters(store){const s=score(store);document.querySelector('#respect').textContent=s.respect;document.querySelector('#owned').textContent=s.owned;}
function showAward(e){
 clearTimeout(toastTimer);notice.innerHTML='<div class="notice">+'+e.points+' ריספקט · '+escape(e.label)+(e.record?' · <a href="#record/'+e.record+'">תקליט חדש ←</a>':'')+'</div>';toastTimer=setTimeout(()=>notice.replaceChildren(),5400);
}
function stations(el){
 el.innerHTML=heading('התחנות בקינגסטון','KINGSTON DIRECTORY')+'<div class="room-grid">'+rooms.map(([r,name,copy,img])=>'<a class="room-card" href="#'+r+'">'+picture(img)+'<div><strong>'+name+'</strong><small>'+copy+'</small></div></a>').join('')+'</div>';
}
async function render(){
 const version=++revision;cleanup();cleanup=()=>{};
 let route=location.hash.slice(1)||'map';if(route==='home'||route==='main'||!allowed.has(route.split('/')[0]))route='map';
 const mode=route.split('/')[0],store=makeStore();meters(store);
 if(['studio','stage','jukebox','crosstune'].includes(mode))closeFilm();
 const tab=tabs.some(([r])=>r===mode)?mode:mode==='board'||mode==='daily'||mode==='ending'?'profile':'rooms';
 nav.innerHTML='<div class="navin">'+tabs.map(([r,label,sprite])=>'<a href="#'+r+'" '+(r===tab?'aria-current="page"':'')+'>'+picture(sprite)+'<span>'+label+'</span></a>').join('')+'</div>';
 const radio=mode==='map'?streetRadio(document.querySelector('#street-sound'),()=>closeFilm()):null;
 cleanup=()=>radio?.dispose();
 const ctx={asset,go,store,onDistrict:(id,theme)=>radio?.district(id,theme),getRespect:()=>score(store).respect,reload:()=>{notice.replaceChildren();render();},award:(key,points,label)=>{if(version!==revision)return false;const e=award(store,key,points,label,mode);if(!e)return false;meters(store);showAward(e);return true;}};
 const room=document.createElement('div');room.dataset.route=mode;main.replaceChildren(room);main.focus({preventScroll:true});window.scrollTo(0,0);
 room.innerHTML='<div class="loading" role="status">פותחים את התחנה…</div>';
 try{
   let dispose;
   if(['map','fishing','flights','legends'].includes(mode)){const m=await import('./modules/world/index.js');if(version!==revision)return;dispose=await m.mountWorld(room,ctx,mode);}
   else if(['stage','studio','jukebox'].includes(mode)){const m=await import('./modules/music/index.js');if(version!==revision)return;dispose=await m.mountMusic(room,ctx,mode);}
   else if(['arrow','crosstune','crossword'].includes(mode)){const m=await import('./modules/puzzles/index.js');if(version!==revision)return;dispose=await m.mountPuzzles(room,ctx,mode);}
   else if(mode==='quiz'||mode==='daily')dispose=await mountQuiz(room,ctx,mode);
   else if(mode==='board')dispose=await mountBoard(room,ctx);
   else if(mode==='crate'||mode==='record')dispose=await mountCollection(room,ctx,route);
   else if(mode==='profile')dispose=mountProfile(room,ctx);
   else if(mode==='ending')dispose=mountEnding(room,ctx);
   else if(mode==='cinema')dispose=mountCinema(room,ctx);
   else stations(room);
   if(version!==revision){if(typeof dispose==='function')dispose();return;}
   cleanup=()=>{radio?.dispose();if(typeof dispose==='function')dispose();};
   document.title=(rooms.find(r=>r[0]===mode)?.[1]||tabs.find(r=>r[0]===mode)?.[1]||'קינגסטון')+' · Shanzia';
 }catch(err){
   if(version!==revision)return;
   console.error('Room failed to open',mode,err instanceof Error?err.message:'');
   room.innerHTML='<section class="sheet"><h1>התחנה לא נטענה</h1><p>אפשר לנסות שוב או להיכנס לתחנה אחרת.</p><div class="action-row"><button class="button" data-retry>ניסיון נוסף</button><a class="button" href="#rooms">לכל התחנות</a></div></section>';
   room.querySelector('[data-retry]').onclick=render;
 }
}
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
window.addEventListener('hashchange',render);window.addEventListener('pagehide',()=>{++revision;cleanup();cleanup=()=>{};closeFilm();});
window.addEventListener('pageshow',e=>{if(e.persisted)render();});render();
