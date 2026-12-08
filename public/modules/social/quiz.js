import {getData,escape,bidi,heading,safeRead,seededShuffle} from '../../shared.js';
import {today,dateLabel,dailyRows,submissionUrl,loadBoard} from './daily.js';
export async function mountQuiz(root,ctx,mode){
  const bank=await getData('quiz'),byId=new Map(bank.map(q=>[q.id,q])), daily=mode==='daily';
  const opened=today(),key=daily?'daily.'+opened:'quiz.round',abort=new AbortController();
  let g=safeRead(ctx.store,key,null);
  function newRound(){
    const seed=crypto.getRandomValues(new Uint32Array(1))[0],date=opened;
    return {uid:crypto.randomUUID(),date,index:0,finished:false,rewind:false,rows:daily?dailyRows(bank,date):seededShuffle(bank,seed).slice(0,10).map((q,i)=>({id:q.id,order:seededShuffle([0,1,2,3],seed+i+1),picked:null}))};
  }
  if(!g||daily&&g.date!==opened||!Array.isArray(g.rows)||g.rows.length!==(daily?5:10)||!g.rows.every(r=>r&&byId.has(r.id)&&Array.isArray(r.order)&&r.order.length===4&&new Set(r.order).size===4&&r.order.every(n=>Number.isInteger(n)&&n>=0&&n<=3)&&(r.picked===null||r.order.includes(r.picked)))||!Number.isInteger(g.index)||g.index<0||g.index>=g.rows.length)g=newRound();
  function save(){ctx.store.setItem(key,JSON.stringify(g));}
  const title=daily?'אתגר הסלקטורים היומי':'טריוויה בביט סטריט';
  const headingHtml=()=>heading(title,daily?'DAILY SOUND CLASH':'BEAT STREET RECORDS');
  const wins=()=>g.rows.filter(r=>r.picked===byId.get(r.id).answer).length;
  function render(focus=false){
    if(g.finished){result();return;}
    const row=g.rows[g.index],q=byId.get(row.id),done=row.picked!==null;
    const answers=row.order.map(idx=>{
      const right=done&&idx===q.answer,wrong=done&&idx===row.picked&&!right,removed=row.removed?.includes(idx);
      return '<button class="answer '+(right?'right':wrong?'wrong':'')+'" data-place="'+idx+'" '+(done||removed?'disabled':'')+'><span dir="auto">'+bidi(q.options[idx])+'</span>'+(right?'<small>✓ תשובה נכונה</small>':wrong?'<small>✕ הבחירה שלך</small>':removed?'<small>ירדה בריוויינד</small>':'')+'</button>';
    }).join('');
    root.innerHTML=headingHtml()+'<section class="sheet quiz"><div class="line-between"><strong>'+(daily?dateLabel(g.date):'סיבוב בחנות')+'</strong><span>שאלה '+(g.index+1)+' מתוך '+g.rows.length+'</span></div><div class="track"><i style="width:'+Math.round(100*(g.index+1)/g.rows.length)+'%"></i></div><h2 id="question" tabindex="-1">'+bidi(q.question)+'</h2><div class="choices">'+answers+'</div>'+(done?'<div class="explain" tabindex="-1" role="status"><b>'+(row.picked===q.answer?'✓ נכון!':'התשובה הנכונה היא '+bidi(q.options[q.answer]))+'</b><p>'+bidi(q.note)+'</p></div><button class="primary" data-next>'+ (g.index+1===g.rows.length?'לסיכום הסיבוב':'לשאלה הבאה')+' ←</button>':!daily&&!g.rewind?'<button class="button" data-rewind>ריוויינד · הסרת שתי אפשרויות</button>':'')+'</section>';
    if(focus)(root.querySelector(done?'.explain':'#question'))?.focus();
  }
  function result(){
    const pts=10+wins()*10;
    root.innerHTML=headingHtml()+'<section class="sheet quiz"><span class="venue-name">SIDE B</span><h2>'+wins()+' מתוך '+g.rows.length+' תשובות נכונות</h2><p>סיימת את הסיבוב עם '+pts+' ריספקט. התקליטים שהרווחת מחכים בארגז.</p><div class="action-row"><a class="primary" href="#crate">לארגז שלי</a>'+(daily?'<a class="button" href="#board">לטבלת היום</a>':'<button class="button" data-new>סיבוב נוסף</button>')+'</div>'+(daily&&g.date!==today()?'<p>היום התחלף. התוצאה נשמרה בדרכון ואפשר לפתוח את האתגר החדש מטבלת היום.</p>':daily?'<div class="explain"><b>רוצה להופיע בטבלת היום?</b><p>GitHub יפתח טופס מוכן. לאחר כניסה ואישור שלך יתפרסמו שם המשתמש וחמש הבחירות. אפשר להמשיך לשחק כאורח.</p><a class="button" rel="noopener noreferrer" target="_blank" href="'+escape(submissionUrl(g.date,g.rows))+'">כניסה ל־GitHub ופרסום תוצאה ↗</a></div>':'')+'</section>';
  }
  const click=e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const row=g.rows[g.index],q=byId.get(row.id);
    if(b.hasAttribute('data-place')&&!g.finished&&row.picked===null){row.picked=Number(b.dataset.place);save();render(true);}
    else if(b.hasAttribute('data-rewind')&&!daily&&!g.rewind&&!g.finished){g.rewind=true;row.removed=row.order.filter(n=>n!==q.answer).slice(0,2);save();render();}
    else if(b.hasAttribute('data-next')&&row.picked!==null&&!g.finished){
      if(g.index+1===g.rows.length){g.finished=true;save();ctx.award(daily?'daily:'+g.date:'quiz:'+g.uid,10+wins()*10,title);}
      else{g.index++;save();}render(true);
    }else if(b.hasAttribute('data-new')&&!daily){g=newRound();save();render(true);}
  };
  save();render();root.addEventListener('click',click,{signal:abort.signal});return ()=>abort.abort();
}
export async function mountBoard(root,ctx){
  const date=today(),bank=await getData('quiz'),abort=new AbortController();
  const local=safeRead(ctx.store,'daily.'+date,null);
  root.innerHTML=heading('טבלת הסלקטורים','DAILY SOUND CLASH')+'<section class="sheet"><h2>האתגר של '+dateLabel(date)+'</h2><p>חמש שאלות זהות לכל השחקנים. הדירוג נקבע לפי תשובות נכונות, ובתיקו לפי סדר ההגשה. סיבוב חדש נפתח בכל חצות UTC.</p><a class="primary" href="#daily">'+(local?.finished?'לתוצאה שלי':local?'להמשיך את האתגר':'לשחק באתגר היומי')+'</a></section><section class="sheet"><div class="line-between"><h2>השיאים של היום</h2><button class="button" data-refresh>רענון</button></div><div data-rank role="status"></div><p class="hint">טבלה קהילתית. לכל חשבון GitHub נספרת ההגשה התקינה הראשונה ביום. ההשתתפות פומבית ולפי אמון.</p></section>';
  const list=root.querySelector('[data-rank]');
  async function refresh(fresh=false){list.textContent='טוען תוצאות מ־GitHub…';try{const rows=await loadBoard(bank,date,abort.signal,fresh);if(abort.signal.aborted)return;list.innerHTML=rows.length?'<ol class="log-list">'+rows.slice(0,50).map(r=>'<li><bdi>'+escape(r.name)+'</bdi> · '+r.score+' / 5</li>').join('')+'</ol>':'<p>עוד אין תוצאה שפורסמה להיום. אפשר לפתוח את הטבלה עם הסיבוב שלך.</p>';}catch(err){if(!abort.signal.aborted)list.textContent=err.message;}}
  root.querySelector('[data-refresh]').addEventListener('click',()=>refresh(true),{signal:abort.signal});refresh();return ()=>abort.abort();
}
