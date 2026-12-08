import {makeTransport} from './modules/music/engine.js';
import {cuts,makeSong} from './modules/music/score.js';

// Each area has its own arrangement. The same sample-clock transport drives the concert.
const stations=[
 {name:'חוף קינגסטון',cut:2,bpm:68,parts:['bass','keys','perc']},
 {name:'מרכז העיר',cut:0,bpm:78,parts:['bass','drums','guitar','keys']},
 {name:'צפון קינגסטון',cut:1,bpm:84,parts:['drums','bass','horns']},
 {name:'מזח ריי טאון',cut:2,bpm:72,parts:['guitar','keys','bass']},
 {name:'טרנץ׳ טאון',cut:0,bpm:74,parts:['bass','drums','perc','guitar']},
 {name:'קרוסרודס',cut:1,bpm:87,parts:['drums','keys','horns','guitar']}
];
function arrangement(index){
 const p=stations[index],s=makeSong(cuts[p.cut],true);s.bpm=p.bpm;s.fx.master=.32;
 for(const [id,track] of Object.entries(s.tracks)){track.muted=!p.parts.includes(id);}
 return s;
}
const zones={palisadoes:0,downtown:1,waterhouse:2,raetown:3,trenchtown:4,crossroads:5};
export function streetRadio(button,onStart){
 let zone=0,song=arrangement(0),on=false,disposed=false;
 const abort=new AbortController();
 function show(){button.setAttribute('aria-pressed',String(on));button.title=(on?'עצירת':'הפעלת')+' מוזיקת רחוב · '+stations[zone].name;button.setAttribute('aria-label',button.title);}
 const transport=makeTransport(()=>song,()=>{},()=>{on=false;show();});
 async function toggle(){
  if(on){transport.stop();return;}
  on=true;show();onStart();
  try{await transport.start(true);}catch{on=false;show();button.title='מוזיקת הרחוב לא זמינה כרגע';}
 }
 button.hidden=false;show();button.addEventListener('click',toggle,{signal:abort.signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)transport.stop();},{signal:abort.signal});
 return {district(id,theme){const next=theme==='beach'?0:zones[id];if(disposed||next===undefined||next===zone)return;zone=next;song=arrangement(zone);transport.update();show();},dispose(){disposed=true;abort.abort();transport.stop();button.hidden=true;}};
}
