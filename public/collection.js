import {personalLinks} from './navigation.js';
import {escape,bidi,heading,getData,asset} from './shared.js';
import {active,profiles,addProfile,switchTo,score,achievements,persistent} from './player.js';
export async function mountCollection(root,ctx,route){
 const records=await getData('records'), abort=new AbortController();
 const [where,detail]=route.split('/'), owned=score(ctx.store).owned;
 if(where==='record'){
   const r=records.find(row=>row.id===Number(detail));if(!r){ctx.go('crate');return ()=>{};}
   const apple=new URL('https://music.apple.com/us/search');apple.searchParams.set('term',r.artist+' '+r.title);
   root.innerHTML=heading('מתוך ארגז התקליטים','SLEEVE NOTES')+'<article class="sheet record-sheet"><img class="sleeve" src="'+asset('assets/sleeves/sleeve_'+r.id+'.png')+'" alt="'+escape(r.title)+'"><div><small><bdi>'+r.year+' · '+escape(r.label)+'</bdi></small><h2 dir="auto">'+escape(r.title)+'</h2><bdi>'+escape(r.artist)+'</bdi><p>'+bidi(r.linerNoteHe)+'</p><div class="action-row"><a class="button" href="#crate">חזרה לארגז</a><a href="'+escape(apple.href)+'" rel="noopener noreferrer" target="_blank">חיפוש ההקלטה ב־Apple Music ↗</a></div></div></article>';
 }else{
   const filter=detail==='owned';let bins=detail==='artists';
   const card=r=>'<a class="album" href="#record/'+r.id+'"><img class="sleeve" loading="lazy" src="'+asset('assets/sleeves/sleeve_'+r.id+'.png')+'" alt=""><strong lang="en">'+escape(r.title)+'</strong><small lang="en">'+escape(r.artist)+'</small>'+(r.id<=owned?'<span class="badge-owned">✓ באוסף</span>':'')+'</a>';
   const selected=records.filter(r=>!filter||r.id<=owned);
   const shelving=bins?[...new Set(records.map(r=>r.artist))].sort().map(a=>'<details class="sheet"><summary><bdi>'+escape(a)+'</bdi></summary><div class="album-grid">'+records.filter(r=>r.artist===a).sort((a,b)=>a.year-b.year).map(card).join('')+'</div></details>').join(''):'<div class="album-grid">'+selected.map(card).join('')+'</div>';
   root.innerHTML=heading('ארגז התקליטים',"RANDY’S RECORDS")+'<div class="action-row tabs"><a class="pill" aria-pressed="'+(!filter&&!bins)+'" href="#crate">כל 20 התקליטים</a><a class="pill" aria-pressed="'+filter+'" href="#crate/owned">האוסף שלי · '+owned+'</a><a class="pill" aria-pressed="'+bins+'" href="#crate/artists">לפי אמן</a></div>'+shelving+(filter&&!owned?'<section class="sheet"><p>הארגז מחכה לתקליט הראשון שלך. סיימו פעילות באחת התחנות כדי להוסיף אותו.</p><a class="button" href="#quiz">לחנות בביט סטריט</a></section>':'');
 }
 return ()=>abort.abort();
}
export function mountProfile(root,ctx){
 const abort=new AbortController(),s=score(ctx.store),player=active(),goals=achievements(s);
 root.innerHTML=heading('הדרכון שלי','SELECTOR PASSPORT')+personalLinks(ctx.store)+'<div class="profile-grid"><section class="sheet"><h2>'+escape(player.name)+'</h2><p>'+s.respect+' ריספקט · '+s.owned+' מתוך 20 תקליטים</p><div class="action-row"><a href="#crate/owned" class="button">האוסף שלי</a><a href="#board" class="primary">טבלת הסלקטורים</a></div></section><section class="sheet"><h2>שחקנים במכשיר</h2><p>אפשר לשמור התקדמות בשם או להחליף שחקן. בפעם הראשונה הכינוי שומר את ההתקדמות של האורח.</p><label for="nickname">כינוי</label><div class="action-row"><input class="namebox" id="nickname" maxlength="28" autocomplete="off"><button class="button" data-add>כניסה בכינוי</button></div><p role="status" data-profile-status></p><div class="action-row">'+profiles().map(p=>'<button class="pill" aria-pressed="'+(p.id===player.id)+'" data-player="'+escape(p.id)+'">'+escape(p.name)+'</button>').join('')+'</div></section></div><section class="sheet"><h2>הדרך להדרן</h2><p>אספו 20 תקליטים, פתרו שלושה לוחות שונים ובקרו דרך משחק בארבעת חלקי העיר.</p><ul class="goals">'+goals.map(g=>'<li class="'+(g.done?'done':'')+'">'+(g.done?'✓':'○')+' '+g.title+'</li>').join('')+'</ul><p>'+Math.min(3,s.events.filter(e=>['arrow','crossword','crosstune'].includes(e.route)).length)+' / 3 לוחות · '+s.owned+' / 20 תקליטים</p>'+(finishable(s)?'<a class="primary" href="#ending">להדרן בקינגסטון ←</a>':'')+'</section><section class="sheet"><h2>ההישגים האחרונים</h2>'+(s.events.length?'<ul class="log-list">'+s.events.slice(-8).reverse().map(e=>'<li>'+escape(e.label)+' · '+e.points+' ריספקט</li>').join('')+'</ul>':'<p>אחרי הפעילות הראשונה יופיע כאן ההישג שלך.</p>')+'</section><p class="hint">'+(persistent()?'המשחק והיצירות נשמרים בדפדפן הזה. מחיקת נתוני האתר מוחקת גם אותם.':'הדפדפן חסם שמירה מקומית. ההתקדמות זמינה כעת לחלון הפתוח בלבד.')+'</p>';
 const input=root.querySelector('#nickname'),status=root.querySelector('[data-profile-status]');
 function select(){try{addProfile(input.value);ctx.reload();}catch(e){status.textContent=e.message;}}
 root.querySelector('[data-add]').addEventListener('click',select,{signal:abort.signal});input.addEventListener('keydown',e=>{if(e.key==='Enter')select();},{signal:abort.signal});
 for(const b of root.querySelectorAll('[data-player]'))b.addEventListener('click',()=>{switchTo(b.dataset.player);ctx.reload();},{signal:abort.signal});
 return ()=>abort.abort();
}
function finishable(s){return s.owned>=20&&s.events.filter(e=>['arrow','crossword','crosstune'].includes(e.route)).length>=3&&achievements(s).every(g=>g.done);}
export function mountEnding(root,ctx){
 if(!finishable(score(ctx.store))){ctx.go('profile');return ()=>{};}
 root.innerHTML=heading('הדרן בקינגסטון','ONE LOVE')+'<article class="sheet record-sheet"><img class="sleeve" src="'+asset('assets/ui/intro_scene_stage_1.png')+'" alt="הבמה בקינגסטון"><div><h2>העיר עלתה לבמה</h2><p>הארגז מלא, האולפן פתוח, ואפשר לחזור לכל תקליט. תודה לזמרים ולנגניות, למפיקות ולסלקטורים שהביאו את המוזיקה של ג׳מייקה לעולם.</p><div class="action-row"><a href="#jukebox" class="primary">לנגן את ההדרן</a><a href="#map" class="button">חזרה לקינגסטון</a></div></div></article>';return ()=>{};
}
