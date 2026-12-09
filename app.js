import {streetRadio} from './street-radio.js';
import {asset,picture,escape} from './shared.js';
import {makeStore,score,award} from './player.js';
import {mountProfile,mountEnding,mountCollection} from './collection.js';
import {mountBoard,mountQuiz} from './modules/social/quiz.js';
import {mountCinema,closeFilm} from './modules/culture/cinema.js';
import {tabs,knownRoute,titleFor,initialRoute,tabFor,mountStations} from './navigation.js';
import {presentShare} from './modules/mix/share.js';
import {unpackMix} from './modules/mix/link.js';

const main=document.querySelector('#main'),nav=document.querySelector('#nav'),notice=document.querySelector('#notice');
let revision=0,cleanup=()=>{},dismissShare=()=>{},toastTimer;
function go(route){
 if(!knownRoute(route))return;
 if(location.hash==='#'+route)render();else location.hash=route;
}
function meters(store){
 const s=score(store);document.querySelector('#respect').textContent=s.respect;document.querySelector('#owned').textContent=s.owned;
}
function showAward(e){
 clearTimeout(toastTimer);
 notice.innerHTML='<div class="notice">+'+e.points+' ריספקט · '+escape(e.label)+(e.record?' · <a href="#record/'+e.record+'">לתקליט החדש ←</a>':'')+'</div>';
 toastTimer=setTimeout(()=>notice.replaceChildren(),5400);
}
function returnTarget(source){
 const labels={discover:'חזרה לגילוי',rooms:'חזרה לתחנות',mix:'חזרה ליצירה',profile:'חזרה לדרכון'};
 const mode=source?.split('/')[0];
 return knownRoute(source)&&Object.hasOwn(labels,mode)?{route:source,label:labels[mode]}:{route:'map',label:'חזרה למפה'};
}
let previousRoom={route:'',origin:''};
const productionRooms=new Set(['stage','studio','jukebox']);
async function render(event){
 const version=++revision;cleanup();cleanup=()=>{};dismissShare();dismissShare=()=>{};
 const store=makeStore(),fragment=location.hash.slice(1);
 const route=knownRoute(fragment)?fragment:fragment?'map':initialRoute(store);
 const [mode,entry='',code='']=route.split('/');
 const origin=event?.oldURL?new URL(event.oldURL).hash.slice(1):'';
 if(!history.state?.shanziaOrigin&&knownRoute(origin)&&origin.split('/')[0]!==mode){
   const inProduction=productionRooms.has(mode)&&productionRooms.has(origin.split('/')[0]);
   const from=inProduction&&previousRoom.origin?previousRoom.origin:origin;
   history.replaceState({...history.state,shanziaOrigin:from},'');
 }
 const back=returnTarget(history.state?.shanziaOrigin);
 previousRoom={route,origin:back.route};
 if(mode!=='intro'&&!store.getItem('intro.seen'))store.setItem('intro.seen','1');
 meters(store);
 if(['studio','stage','jukebox','crosstune','intro','discover','mix','conductor'].includes(mode))closeFilm();
 document.body.dataset.room=mode;
 nav.hidden=mode==='intro';document.querySelector('.mast').hidden=mode==='intro';
 if(!nav.hidden){
   const tab=tabFor(mode);
   nav.innerHTML='<div class="navin">'+tabs.map(([r,label,sprite])=>'<a href="#'+r+'" '+(r===tab?'aria-current="'+(mode===r?'page':'location')+'"':'')+'>'+picture(sprite)+'<span>'+label+'</span></a>').join('')+'</div>';
 }
 const radio=mode==='map'?streetRadio(document.querySelector('#street-sound'),()=>closeFilm()):null;
 cleanup=()=>radio?.dispose();
 const ctx={
   asset,go,store,route,backRoute:back.route,backLabel:back.label,sharedSong:mode==='stage'&&entry==='remix'?unpackMix(code):null,
   onDistrict:(id,theme)=>radio?.district(id,theme),getRespect:()=>score(store).respect,
   reload:()=>{notice.replaceChildren();render();},
   shareSong:(song,name,trigger)=>{if(version===revision){dismissShare();dismissShare=presentShare(song,name,trigger);}},
   award:(key,points,label)=>{
     if(version!==revision)return false;
     const e=award(store,key,points,label,mode);if(!e)return false;
     meters(store);showAward(e);return true;
   }
 };
 const room=document.createElement('div');room.dataset.route=mode;main.replaceChildren(room);main.focus({preventScroll:true});window.scrollTo(0,0);
 room.innerHTML='<div class="loading" role="status">פותחים את התחנה…</div>';
 try{
   let dispose;
   if(mode==='intro'){const m=await import('./modules/intro/index.js');if(version!==revision)return;dispose=m.mountIntro(room,ctx);}
   else if(mode==='conductor'){const m=await import('./modules/conductor/index.js');if(version!==revision)return;dispose=await m.mountConductor(room,ctx);}
   else if(mode==='discover'){const m=await import('./modules/discovery/index.js');if(version!==revision)return;dispose=await m.mountDiscovery(room,ctx,route);}
   else if(mode==='mix'||(mode==='stage'&&entry==='remix'&&!ctx.sharedSong)){const m=await import('./modules/mix/index.js');if(version!==revision)return;dispose=m.mountMix(room,ctx,mode==='mix'?entry:'');}
   else if(['map','fishing','flights','legends'].includes(mode)){const m=await import('./modules/world/index.js');if(version!==revision)return;dispose=await m.mountWorld(room,ctx,mode);}
   else if(['stage','studio','jukebox'].includes(mode)){const m=await import('./modules/music/index.js');if(version!==revision)return;dispose=await m.mountMusic(room,ctx,mode,entry);}
   else if(['arrow','crosstune','crossword'].includes(mode)){const m=await import('./modules/puzzles/index.js');if(version!==revision)return;dispose=await m.mountPuzzles(room,ctx,mode);}
   else if(mode==='quiz'||mode==='daily')dispose=await mountQuiz(room,ctx,mode);
   else if(mode==='board')dispose=await mountBoard(room,ctx);
   else if(mode==='crate'||mode==='record')dispose=await mountCollection(room,ctx,route);
   else if(mode==='profile')dispose=mountProfile(room,ctx);
   else if(mode==='ending')dispose=mountEnding(room,ctx);
   else if(mode==='cinema')dispose=mountCinema(room,ctx);
   else mountStations(room,entry);
   if(version!==revision){if(typeof dispose==='function')dispose();return;}
   cleanup=()=>{radio?.dispose();if(typeof dispose==='function')dispose();};
   if(back.route!=='map')for(const a of room.querySelectorAll('a.back[href="#map"]')){a.href='#'+back.route;a.textContent=back.label;}
   document.title=titleFor(route)+' · Shanzia';
 }catch(error){
   if(version!==revision)return;
   console.error('Room failed to open',mode,error instanceof Error?error.message:'');
   room.innerHTML='<section class="sheet"><h1>התחנה לא נטענה</h1><p>אפשר לנסות שוב או להיכנס לתחנה אחרת.</p><div class="action-row"><button class="button" data-retry>ניסיון נוסף</button><a class="button" href="#rooms">לכל התחנות</a></div></section>';
   room.querySelector('[data-retry]').onclick=()=>render();
 }
}
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
window.addEventListener('hashchange',render);
window.addEventListener('pagehide',()=>{++revision;cleanup();cleanup=()=>{};dismissShare();closeFilm();});
window.addEventListener('pageshow',e=>{if(e.persisted)render();});render();
