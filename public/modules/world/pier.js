import {el,button,header,json,sprites,reducedMotion} from './shared.js';
const weights=[[70,25,5,0],[45,35,18,2],[25,35,32,8]];
const names=['מים רדודים','אמצע המפרץ','מים עמוקים'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function species(list,depth) {
  let pick=Math.random()*100,tier=0;while(tier<3&&pick>=weights[depth][tier]){pick-=weights[depth][tier];tier++;}
  const pool=list.filter(f=>f.tier===tier);return pool[Math.floor(Math.random()*pool.length)];
}
export async function fishingMode({root,ctx,mem,signal}) {
  const [world,draw]=await Promise.all([json('world.json'),sprites()]); if(signal.aborted)return;
  const headline=header('RAE TOWN · KINGSTON HARBOUR','דיג במזח ריי טאון');
  const stage=el('div','kw-pier'),canvas=el('canvas','kw-sea');canvas.width=384;canvas.height=212;canvas.setAttribute('aria-hidden','true');stage.append(canvas);
  const hud=el('div','kw-pier-hud');stage.append(hud);
  const panel=el('div','kw-card kw-fish-panel'),status=el('h2'),instruction=el('p'),live=el('div','kw-announce');
  live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');live.append(status,instruction);
  const meters=el('div','kw-meters'),action=button('',act,'kw-button kw-primary'),shelf=el('details','kw-directory');shelf.append(el('summary',null,'יומן דיג'));
  const inventory=el('div','kw-fish-log');shelf.append(inventory);panel.append(live,meters,action);
  root.replaceChildren(headline,stage,panel,shelf);
  let state='idle',casts=0,elapsed=0,wait=0,depth=0,power=0,progress=0,tension=.22,reel=false,fish=null,last=null,prev=0,raf=0,played=0,frame=0,roll=0;
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
  function journal(){
    const bag=mem.read().catches||{};inventory.replaceChildren();let got=0;
    for(const f of world.fish){const entry=bag[f.id];if(entry)got++;const row=el('div','kw-log-row');
      row.append(el('b',null,entry?f.nameHe:'דג שטרם התגלה'),el('span',null,entry?entry.count+' תפיסות · שיא '+entry.best+' ס״מ':'—'));inventory.append(row);}
    shelf.querySelector('summary').textContent='יומן דיג · '+got+' / '+world.fish.length;
  }
  function bar(label,value){const wrap=el('label','kw-meter'),name=el('span',null,label),meter=el('progress');meter.max=1;meter.value=value;meter.setAttribute('aria-label',label);wrap.append(name,meter);meters.append(wrap);return meter;}
  let powerBar,lineBar,catchBar;
  function show(next,title,body,buttonText){
    state=next;elapsed=0;status.textContent=title;instruction.textContent=body;action.textContent=buttonText||'';action.disabled=!buttonText;action.hidden=!buttonText;
    action.removeAttribute('aria-pressed');meters.replaceChildren();
    if(next==='charge')powerBar=bar('עוצמת ההטלה',0);
    if(next==='fight'){catchBar=bar('מרחק הדג אל המזח',progress);lineBar=bar('מתח החוט',tension);action.setAttribute('aria-pressed',String(reel));}
    hud.textContent=(10-casts)+' הטלות נותרו';
  }
  function ready(){last=null;if(casts>=10)show('end','היום במזח הסתיים','התפיסות שמורות ביומן.','יציאה נוספת לדיג');
    else show('idle','החכה מוכנה','לחיצה אחת מותחת את החכה. לחיצה שנייה מטילה את המצוף לפי מד העוצמה.','הכנת הטלה');}
  function failed(reason){reel=false;last=null;show('result','הדג חמק',reason,'חזרה למזח');}
  function land(){
    last=fish;const cm=fish.minCm+Math.round(Math.random()*(fish.maxCm-fish.minCm));const past=mem.read().catches?.[fish.id];
    const count=(past?.count||0)+1,points=(fish.tier+1)*5+(past?0:10);
    mem.save(s=>{s.catches={...s.catches,[fish.id]:{count,best:Math.max(cm,s.catches?.[fish.id]?.best||0)}};});
    ctx.award('world.catch.'+fish.id+'.'+count,points,fish.nameHe);
    show('result',fish.nameHe+' · '+cm+' ס״מ',fish.factHe,'הטלה נוספת');journal();
  }
  function act(){
    if(state==='end'){casts=0;ready();return;}
    if(state==='idle'){show('charge','כמה רחוק נטיל?','מד גבוה שולח את המצוף למים עמוקים יותר.','הטלת המצוף');return;}
    if(state==='charge'){depth=power<.34?0:power<.71?1:2;casts++;wait=2+Math.random()*2.7+depth*.4;fish=species(world.fish,depth);
      show('wait',names[depth],'ממתינים עד שהמצוף צולל.','');return;}
    if(state==='bite'){progress=.18;tension=.24;reel=true;show('fight','יש דג על החוט!','גלגול מושך את הדג ומעלה מתח. שחררו חוט לפני שהמד מתמלא, ואז גלגלו שוב.','שחרור החוט');return;}
    if(state==='fight'){reel=!reel;action.textContent=reel?'שחרור החוט':'גלגול החכה';action.setAttribute('aria-pressed',String(reel));return;}
    if(state==='result')ready();
  }
  function paint(dt){
    const bob=state==='bite'?7:2,x=218+depth*40,y=130+Math.sin(played*4)*bob;
    const sky=c.createLinearGradient(0,0,0,115);sky.addColorStop(0,'#507491');sky.addColorStop(.72,'#f4b077');sky.addColorStop(1,'#ffe2a0');c.fillStyle=sky;c.fillRect(0,0,384,113);
    c.fillStyle='#ffe097';c.fillRect(291,53,23,14);c.fillRect(295,49,15,22);
    c.fillStyle='#416b6b';c.beginPath();c.moveTo(0,104);for(let i=0;i<=400;i+=8)c.lineTo(i,87+Math.sin(i/48)*6+Math.sin(i/12)*3);c.lineTo(400,115);c.lineTo(0,115);c.fill();
    c.fillStyle='#285a61';c.fillRect(0,108,384,105);c.fillStyle='#38747a';c.fillRect(0,125,384,88);
    for(let k=0;k<50;k++){const wx=(k*67+Math.floor(played*(k%3+1)))%398-14,wy=111+(k*19)%99;c.fillStyle=k%2?'#83aaa0':'#a4c8b4';c.fillRect(wx,wy,6+k%12,1);}
    for(let i=0;i<6;i++)draw(c,'fish_pier_planks',i*24,147,25,16);
    for(let i=0;i<3;i++)draw(c,'fish_piling',8+i*52,159,14,50);
    draw(c,state==='fight'&&reel?'fisher_pull':'fisher_idle_'+(Math.floor(played*1.7)%2),54,75,52,78);
    if(['wait','bite','fight'].includes(state)){
      c.strokeStyle='#efe3ba';c.lineWidth=1;c.beginPath();c.moveTo(96,102);c.quadraticCurveTo((x+96)/2,86,x,y);c.stroke();draw(c,'fx_float_'+(Math.floor(played*3)%2),x-7,y-6,16);
      if(state==='bite')draw(c,'fx_splash_'+(Math.floor(played*5)%3),x-12,y-11,26);
      if(state==='fight')draw(c,'fish_'+fish.id+'_'+(Math.floor(played*4)%2),x-20-progress*68,y+14,43,21);
    }
    if(last)draw(c,'fish_'+last.id+'_'+(Math.floor(played*2)%2),150,79,83,40);
  }
  function loop(t){if(signal.aborted)return;const dt=prev?Math.min(.05,(t-prev)/1000):0;prev=t;if(!document.hidden){
    elapsed+=dt;played+=dt;roll+=dt;
    if(state==='charge'){power=(1-Math.cos(elapsed*3.25))/2;powerBar.value=power;}
    if(state==='wait'&&elapsed>=wait)show('bite','המצוף צלל!','משכו עכשיו כדי לנעוץ את הקרס.','משיכת החכה');
    if(state==='bite'&&elapsed>2.7-depth*.2)failed('בפעם הבאה לחצו על משיכת החכה ברגע שהמצוף צולל.');
    if(state==='fight'){
      const surge=Math.sin(elapsed*3.3)>.65;
      tension=clamp(tension+dt*(reel?(surge?.39:.24):-.45),.03,1);
      progress=clamp(progress+dt*(reel?.16:-.039),0,1);catchBar.value=progress;lineBar.value=tension;
      if(tension>=1||progress<=0)failed(tension>=1?'החוט נקרע מרוב מתח. נסו לשחרר מוקדם יותר.':'הדג התרחק. נסו לגלגל שוב מוקדם יותר.'); else if(progress>=1)land();
    }
    if(roll>(reducedMotion()?.18:.045)){roll=0;paint(dt);}
  }raf=requestAnimationFrame(loop);}
  journal();ready();paint(0);raf=requestAnimationFrame(loop);
  signal.addEventListener('abort',()=>cancelAnimationFrame(raf),{once:true});
}
