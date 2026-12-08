const resources = new Map();
export const file = name => new URL(name, import.meta.url).href;
export function json(name) {
  if (!resources.has(name)) resources.set(name, fetch(file(name)).then(r => {
    if (!r.ok) throw new Error('טעינת המידע נכשלה');
    return r.json();
  }).catch(error => { resources.delete(name); throw error; }));
  return resources.get(name);
}
export async function sprites() {
  const [coords, image] = await Promise.all([json('atlas.json'), (async () => {
    const img = new Image(); img.src = file('kingston.png'); await img.decode(); return img;
  })()]);
  return (c, id, x, y, w, h = w) => {
    const region = coords[id]; if (region) c.drawImage(image, ...region, Math.round(x), Math.round(y), w, h);
  };
}
export function el(tag, className, text) {
  const node = document.createElement(tag); if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
export function button(text, fn, className = 'kw-button') {
  const node = el('button',className,text); node.type = 'button'; node.addEventListener('click',fn); return node;
}
export function shuffle(items) {
  const list = [...items];
  for (let i=list.length-1; i>0; i--) { const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]]; }
  return list;
}
export function memory(ctx) {
  const key='kingston.world.v1';
  function read() { try { return JSON.parse(ctx.store.getItem(key)||'{}') || {}; } catch { return {}; } }
  function save(change) { const data=read(); change(data); try {ctx.store.setItem(key,JSON.stringify(data));} catch {} return data; }
  return {read,save};
}
export function header(label,title) {
  const h = el('header','kw-heading'), cap=el('span','kw-kicker',label), t=el('h1',null,title);
  cap.lang='en'; cap.dir='ltr'; h.append(cap,t); return h;
}
export function transitionPrompt(panel,title,body) {
  panel.replaceChildren(el('h3',null,title),el('p',null,body)); return panel;
}
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
