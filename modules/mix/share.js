import {mixURL} from './link.js';

export function presentShare(song,name,trigger){
  const url=mixURL(song,name,location.href);
  const dialog=document.createElement('dialog');
  dialog.className='share-dialog';
  dialog.setAttribute('aria-labelledby','share-title');
  dialog.innerHTML='<form method="dialog"><button class="share-close" aria-label="סגירה" value="close">×</button></form><h2 id="share-title">לשלוח את היצירה</h2><bdi data-name></bdi><p>מי שיקבל את הקישור יוכל לשמוע את העיבוד ולנגן גרסה משלו. הקישור כולל את שם היצירה ואת כלי הנגינה. הטייק הקולי נשאר אצלך.</p><div class="action-row"><button class="primary" data-send>שיתוף…</button><button class="button" data-copy>העתקת קישור</button></div><p role="status" data-status></p><label hidden data-manual>קישור להעתקה<input type="url" readonly dir="ltr"></label>';
  dialog.querySelector('[data-name]').textContent=name||'היצירה שלי';
  dialog.querySelector('input').value=url;
  dialog.querySelector('.share-close').addEventListener('click',e=>{e.preventDefault();dialog.close();});
  const send=dialog.querySelector('[data-send]'),message=dialog.querySelector('[data-status]');
  function selectLink(){const label=dialog.querySelector('[data-manual]');label.hidden=false;const input=label.querySelector('input');input.focus();input.select();}
  async function copy(){
    try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(url);message.textContent='הקישור הועתק.';}
    catch{selectLink();message.textContent='אפשר להעתיק את הקישור המסומן.';}
  }
  send.hidden=typeof navigator.share!=='function';
  if(send.hidden)dialog.querySelector('[data-copy]').className='primary';
  send.onclick=async()=>{try{await navigator.share({title:name||'Shanzia',url});}catch(err){if(err?.name!=='AbortError')selectLink();}};
  dialog.querySelector('[data-copy]').onclick=copy;
  document.body.append(dialog);
  const closed=()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});};
  dialog.addEventListener('close',closed,{once:true});dialog.showModal();
  return ()=>{if(dialog.open)dialog.close();dialog.remove();};
}
