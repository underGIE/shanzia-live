import {escape,heading} from '../../shared.js';
import {makeTransport} from '../music/engine.js';
import {locate,sections,totalBars} from '../music/score.js';
import {unpackMix} from './link.js';

export function mountMix(root,ctx,code){
  const mix=unpackMix(code);
  if(!mix){
    root.innerHTML=heading('הקישור ליצירה חלקי')+'<section class="sheet"><p>אפשר לבקש מהשולח להעתיק את הקישור המלא, או לבחור גרוב וליצור ממנו משהו חדש.</p><a class="primary" href="#discover">לגילוי מוזיקה</a></section>';return;
  }
  const {song,name}=mix, total=totalBars(song);
  root.innerHTML='<section class="mix-listen"><div class="mix-jacket" aria-hidden="true"><div class="mix-vinyl"></div></div><div class="mix-info"><p class="mix-kind">יצירה ששותפה איתך</p><h1 dir="auto">'+escape(name||'היצירה שלי')+'</h1><p><bdi>'+song.bpm+' BPM</bdi> · '+total+' תיבות</p><div class="mix-position" aria-hidden="true"><span></span></div><div class="mix-now" data-where></div><div class="action-row"><button class="primary" data-play aria-pressed="false">▶ להשמעת היצירה</button><button class="button" data-remix>ליצור גרסה משלי</button></div><p role="status" data-state></p></div></section>';
  const play=root.querySelector('[data-play]'),where=root.querySelector('[data-where]'),progress=root.querySelector('.mix-position span'),status=root.querySelector('[data-state]');
  const abort=new AbortController();let starting=false,lastBar=-1;
  function stopped(reason){starting=false;play.textContent='▶ להשמעת היצירה';play.setAttribute('aria-pressed','false');root.classList.remove('mix-playing');if(reason==='finished')status.textContent='היצירה הסתיימה.';}
  const transport=makeTransport(()=>song,({step})=>{
    const bar=Math.floor(step/16);if(lastBar===bar)return;
    lastBar=bar;where.textContent=sections[locate(song,bar).part.type].label+' · תיבה '+(bar+1)+' מתוך '+total;progress.style.width=String(100*(bar+1)/total)+'%';
  },stopped);
  play.addEventListener('click',async()=>{
    if(transport.playing||starting){transport.stop();return;}
    starting=true;lastBar=-1;status.textContent='';
    try{await transport.start(false);if(abort.signal.aborted||!transport.playing)return;root.classList.add('mix-playing');play.textContent='■ עצירת היצירה';play.setAttribute('aria-pressed','true');}
    catch{if(!abort.signal.aborted)status.textContent='השמע לא התחיל. אפשר לנסות שוב.';}finally{starting=false;}
  },{signal:abort.signal});
  root.querySelector('[data-remix]').onclick=()=>ctx.go('stage/remix/'+code);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)transport.stop();},{signal:abort.signal});
  return ()=>{abort.abort();transport.stop();};
}
