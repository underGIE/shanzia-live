import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSong,cuts,section,restoreSong} from '../public/modules/music/score.js';
import {mixURL,packMix,unpackMix} from '../public/modules/mix/link.js';
import {initialRoute,tabFor,personalLinks} from '../public/navigation.js';

test('shared music round trips every published house cut and all editable channels',()=>{
 for(const cut of cuts){
  const song=makeSong(cut,true);
  song.tracks.bass.steps=[1,0,null,1,null,0,0,1,null,null,1,0,1,null,0,1];
  song.tracks.guitar.gain=.467;song.tracks.horns.muted=true;
  song.bars[0].fills=[0,3];song.bars.push(section('outro',3));
  song.fx.master=0;song.fx.echo=.84;
  const code=packMix(song,'הדאב שלי 🎶');
  assert(code.length<1500);
  assert.deepEqual(unpackMix(code),{name:'הדאב שלי 🎶',song:restoreSong(song)});
 }
});
test('share links carry the explicit arrangement and title into a clean URL',()=>{
 const song=makeSong();
 song.profile={name:'private profile'};song.voice='private recording';
 const url=new URL(mixURL(song,'My dub','https://example.test/game/?player=private#intro'));
 assert.equal(url.search,'');assert.equal(url.pathname,'/game/');
 const decoded=unpackMix(url.hash.slice(5));assert.equal(decoded.name,'My dub');
 assert(!('voice' in decoded.song));assert(!('profile' in decoded.song));
});
test('unreadable or unsupported score links are handled gracefully',()=>{
 for(const value of ['','?', 'a'.repeat(3801),btoa('[]'),btoa('[4]')])assert.equal(unpackMix(value),null);
 const code=packMix(makeSong(),'Dub');
 const payload=JSON.parse(atob(code.replaceAll('-','+').replaceAll('_','/')));
 for(const damaged of [Object.assign([...payload],{2:0}),Object.assign([...payload],{7:[null]}),Object.assign([...payload],{8:[{}]})])
   assert.equal(unpackMix(btoa(JSON.stringify(damaged))),null);
});
test('first visit opens the film and returning local saves go directly to discovery',()=>{
 const store=keys=>({getItem:key=>keys.includes(key)?'1':null});
 assert.equal(initialRoute(store([])),'intro');
 for(const key of ['intro.seen','music.stage','music.draft.studio','kingston.world.v1','score'])assert.equal(initialRoute(store([key])),'discover');
 assert.equal(tabFor('studio'),'stage');assert.equal(tabFor('fishing'),'map');
});

test('a profile with unsaved edits leads back to the draft in the correct room',()=>{
 const store={getItem:key=>key==='music.draft.studio'?JSON.stringify({name:'My dub',song:makeSong()}):null};
 const html=personalLinks(store);
 assert(html.includes('href="#studio"'));assert(html.includes('להמשיך את הטיוטה באולפן'));assert(!html.includes('היצירה הראשונה שלי'));
});
