import {el,button,json,sprites,header,transitionPrompt,reducedMotion} from './shared.js';

const doors={
  record_shop:[['quiz','טריוויה']], studio_one:[['crossword','תשבץ קלאסי'],['arrow','תשחץ']],
  tubbys:[['studio','כניסה לאולפן']],randys:[['jukebox','נגנו תקליט'],['crate','ארגז התקליטים']],
  culture_yard:[['legends','גלריית התרבות'],['cinema','קולנוע']],airport:[['flights','לוח המראות']],
  skateland:[['crosstune','קרוסטיון']],national_stadium:[['stage','עלייה לבמה']],rae_town_pier:[['fishing','דיג במזח']]
};
const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const arrows={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
const tile=32, viewW=384, viewH=352, key=(x,y)=>x+','+y, dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const hash=(x,y)=>Math.abs(((x+9)*1103515245 ^ (y+13)*12345)>>>2);
export async function mapMode({root,ctx,signal,mem}) {
  const [data,draw]=await Promise.all([json('world.json'),sprites()]);
  if(signal.aborted)return;
  const w=data.grid.cols,h=data.grid.rows, stops=data.stops.map(s=>({...s,x:s.col,y:s.row})),
    npcs=data.npcs.map(s=>({...s,x:s.col,y:s.row})), terrain=Array.from({length:h},()=>Array(w).fill('grass'));
  for(const zone of data.terrain)for(let y=zone.row;y<zone.row+zone.rows;y++)for(let x=zone.col;x<zone.col+zone.cols;x++)terrain[y][x]=zone.kind;
  const buildings=new Set(stops.map(s=>key(s.x,s.y)));
  const walk=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&terrain[y][x]!=='sea'&&!buildings.has(key(x,y));
  const neighbors=(p)=>Object.values(dirs).map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(v=>walk(v.x,v.y));
  function path(start,isGoal) {
    const seen=new Map([[key(start.x,start.y),null]]),queue=[start];
    for(let i=0;i<queue.length;i++){const p=queue[i];if(isGoal(p)){
      const out=[];let c=p;while(seen.get(key(c.x,c.y))){out.push(c);c=seen.get(key(c.x,c.y));}return out.reverse();
    } for(const n of neighbors(p)){const id=key(n.x,n.y);if(!seen.has(id)){seen.set(id,p);queue.push(n);}}}
    return null;
  }
  const spawn={x:data.spawn.col,y:data.spawn.row}, roads=new Set([key(spawn.x,spawn.y)]);
  for(const s of [...stops].sort((a,b)=>dist(a,spawn)-dist(b,spawn))){
    const candidates=neighbors(s).map(p=>({p,route:path(p,n=>roads.has(key(n.x,n.y)))})).filter(v=>v.route).sort((a,b)=>a.route.length-b.route.length || b.p.y-a.p.y);
    if(candidates[0])for(const n of [candidates[0].p,...candidates[0].route])roads.add(key(n.x,n.y));
  }
  let pos=mem.read().position||spawn;if(!Number.isInteger(pos.x)||!Number.isInteger(pos.y)||!walk(pos.x,pos.y))pos=spawn;
  let facing='down', steps=[], move=null, held=null, selected=null, after=null, cam=0, raf=0, idleTimer=0, saved=0;
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)'), districtNames=Object.fromEntries(data.districts.map(d=>[d.id,d.nameHe]));
  let districtTile='',districtKey='';
  function wake(){
    clearTimeout(idleTimer);cancelAnimationFrame(raf);
    if(!signal.aborted&&!document.hidden)raf=requestAnimationFrame(paint);
  }
  function district(){
    const here=key(pos.x,pos.y);if(here===districtTile)return;districtTile=here;
    const span=s=>Math.max(Math.abs(pos.x-s.x),Math.abs(pos.y-s.y));
    const near=[...stops].sort((a,b)=>span(a)-span(b)||a.id.localeCompare(b.id))[0];
    const id=near.district, beach=['beach','pier'].includes(terrain[pos.y][pos.x]);
    const night=span(stops.find(s=>s.id==='skateland'))<=2;
    const theme=beach?'beach':night?'night':({downtown:'market',waterhouse:'studio',palisadoes:'beach'}[id]||'streets');
    const tag=id+'/'+theme;if(tag!==districtKey){districtKey=tag;ctx.onDistrict?.(id,theme);}
    const label=districtNames[id]||near.nameHe;if(place.textContent!==label)place.textContent=label;
  }
  const heading=header('KINGSTON · JAMAICA','מפת קינגסטון');
  const screen=el('div','kw-map-wrap'),canvas=el('canvas','kw-map');
  canvas.width=viewW;canvas.height=viewH;canvas.tabIndex=0;canvas.setAttribute('aria-label','מפת קינגסטון. תנועה בחצים או בנגיעה. אפשר לבחור כל תחנה ברשימה שמתחת למפה.');
  const place=el('div','kw-loc');screen.append(canvas,place); const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
  const pad=el('div','kw-controls'),cross=el('div','kw-dpad');cross.dir='ltr';
  for(const [d,label,name]of [['up','↑','צפון'],['left','←','מערב'],['right','→','מזרח'],['down','↓','דרום']]){
    const b=el('button','kw-dir d-'+d,label);b.type='button';b.setAttribute('aria-label','הליכה לכיוון '+name);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);manual(d);});
    const end=()=>{if(held===d)held=null;};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);
    b.addEventListener('click',e=>{if(e.detail===0){manual(d);held=null;}});cross.append(b);
  }
  const nearby=button('תחנות קרובות',()=>{const n=nearest(); if(n)focus(n); else directory.open=true;},'kw-button kw-primary kw-interact');
  const hints=el('div','kw-map-hint');hints.append(nearby,el('small',null,'נוגעים בשביל להליכה, או בבניין לכניסה.'));pad.append(cross,hints);
  const panel=el('div','kw-card kw-detail');panel.setAttribute('aria-live','polite');panel.hidden=true;
  const shortcuts=el('nav','kw-shortcuts');shortcuts.setAttribute('aria-label','מוזיקה בקינגסטון');
  for(const [id,route,label] of [['national_stadium','stage','כניסה לבמה'],['tubbys','studio','כניסה לאולפן']]){
    shortcuts.append(button(label,()=>{mem.save(s=>{s.visited={...s.visited,[id]:true};s.position=pos;});ctx.go(route);},'kw-button'));
  }
  const directory=el('details','kw-directory');directory.append(el('summary',null,'נסיעה מהירה ושיחות בעיר'));const list=el('div','kw-stops');
  for(const s of [...stops,...npcs])list.append(button(s.nameHe,()=>focus(s),'kw-stop'));directory.append(list);
  root.replaceChildren(heading,screen,pad,panel,shortcuts,directory);
  function nearest(){return [...npcs,...stops].filter(a=>dist(pos,a)<=1).sort((a,b)=>dist(a,pos)-dist(b,pos))[0];}
  function focus(who){
    held=null;steps=[];after=null;selected=who;panel.hidden=false;wake();
    if(doors[who.id]){
      transitionPrompt(panel,who.nameHe,who.historyCardHe);const actions=el('div','kw-actions');
      for(const [route,label]of doors[who.id])actions.append(button(label,()=>{
        mem.save(s=>{s.visited={...s.visited,[who.id]:true};s.position=pos;});ctx.go(route);
      },'kw-button kw-primary'));panel.append(actions);
    }else {
      const quests=data.quests.filter(q=>q.npc===who.id);const state=mem.read();
      const q=quests.find(v=>state.quests?.[v.id]!=='done');
      transitionPrompt(panel,who.nameHe,q? (state.quests?.[q.id]==='active'?q.activeHe:q.offerHe):who.greetingHe);
      if(q){
        if(state.quests?.[q.id]!=='active'){
          panel.append(button('קבלת המשימה',()=>{mem.save(s=>{s.quests={...s.quests,[q.id]:'active'};});focus(who);},'kw-button kw-primary'));
        }else{
          const done=()=>{mem.save(s=>{s.quests={...s.quests,[q.id]:'done'};});ctx.award('world.quest.'+q.id,35,who.nameHe);transitionPrompt(panel,who.nameHe,q.doneHe);panel.append(button('המשך',()=>focus(who)));};
          if(q.type==='trivia'){
            panel.querySelector('p').textContent=q.questionHe;
            q.choicesHe.forEach((ans,i)=>panel.append(button(ans,e=>{if(i===q.answer)done();else{e.currentTarget.disabled=true;e.currentTarget.textContent=ans+' · נסו שוב';}})));
          }else if((q.type==='visit'&&state.visited?.[q.target])||(q.type==='fetch'&&state.catches?.[q.target]))panel.append(button('מסירת המשימה',done,'kw-button kw-primary'));
        }
      }
    }
    panel.append(button('חזרה להליכה',()=>{selected=null;panel.hidden=true;wake();canvas.focus({preventScroll:true});},'kw-text'));
    if(directory.open || panel.getBoundingClientRect().top>innerHeight-80)panel.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function close(){if(selected){selected=null;panel.hidden=true;}}
  function advance(to,now){
    const dx=to.x-pos.x,dy=to.y-pos.y;facing=dx?(dx>0?'right':'left'):(dy>0?'down':'up');
    move={from:pos,to,t:now};
  }
  function manual(dir){close();steps=[];after=null;held=dir;wake();
    if(!move){const [dx,dy]=dirs[dir];facing=dir; if(walk(pos.x+dx,pos.y+dy))advance({x:pos.x+dx,y:pos.y+dy},performance.now());}
  }
  function travel(who,x,y){close();held=null;wake();const from=move?move.to:pos;
    const r=path(from,n=>who?dist(n,who)<=1:n.x===x&&n.y===y);if(!r)return;
    steps=r;after=who;if(!steps.length&&!move&&who)focus(who);
  }
  canvas.addEventListener('pointerup',e=>{
    const rect=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-rect.left)*viewW/rect.width/tile),
      mapY=((e.clientY-rect.top)*viewH/rect.height+cam)/tile,y=Math.floor(mapY);
    const who=npcs.find(n=>n.x===x&&n.y===y)||stops.find(s=>s.x===x&&(s.y===y||(s.y===y+1&&mapY-y>.28)));
    if(who||walk(x,y))travel(who,x,y);
  });
  const down=e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select'))return;
    if(arrows[e.key]){e.preventDefault();if(!e.repeat)manual(arrows[e.key]);}else if((e.key===' '||e.key==='Enter')&&e.target===canvas){e.preventDefault();const n=nearest();if(n)focus(n);}};
  const up=e=>{if(arrows[e.key]===held)held=null;};
  root.addEventListener('keydown',down,{signal});window.addEventListener('keyup',up,{signal});window.addEventListener('blur',()=>{held=null;},{signal});
  const plain=()=>reducedMotion()||document.hidden;
  function paint(now){
    raf=0;if(signal.aborted)return;const still=plain();const nap=still?0:Math.floor(now/450)%2;
    if(move&&(now-move.t)>=165){pos=move.to;move=null;if(!steps.length&&!held||now-saved>500){mem.save(s=>{s.position=pos;});saved=now;}}
    if(!move){
      if(steps.length)advance(steps.shift(),now);
      else if(after){const who=after;after=null;focus(who);}
      else if(held){const [dx,dy]=dirs[held];if(walk(pos.x+dx,pos.y+dy))advance({x:pos.x+dx,y:pos.y+dy},now);}
    }
    let px=pos.x,py=pos.y,frame=0;
    if(move){const t=Math.max(0,Math.min(1,(now-move.t)/165));px=pos.x+(move.to.x-pos.x)*t;py=pos.y+(move.to.y-pos.y)*t;frame=still?0:Math.floor(now/83)%4;}
    cam=Math.round(Math.max(0,Math.min(h*tile-viewH,(py+.6)*tile-viewH/2)));
    c.clearRect(0,0,viewW,viewH);c.save();c.translate(0,-cam);
    for(let y=Math.floor(cam/tile);y<Math.min(h,Math.ceil((cam+viewH)/tile)+1);y++) for(let x=0;x<w;x++) {
      const kind=terrain[y][x],n=hash(x,y),road=roads.has(key(x,y))&&['grass','hills'].includes(kind);
      const tex=road?'tile_path':kind==='pier'?'tile_pier':'tile_'+kind+'_'+(kind==='sea'?nap:n%(kind==='grass'?4:2));
      draw(c,tex,x*tile,y*tile,tile);
      if(kind==='sea'&&n%7===0){c.fillStyle='#b3e1d0';c.fillRect(x*tile+4+nap*3,y*tile+13,6,1);}
      if(!road&&!buildings.has(key(x,y))&&!npcs.some(n=>n.x===x&&n.y===y)&&['grass','hills'].includes(kind)&&n%4===0)
        draw(c,n%3===0?'deco_palm':'deco_bush',x*tile+1,y*tile-(n%3===0?12:0),n%3===0?20:16,n%3===0?36:16);
    }
    const items=[...stops.map(a=>({y:a.y+.8,s:a})),...npcs.map(a=>({y:a.y+.83,n:a})),{y:py+.86,hero:true}].sort((a,b)=>a.y-b.y);
    for(const obj of items){
      if(obj.s){const s=obj.s,x=s.x*tile,y=s.y*tile;draw(c,'building_'+s.id,x-4,y-19,40,52);draw(c,'building_fx_'+s.id+'_'+nap,x-4,y-19,40,52);}
      if(obj.n){const n=obj.n;draw(c,'npc_'+n.id+'_'+(selected===n?'talk':'idle'),n.x*tile,n.y*tile,31);
        if(data.quests.some(q=>q.npc===n.id&&questState[q.id]!=='done')){c.fillStyle='#231c10';c.fillRect(n.x*tile+18,n.y*tile-3,9,12);c.fillStyle='#ffd66d';c.font='bold 10px sans-serif';c.fillText('!',n.x*tile+21,n.y*tile+6);}}
      if(obj.hero){c.fillStyle='#ffe596';c.fillRect(px*tile+9,py*tile+28,15,2);draw(c,'hero_'+facing+'_'+frame,px*tile-1,py*tile-3,34);
        const hx=Math.round(px*tile+16),hy=Math.round(py*tile-4);
        c.fillStyle='#261d15';c.fillRect(hx-5,hy-4,11,4);c.fillRect(hx-3,hy,7,2);c.fillRect(hx-1,hy+2,3,2);
        c.fillStyle='#ffdf7a';c.fillRect(hx-4,hy-3,9,2);c.fillRect(hx-2,hy-1,5,2);c.fillRect(hx,hy+1,1,2);}
    }
    if(steps.length){const end=steps[steps.length-1];c.strokeStyle='#ffe493';c.lineWidth=2;c.strokeRect(end.x*tile+8,end.y*tile+10,16,14);}
    c.restore();const n=nearest(),label=n?'פתיחה · '+n.nameHe:'כל התחנות';
    if(nearby.textContent!==label)nearby.textContent=label;district();
    if(!raf){
      if(move||steps.length||after)raf=requestAnimationFrame(paint);
      else if(!still)idleTimer=setTimeout(wake,452-now%450);
    }
  }
  let questState=mem.read().quests||{};
  root.addEventListener('click',()=>{questState=mem.read().quests||{};},{signal});
  signal.addEventListener('abort',()=>{clearTimeout(idleTimer);cancelAnimationFrame(raf);mem.save(s=>{s.position=pos;});},{once:true});
  document.addEventListener('visibilitychange',wake,{signal});motionQuery.addEventListener('change',wake,{signal});
  wake();
}
