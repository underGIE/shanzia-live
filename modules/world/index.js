import { el, button, file, memory } from './shared.js';
import { mapMode } from './map.js';
import { fishingMode } from './pier.js';
import { flightsMode, galleryMode } from './travel.js';

export function mountWorld(root,ctx,mode='map') {
  if (!document.getElementById('kingston-world-style')) {
    const css=document.createElement('link'); css.id='kingston-world-style'; css.rel='stylesheet'; css.href=file('world.css'); document.head.append(css);
  }
  const frame=el('section','kw'), abort=new AbortController(); frame.dir='rtl'; frame.lang='he';
  root.replaceChildren(frame);
  const mem=memory(ctx), active={ signal:abort.signal, mem, root:frame, ctx };
  const run=({map:mapMode,fishing:fishingMode,flights:flightsMode,legends:galleryMode}[mode] || mapMode);
  frame.append(el('p','kw-loading','טוען את קינגסטון…'));
  Promise.resolve(run(active)).catch(()=> {
    if(abort.signal.aborted)return;
    frame.replaceChildren(el('p',null,'המסך לא נטען. השמירה שלך נשמרה.'),button('ניסיון נוסף',()=>ctx.reload?ctx.reload():ctx.go(mode)));
  });
  return () => { abort.abort(); frame.remove(); };
}
