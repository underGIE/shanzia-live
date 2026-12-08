// A public score contains only the date and five answer positions. Score values
// and display names are obtained independently from the answers and GitHub.
import {seededShuffle} from '../../shared.js';
export const project='underGIE/shanzia-live';
export const today=()=>new Date().toISOString().slice(0,10);
export const dateLabel=d=>d.split('-').reverse().join('.');
export function dailyRows(bank,date){
  const seed=Number(date.replaceAll('-',''));
  const source=bank.slice().sort((a,b)=>a.id-b.id);
  return seededShuffle(source,seed).slice(0,5).map((q,i)=>({id:q.id,order:seededShuffle([0,1,2,3],seed+97*(i+1)),picked:null}));
}
export function makeEntry(date,rows){return 'SHANZIA-D1 '+date+' '+rows.map(r=>r.order.indexOf(r.picked)).join('');}
export function submissionUrl(date,rows){
  const u=new URL('https://github.com/'+project+'/issues/new');u.searchParams.set('title','Shanzia daily '+date);u.searchParams.set('body',makeEntry(date,rows));return u.href;
}
export function rankedRows(issues,bank,date){
  const rows=dailyRows(bank,date),answers=new Map(bank.map(q=>[q.id,q.answer])), byUser=new Map();
  for(const item of issues.slice().sort((a,b)=>a.number-b.number)){
    if(item.pull_request||item.created_at?.slice(0,10)!==date||item.title!=='Shanzia daily '+date||item.user?.type!=='User'||!Number.isSafeInteger(item.user.id)||!/^[A-Za-z0-9-]{1,39}$/.test(item.user.login)||byUser.has(item.user.id))continue;
    const match=/^SHANZIA-D1 (\d{4}-\d{2}-\d{2}) ([0-3]{5})$/.exec(String(item.body||'').trim());
    if(!match||match[1]!==date)continue;
    const score=rows.reduce((n,r,i)=>n+Number(r.order[Number(match[2][i])]===answers.get(r.id)),0);
    byUser.set(item.user.id,{name:item.user.login,score,number:item.number});
  }
  return [...byUser.values()].sort((a,b)=>b.score-a.score||a.number-b.number);
}
let saved;
export async function loadBoard(bank,date,signal,refresh=false){
  if(!refresh&&saved&&saved.date===date&&Date.now()-saved.at<60000)return saved.value;
  const issues=[];
  for(let page=1;page<=10;page++){
    const url=new URL('https://api.github.com/repos/'+project+'/issues');
    for(const [key,value] of Object.entries({state:'all',per_page:'100',sort:'created',direction:'desc',since:date+'T00:00:00Z',page:String(page)}))url.searchParams.set(key,value);
    const res=await fetch(url,{signal,credentials:'omit',headers:{Accept:'application/vnd.github+json'}});
    if(!res.ok)throw Error(res.status===403||res.status===429?'הקריאה לטבלה הגיעה למגבלת GitHub. אפשר לנסות מאוחר יותר.':'לא הצלחנו לטעון את הטבלה.');
    const batch=await res.json();if(!Array.isArray(batch))throw Error('תשובה לא תקינה מהטבלה.');
    issues.push(...batch);
    if(batch.length<100||batch.at(-1)?.created_at?.slice(0,10)<date)break;
    if(page===10)throw Error('יש היום יותר תוצאות מכפי שאפשר לדרג בבקשה אחת.');
  }
  const value=rankedRows(issues,bank,date);
  saved={date,at:Date.now(),value};return value;
}
