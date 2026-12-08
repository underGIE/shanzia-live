export const base = new URL('./', import.meta.url);
export const asset = path => new URL(path, base).href;
export function escape(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function bidi(value) {
  const input=String(value);
  const latin=/[A-Za-z][A-Za-z0-9]*(?:(?:[ .,&’'\-]+)[A-Za-z0-9]+)*/g;
  let html='',last=0;
  for(const m of input.matchAll(latin)){
    html+=escape(input.slice(last,m.index))+'<bdi dir="ltr">'+escape(m[0])+'</bdi>';last=m.index+m[0].length;
  }
  return html+escape(input.slice(last));
}
const cache = new Map();
export function getData(file) {
  if (!cache.has(file)) cache.set(file, fetch(asset('data/'+file+'.json')).then(res=>{
    if (!res.ok) throw Error('טעינת התוכן נכשלה');
    return res.json();
  }).catch(error=>{cache.delete(file);throw error;}));
  return cache.get(file);
}
export const picture = (name,cls='',alt='') => '<img class="'+cls+'" src="'+asset('assets/ui/'+name+'.png')+'" alt="'+escape(alt)+'">';
export function heading(title,where='') {
  return '<div class="room-title"><div>'+(where?'<small class="venue-name" lang="en" dir="ltr">'+escape(where)+'</small>':'')+'<h1>'+escape(title)+'</h1></div><a class="back" href="#map">חזרה למפה</a></div>';
}
export const safeRead=(store,key,fallback)=>{try{const x=JSON.parse(store.getItem(key));return x===null?fallback:x;}catch{return fallback;}};
export function seededShuffle(items,seed) {
  const arr=items.slice();let x=seed>>>0;
  for(let i=arr.length-1;i>0;i--){x=(Math.imul(x,1664525)+1013904223)>>>0;const j=Math.floor(x/4294967296*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
  return arr;
}
