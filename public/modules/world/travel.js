import {el,button,json,header,shuffle,file} from './shared.js';
const dayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const plural=n=>n===1?'חותמת אחת':n+' חותמות';
export async function flightsMode({root,ctx,mem,signal}){
  const dest=await json('destinations.json');if(signal.aborted)return;
  const heading=header('KIN · NORMAN MANLEY INTERNATIONAL','טיסות מקינגסטון');
  const space=el('div','kw-flightspace');root.replaceChildren(heading,space);
  function start(d){const day=dayKey(),had=Boolean(mem.read().stamps?.[d.id]),questions=shuffle(d.questions).slice(0,8);let i=0,score=0;
    function question(){const q=questions[i],box=el('section','kw-card kw-question'),line=el('div','kw-ticket');
      line.append(el('b',null,'KIN → '+d.code),el('span',null,(i+1)+' / '+questions.length));box.append(line,el('h2',null,q.questionHe));
      const choices=el('div','kw-choices'),feedback=el('div','kw-feedback');feedback.setAttribute('aria-live','polite');let picked=false;
      const ordered=shuffle(q.choicesHe.map((text,index)=>({text,index})));
      for(const item of ordered)choices.append(button(item.text,()=>{
        if(picked)return;picked=true;const correct=item.index===q.answer;if(correct)score++;
        [...choices.children].forEach((b,index)=>{b.disabled=true;if(ordered[index].index===q.answer)b.classList.add('kw-good');if(!correct&&ordered[index].index===item.index)b.classList.add('kw-bad');});
        feedback.append(el('b',null,correct?'תשובה נכונה':'התשובה הנכונה · '+q.choicesHe[q.answer]),el('p',null,q.explanationHe));
        const next=button(i===questions.length-1?'נחיתה והחתמת דרכון':'השאלה הבאה',()=>{i++;if(i<questions.length)question();else land();},'kw-button kw-primary');
        feedback.append(next);next.focus({preventScroll:true});
      },'kw-button kw-answer'));
      box.append(choices,feedback);space.replaceChildren(box);box.querySelector('h2').tabIndex=-1;box.querySelector('h2').focus({preventScroll:true});
    }
    function land(){const now=dayKey(),points=score*(had?5:10);const newDay=mem.read().flightLog?.[d.id]!==now;
      mem.save(s=>{s.stamps={...s.stamps,[d.id]:true};s.flightLog={...s.flightLog,[d.id]:now};});
      if(newDay&&points)ctx.award('world.flight.'+d.id+'.'+now,points,d.cityHe);
      const card=el('div','kw-card kw-arrival');card.append(el('span','kw-stamp',d.code),el('h2',null,'נחיתה ב'+d.cityHe),
        el('p',null,d.cardHe),el('strong',null,score+' / 8 תשובות נכונות · '+(newDay?points:0)+' כבוד'),button('חזרה ללוח ההמראות',board,'kw-button kw-primary'));space.replaceChildren(card);
    }
    if(mem.read().flightLog?.[d.id]===day){board();return;}question();
  }
  function board(){
    const stamps=mem.read().stamps||{},n=Object.keys(stamps).length,log=mem.read().flightLog||{},day=dayKey();
    const passport=el('div','kw-passport');passport.append(el('h2',null,'הדרכון שלך'),el('span',null,plural(n)+' מתוך '+dest.length));
    const seals=el('div','kw-seals');for(const d of dest.filter(d=>stamps[d.id]))seals.append(el('span','kw-stamp',d.code));passport.append(seals);
    const note=el('p','kw-note','בכל טיסה שמונה שאלות על הרגאיי המקומי. השלמת טיסה מוסיפה חותמת ופותחת יעד נוסף. אפשר לטוס לכל עיר פעם ביום.');
    const list=el('div','kw-board');dest.forEach((d,i)=>{
      const row=el('div','kw-route'),code=el('b','kw-code',d.code),info=el('div');
      info.append(el('strong',null,d.cityHe),el('small',null,d.countryHe));const needed=Math.max(0,i-1-n);
      const btn=button(needed?'חסרות '+plural(needed):log[d.id]===day?'הושלם היום':'עלייה למטוס',()=>{
        const ticket=el('div','kw-card kw-boarding');ticket.append(el('span','kw-stamp','KIN → '+d.code),el('h2',null,d.cityHe),el('p',null,d.cardHe),
          button('התחלת הטיסה',()=>start(d),'kw-button kw-primary'),button('חזרה ללוח',board,'kw-text'));space.replaceChildren(ticket);
      },'kw-button kw-ticket-btn');
      btn.disabled=!!needed||log[d.id]===day;btn.setAttribute('aria-label',d.cityHe+' · '+btn.textContent);row.append(code,info,btn);list.append(row);
    });space.replaceChildren(passport,note,list);
  }
  board();
}
export async function galleryMode({root,ctx,mem,signal}) {
  const photos=await json('gallery.json');if(signal.aborted)return;
  const h=header('TRENCH TOWN · CULTURE YARD','גלריית התרבות'),grid=el('div','kw-gallery'),panel=el('section','kw-card kw-photo-detail');panel.hidden=true;
  const context=el('p','kw-note','מהחצר בטרנץ׳ טאון ועד הבמות מחוץ לג׳מייקה. פתחו תצלום כדי לגלות את הסיפור שמאחוריו.');
  root.replaceChildren(h,context,panel,grid);
  function open(p,origin){
    const img=el('img');img.src=file('photographs/'+p.id+'.jpg');img.alt=p.title;
    const src=el('a',null,'מקור התצלום'),lic=el('a',null,p.license);
    src.href=p.sourceUrl;lic.href=p.licenseUrl;for(const a of [src,lic]){a.target='_blank';a.rel='noopener noreferrer';}
    const credit=el('small','kw-credit');credit.append(document.createTextNode('צילום: '+p.credit+' · '),lic,document.createTextNode(' · '),src,document.createTextNode(' · עותק מוקטן'));
    if(p.readingUrl){const reading=el('a',null,p.readingLabel);reading.href=p.readingUrl;reading.target='_blank';reading.rel='noopener noreferrer';credit.append(document.createTextNode(' · לקריאה: '),reading);}
    const back=button('חזרה לקיר',()=>{panel.hidden=true;grid.hidden=false;origin.focus({preventScroll:true});},'kw-text');
    panel.replaceChildren(back,img,el('span','kw-kicker',String(p.year)+' · '+p.place),el('h2',null,p.title),el('p',null,p.story),credit);
    panel.hidden=false;grid.hidden=true;back.focus({preventScroll:true});panel.scrollIntoView({block:'nearest',behavior:'instant'});
    mem.save(s=>{s.gallery={...s.gallery,[p.id]:true};});ctx.award('world.gallery.'+p.id,2,p.title);
  }
  for(const p of photos){
    const card=button('',()=>open(p,card),'kw-photo-card');const img=el('img');img.src=file('photographs/'+p.id+'.jpg');img.alt='';img.loading='lazy';img.decoding='async';
    card.append(img,el('small',null,String(p.year)),el('strong',null,p.title));grid.append(card);
  }
}
