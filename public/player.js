const PREFIX='shanzia.kingston.v1.';
const memory=new Map();
let storageWorks=true;
function read(k){if(!storageWorks)return memory.get(k)??null;try{const value=localStorage.getItem(PREFIX+k);if(value!==null)memory.set(k,value);return value;}catch{storageWorks=false;return memory.get(k)??null;}}
function write(k,v){v=String(v);memory.set(k,v);if(storageWorks)try{localStorage.setItem(PREFIX+k,v);}catch{storageWorks=false;}}
function remove(k){memory.delete(k);if(storageWorks)try{localStorage.removeItem(PREFIX+k);}catch{storageWorks=false;}}
function parsed(k,f){try{return JSON.parse(read(k))??f;}catch{return f;}}
export function profiles(){const rows=parsed('profiles',[]);return Array.isArray(rows)?rows.filter(p=>p&&typeof p.name==='string'&&/^[a-z\d-]{1,45}$/.test(p.id)).slice(0,12):[];}
export function active(){const id=read('active');return profiles().find(p=>p.id===id)??{id:'guest',name:'אורח'};}
export function switchTo(id){if(id==='guest'||profiles().some(p=>p.id===id))write('active',id);}
export function addProfile(rawName){
  const name=String(rawName).normalize('NFC').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,28);
  if(!name)throw Error('יש להזין כינוי.');
  const all=profiles();const existing=all.find(p=>p.name===name);
  if(existing){switchTo(existing.id);return existing;}
  if(all.length>=12)throw Error('במכשיר כבר יש 12 שחקנים.');
  // The first named player adopts the guest save in place, including all module keys.
  const id=all.length===0?'guest':crypto.randomUUID();
  const player={id,name};all.push(player);write('profiles',JSON.stringify(all));write('active',id);
  return player;
}
export function makeStore(){
  const id=active().id;
  return {getItem:key=>read('player.'+id+'.'+key),setItem:(key,v)=>write('player.'+id+'.'+key,v),removeItem:key=>remove('player.'+id+'.'+key)};
}
export function score(store){
  let object;try{object=JSON.parse(store.getItem('score'));}catch{}
  const events=Array.isArray(object?.events)?object.events.filter(e=>e&&typeof e.key==='string'&&Number.isInteger(e.points)&&e.points>=0):[];
  const respect=events.reduce((n,e)=>n+e.points,0);
  return {events,respect,owned:Math.min(20,events.filter(e=>e.points>0).length)};
}
export function award(store,key,points,label,route){
  const initial=score(store);
  if(typeof key!=='string'||!key.length||key.length>180||!Number.isInteger(points)||points<=0||points>10000||initial.events.some(e=>e.key===key))return null;
  const event={key,points,label:String(label||'ריספקט').slice(0,100),route,at:Date.now()};
  store.setItem('score',JSON.stringify({events:initial.events.concat(event)}));
  return {...event,record:initial.owned<20?initial.owned+1:0};
}
export const roomGroups=[['במה והפקה',['stage','studio']],['מסע בקינגסטון',['fishing','flights','map','legends']],['חידות מוזיקליות',['crossword','arrow','crosstune']],['ידע ותרבות',['quiz','daily','cinema']]];
export function achievements(s){return roomGroups.map(([title,routes])=>({title,done:s.events.some(e=>routes.includes(e.route))}));}
export const persistent=()=>storageWorks;
