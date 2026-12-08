import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dailyRows, rankedRows, submissionUrl} from '../public/modules/social/daily.js';
import {addProfile, makeStore, award, score, switchTo} from '../public/player.js';

const bank = JSON.parse(await readFile(new URL('../public/data/quiz.json',import.meta.url)));
const date = '2026-12-08';

test('all players see the same daily questions and answer order',()=>{
  const a = dailyRows(bank,date);
  assert.deepEqual(a,dailyRows([...bank].reverse(),date));
  assert.equal(new Set(a.map(r=>r.id)).size,5);
  assert.notDeepEqual(a,dailyRows(bank,'2026-12-09'));
  for (const row of a) assert.deepEqual([...row.order].sort(),[0,1,2,3]);
});

test('leaderboard recomputes scores and keeps the first valid entry per account',()=>{
  const perfect = dailyRows(bank,date).map(r=>({...r,picked:bank.find(q=>q.id===r.id).answer}));
  const incorrect = perfect.map(r=>({...r,picked:(r.picked+1)%4}));
  const issue=(number,id,rows)=>{
    const link = new URL(submissionUrl(date,rows));
    assert.equal(link.origin,'https://github.com');
    return {number,user:{id,login:'selector-'+id,type:'User'},created_at:date+'T10:00:00Z',title:link.searchParams.get('title'),body:link.searchParams.get('body')};
  };
  const issues=[issue(6,1,perfect),issue(3,1,incorrect), issue(4,2,perfect), issue(5,3,perfect),
    {...issue(7,4,perfect),created_at:'2026-12-07T00:00:00Z'}, {...issue(2,2,perfect),body:'9999'},
    {...issue(8,5,perfect),pull_request:{}}, {...issue(9,6,perfect),user:{type:'Bot'}}];
  assert.deepEqual(rankedRows(issues,bank,date),[
    {name:'selector-2',score:5,number:4},{name:'selector-3',score:5,number:5},{name:'selector-1',score:0,number:3}
  ]);
});

test('guest progress follows the first nickname, profiles are isolated, rewards are idempotent',()=>{
  const memory=new Map();
  globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  const guest=makeStore();
  assert.equal(award(guest,'stage:one',25,'Show','stage').record,1);
  assert.equal(award(guest,'stage:one',25,'Show','stage'),null);
  const first=addProfile('First');
  assert.equal(score(makeStore()).respect,25);
  addProfile('Second');
  assert.equal(score(makeStore()).respect,0);
  award(makeStore(),'studio:one',12,'Dub','studio');
  switchTo(first.id);
  assert.equal(score(makeStore()).respect,25);
});
