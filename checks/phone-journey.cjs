// Cross-room browser check. Two independent contexts simulate sender and recipient.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');

async function run(){
 const url=process.argv[2]||'http://127.0.0.1:8000/';
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 const settings={locale:'he-IL',viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'};
 const issues=[];
 const track=page=>page.on('pageerror',e=>issues.push(e.message));
 const songTitle='ים של בס';
 try{
  const sender=await browser.newContext(settings), p=await sender.newPage();track(p);
  await p.goto(url);await p.locator('main video').waitFor();
  assert(await p.locator('main video').evaluate(v=>v.paused&&!v.getAttribute('src')));
  await p.getByRole('link',{name:/ליצור ביט ראשון/}).tap();
  await p.getByRole('button',{name:/Steppers/i}).tap();
  await p.waitForFunction(()=>document.querySelector('[data-action=play]')?.getAttribute('aria-pressed')==='true');
  const available=p.getByRole('button',{name:/^הוספת גיטרה$/});
  await available.tap();
  await p.getByRole('button',{name:'הסרת גיטרה',exact:true}).waitFor();
  await p.getByRole('button',{name:/ביטול שינוי/}).tap();await available.waitFor();
  await available.tap();await p.getByRole('button',{name:'הוספת חלק לשיר'}).tap();
  await p.getByRole('button',{name:'פזמון',exact:true}).tap();
  const save=p.getByRole('button',{name:'שמירה',exact:true});await save.tap();
  await p.getByLabel('שם היצירה').fill(songTitle);
  await p.getByRole('button',{name:'שמירה במכשיר'}).tap();
  await p.getByRole('button',{name:'שיתוף היצירה'}).tap();
  const share=p.locator('dialog.share-dialog');await share.waitFor();
  const shareURL=await share.locator('input').inputValue();
  assert(new URL(shareURL).hash.startsWith('#mix/'));
  await share.getByRole('button',{name:'סגירה'}).tap();
  await p.getByRole('button',{name:'למיקס באולפן'}).tap();
  await p.waitForURL(/#studio\/handoff$/);await p.getByText(songTitle,{exact:true}).first().waitFor();
  await p.getByRole('link',{name:'שלי',exact:true}).tap();
  await p.getByRole('link',{name:new RegExp('היצירות שלי.*'+songTitle)}).tap();
  await p.waitForURL(/#jukebox\/saved$/);
  await p.locator('[data-action="cut"][aria-pressed="true"]').filter({hasText:songTitle}).waitFor();
  await p.getByRole('link',{name:'גילוי',exact:true}).tap();
  const card=p.locator('.ds-card').first();
  await card.getByRole('button',{name:'שמירת הקטע'}).tap();
  await p.getByRole('link',{name:'שלי',exact:true}).tap();
  await p.getByRole('link',{name:/הגרובים ששמרתי/}).tap();
  await p.waitForURL(/#discover\/saved$/);
  await p.locator('.ds-card').first().waitFor();
  assert.equal(await p.locator('.ds-card').count(),1);
  await p.locator('.ds-card').first().getByRole('link',{name:/ליצור גרסה משלי/}).tap();
  await p.getByRole('button',{name:'חזרה לגילוי'}).tap();
  await p.waitForURL(/#discover\/saved$/);
  const listener=await browser.newContext({...settings,viewport:{width:320,height:693}}), q=await listener.newPage();track(q);
  await q.goto(shareURL);
  await q.getByRole('heading',{name:songTitle}).waitFor();
  assert(!await q.evaluate(()=>!!localStorage.getItem('shanzia.kingston.v1.player.guest.music.library')));
  await q.getByRole('button',{name:/להשמעת היצירה/}).tap();await q.getByRole('button',{name:/עצירת היצירה/}).waitFor();
  await q.getByRole('button',{name:'ליצור גרסה משלי'}).tap();
  await q.waitForURL(/#stage\/remix\//);
  await q.getByRole('button',{name:'שמירה',exact:true}).tap();await q.getByLabel('שם היצירה').fill('הגרסה שלי');
  await q.getByRole('button',{name:'שמירה במכשיר'}).tap();await q.getByRole('heading',{name:'היצירה נשמרה'}).waitFor();
  const library=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('shanzia.kingston.v1.player.guest.music.library')));
  const first=await library(p), second=await library(q);
  assert.equal(first.length,1);assert.equal(second.length,1);assert.equal(first[0].name,songTitle);
  assert.equal(second[0].name,'הגרסה שלי');assert.deepEqual(second[0].song,first[0].song);
  await q.goto(url+'#mix/incomplete');await q.getByRole('link',{name:'לגילוי מוזיקה'}).waitFor();
  assert.deepEqual(issues,[]);
  console.log('First visit → original groove → add/remove/undo → chorus → named save → studio → library → bookmarks. A separate browser played and remixed the complete shared arrangement. No JavaScript errors.');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
