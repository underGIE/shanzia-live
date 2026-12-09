import {escape,heading,picture,safeRead} from './shared.js';

export const rooms=[
 ['stage','הבמה המרכזית','לבנות ביט ולהוסיף לו נגנים','building_national_stadium','create'],
 ['studio','אולפן הדאב','לשמוע ולערוך את המיקס','building_tubbys','create'],
 ['conductor','המנצח','ניסוי במגע עם כל הלהקה','building_national_stadium','create'],
 ['jukebox','הג׳וקבוקס','לנגן עיבודי בית ויצירות שלך','ui_icon_speaker','listen'],
 ['discover','גילוי מוזיקה','לשמוע גרוב ולקחת אותו לבמה','ui_icon_note','listen'],
 ['crosstune','תשבצי שירים','לזהות שיר ולפתור את הלוח','building_skateland','play'],
 ['arrow','תשחצים','לפתור לפי החצים שעל הלוח','ui_icon_grid','play'],
 ['crossword','תשבצים','לבחור לוח רגאיי בעברית','building_studio_one','play'],
 ['quiz','ביט סטריט','לבדוק מה יודעים על רגאיי','building_record_shop','play'],
 ['fishing','מזח ריי טאון','להטיל חכה ולאסוף את השלל','building_rae_town_pier','city'],
 ['flights','שדה התעופה','לטוס ולצבור חותמות בדרכון','building_airport','city'],
 ['cinema','קולנוע קינגסטון','לצפות בסרט ולשמוע את האנשים','intro_scene_people_1','listen'],
 ['legends','חצר התרבות','לגלות את הסיפור מאחורי התמונה','building_culture_yard','city'],
 ['crate','ארגז התקליטים','לדפדף בעטיפות ובסיפורי האלבומים','building_randys','listen'],
 ['board','אתגר הסלקטורים','לשחק באתגר של היום','ui_icon_star','play']
];
const labels={create:'יצירה',listen:'האזנה וצפייה',play:'חידות ומשחקים',city:'טיול בעיר'};
export const tabs=[['discover','גילוי','ui_icon_note'],['stage','יצירה','ui_icon_drum'],['map','מפה','ui_icon_grid'],['rooms','תחנות','ui_icon_faders'],['profile','שלי','ui_icon_person']];
const allowed=new Set(['intro','mix','map','profile','rooms','ending','daily','record',...rooms.map(r=>r[0])]);
export function knownRoute(value){return typeof value==='string'&&value.length<=4000&&allowed.has(value.split('/')[0]);}
export function titleFor(route){
 const mode=route.split('/')[0];
 return rooms.find(r=>r[0]===mode)?.[1]||({intro:'ברוכים הבאים לקינגסטון',map:'מפת קינגסטון',mix:'יצירה ששותפה',rooms:'התחנות בקינגסטון',ending:'הדרן',daily:'האתגר היומי',record:'תקליט מהארגז',profile:'הדרכון שלי'})[mode]||'קינגסטון';
}
export function initialRoute(store){
 const returning=store.getItem('intro.seen')||store.getItem('score')||store.getItem('music.stage')||store.getItem('music.studio')||store.getItem('music.draft.stage')||store.getItem('music.draft.studio')||store.getItem('kingston.world.v1')||store.getItem('quiz.round');
 return returning?'discover':'intro';
}
export function tabFor(mode){
 if(['stage','studio','mix','conductor'].includes(mode))return 'stage';
 if(['ending','crate','record','profile'].includes(mode))return 'profile';
 if(['map','fishing','flights','legends'].includes(mode))return 'map';
 if(['discover','jukebox','cinema'].includes(mode))return 'discover';
 return 'rooms';
}
export function mountStations(root,filter){
 const group=Object.hasOwn(labels,filter)?filter:'all';
 const filters=[['all','הכול'],...Object.entries(labels)];
 root.innerHTML=heading('התחנות בקינגסטון','KINGSTON DIRECTORY')+'<nav class="directory-filters" aria-label="סוג התחנה">'+filters.map(([id,name])=>'<a '+(group===id?'aria-current="true" ':'')+'href="#rooms'+(id==='all'?'':'/'+id)+'">'+name+'</a>').join('')+'</nav>'+
   Object.entries(labels).filter(([id])=>group==='all'||group===id).map(([id,name])=>'<section class="directory-section"><h2>'+name+'</h2><div class="room-grid">'+rooms.filter(r=>r[4]===id).map(([route,title,info,art])=>'<a class="room-card" href="#'+route+'">'+picture(art)+'<div><strong>'+title+'</strong><small>'+info+'</small></div><span class="directory-arrow" aria-hidden="true">←</span></a>').join('')+'</div></section>').join('')+
   '<a class="intro-replay" href="#intro">▶ הסרט של קינגסטון</a>';
}
export function personalLinks(store){
 const library=safeRead(store,'music.library',[]), latest=Array.isArray(library)?library[0]:null;
 const legacy=!!(store.getItem('music.stage')||store.getItem('music.studio')),saved=safeRead(store,'discovery.bookmarks.v1',[]);
 const hasSong=!!latest||legacy, count=Array.isArray(saved)?new Set(saved.filter(x=>typeof x==='string')).size:0;
 const song=hasSong?'<a class="work-link" href="#jukebox/saved">'+picture('ui_icon_speaker')+'<span><strong>היצירות שלי</strong><small dir="auto">'+escape(latest?.name||'הסט השמור')+'</small></span><i>←</i></a>':'<a class="work-link" href="#stage">'+picture('ui_icon_drum')+'<span><strong>היצירה הראשונה שלי</strong><small>לבחור קצב ולהוסיף לו כלי</small></span><i>←</i></a>';
 const drafts=['stage','studio'].map(mode=>{
   const draft=safeRead(store,'music.draft.'+mode,null);
   if(!draft?.song?.bars?.length)return '';
   const where=mode==='stage'?'בבמה':'באולפן';
   return '<a class="work-link" href="#'+mode+'">'+picture(mode==='stage'?'ui_icon_drum':'ui_icon_faders')+'<span><strong>להמשיך את הטיוטה '+where+'</strong><small dir="auto">'+escape(draft.name||draft.source||'העיבוד האחרון שלך')+'</small></span><i>←</i></a>';
 }).join('');
 return '<div class="work-links">'+drafts+(hasSong||!drafts?song:'')+'<a class="work-link" href="#discover/saved">'+picture('ui_icon_note')+'<span><strong>הגרובים ששמרתי</strong><small>'+count+' שמורים בגילוי</small></span><i>←</i></a></div>';
}
