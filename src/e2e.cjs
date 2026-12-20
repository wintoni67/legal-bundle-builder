const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const channel=process.env.CHANNEL||'chrome';
process.chdir(__dirname);
const url=pathToFileURL(path.resolve(process.argv[2]||'../index.html')).href;
const files=folder=>fs.readdirSync(folder).sort().map(n=>path.join(folder,n));
const network=[],errors=[];
(async()=>{
 const b=await chromium.launch({channel});
 const ctx=await b.newContext({acceptDownloads:true,offline:true,viewport:{width:1440,height:900}});
 // Edge opens its own edge://downloads-hub UI after saving a file.
 ctx.on('request',r=>{if(!/^(file:|blob:|data:|edge:|chrome:)/.test(r.url()))network.push(r.url())});
 ctx.on('page',page=>page.on('websocket',ws=>network.push(ws.url())));
 const p=await ctx.newPage();
 p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200))});
 p.on('pageerror',e=>{console.error('PAGE ERROR',e);errors.push(e.message)});
 p.setDefaultTimeout(7500);
 const L=s=>p.locator(s),act=a=>'[data-do="'+a+'"]',click=(a,base='')=>L(base+' '+act(a)).first().click();
 const row=n=>L('.line').nth(n-1),entry=(n,a)=>row(n).locator(act(a)).first().click();
 const ids=()=>L('#list .line b').allTextContents();
 const wait=async()=>{await L('#busy').waitFor({state:'hidden',timeout:90000})};
 const val=async()=>{await click('validation','#tabs');return L('#list').innerText()};
 const ready=async()=>{await wait();await L('#paper canvas').waitFor()};
 const submit=async()=>{await L('#modal [type=submit]').click()};
 const dl=async(a,file,base='')=>{
  if(a==='save'){
   await click('save',base);assert.match(await L('#modal').innerText(),/unencrypted/i);
   await dl('download-project',file,'#modal');
   await L('#verifyFile').setInputFiles(file);
   await wait();await L('#modal').waitFor({state:'hidden'});
   assert.equal(await L('#saveState').textContent(),'Copy verified');return;
  }
  const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),click(a,base)]);
  await d.saveAs(file);assert.equal(await d.failure(),null);await wait();
 };
 async function exports(stem){
  await click('export');await dl('csv',stem+'.csv','#modal');
  await dl('pdf',stem+'.pdf','#modal');
 }
 const options=async(a)=>{await click('bundles');await click(a,'#popover')};
 const open=async(file)=>{await L('#opener').setInputFiles(file);await wait()};
 const add=async(arr)=>{await L('#picker').setInputFiles(arr);await wait()};
 try{
  console.log('Browser',channel,b.version(),'offline');
  await p.goto(url);await ready();
  assert.equal((await ids()).length,8);
  let text=await val();
  for(const t of ['Identical file','E09','17 Mar','18 Mar'])assert(text.includes(t),t);
  assert.equal(await L('.finding').count(),4);
  await exports('qa/demo');
  console.log('PASS 8 demo entries, 4 expected findings (including an image requiring visual review), PDF and CSV downloads');
  await click('remove','.finding.verified');await submit();
  assert.equal(await L('.finding').count(),3);
  await click('undo');assert.equal(await L('.finding').count(),4);
  await click('remove','.finding.verified');await submit();
  await click('index');await entry(7,'edit');await L('input[name=date]').fill('2025-03-18');await submit();
  await entry(6,'edit');await L('textarea').fill('Complaint about the £7 overcharge. The cited E09 is not in the supplied evidence.');await submit();
  assert.equal((await val()).includes('Date mismatch'),false);assert.equal(await L('.finding').count(),2);
  await click('index');await ready();await p.screenshot({path:'qa/index.png'});
  await exports('qa/sample');
  console.log('PASS review, remove, undo, correct index and export 7 remaining documents');
  await click('docs');await entry(2,'select');await ready();await click('next');await ready();
  assert.equal(await L('.pageOf b').innerText(),'2');
  await click('plus');assert.equal(await L('.zoom').innerText(),'125%');
  await click('expand');await p.keyboard.press('Escape');assert.equal(await L('.expanded').count(),0);
  await click('sort');await click('newest');assert.deepEqual(await ids(),['E07','E06','E05','E04','E03','E02','E01']);
  await click('sort');await click('old');assert.deepEqual(await ids(),['E01','E02','E03','E04','E05','E06','E07']);
  await row(1).locator('.grip').dragTo(row(3));assert.deepEqual(await ids(),['E02','E03','E01','E04','E05','E06','E07']);
  await entry(3,'more');await click('up','#popover');assert.equal((await ids())[1],'E01');
  await L('#search').fill('Broadband');assert.deepEqual(await ids(),['E01']);await click('reset');
  await click('filter');await click('filter-flag');assert.deepEqual(await ids(),['E05','E06']);await click('reset');
  await entry(2,'more');await click('edit','#popover');await L('input[name=id]').fill('E07');await submit();
  assert.match(await L('#formError').innerText(),/already/);await L('input[name=id]').fill('');await submit();
  assert.match(await L('#modal').innerText(),/E06/);await click('confirm-id','#modal');
  assert.match(await val(),/Missing evidence ID/);await click('export');
  assert(await L('#modal [data-do=pdf]').isDisabled());await click('close','#modal');
  await click('edit','.finding.error');await L('input[name=id]').fill('ab-42');await L('input[name=title]').fill('=1+2');
  await L('textarea').fill('A "note", line one\nThen <img src=x> [AB-42]');await submit();
  await click('index');await click('csv','#list');assert.match(await L('#modal').innerText(),/omit review notes and warnings/);
  await dl('csv','qa/edit.csv','#modal');
  assert(fs.readFileSync('qa/edit.csv','utf8').includes('"\u0027=1+2"'));assert.equal(await L('#list img').count(),0);
  assert.equal((await ids())[1],'AB-42');
  console.log('PASS manual and chronological order, stable IDs, preview, zoom, filtering, missing and duplicate IDs, CSV formula guard, HTML escaping');
  await dl('save','qa/test.folio','header');
  await options('new');await L('input[name=name]').fill('Synthetic multi-file test');await submit();
  assert.equal((await ids()).length,0);
  await dl('save','qa/empty.folio','header');
  await open('qa/test.folio');await ready();assert.equal((await ids())[1],'AB-42');
  await entry(2,'more');await dl('original','qa/original.pdf','#popover');
  assert(fs.readFileSync('qa/original.pdf').equals(fs.readFileSync('fixtures/E01.pdf')));
  const broken=fs.readFileSync('qa/test.folio');broken[broken.length-1]^=1;
  fs.writeFileSync('qa/fault.folio',broken);await open('qa/fault.folio');
  await L('#modal').waitFor();assert.equal((await ids())[1],'AB-42');await click('close','#modal');
  console.log('PASS project save, restore, corrupted project rejected atomically, original byte equality');
  await options('new');await L('input[name=name]').fill('Synthetic multi-file test');await submit();
  const start=Date.now();await add(files('qa/batch'));await ready();
  assert.equal((await ids()).length,37);
  assert.match(await L('.stats').innerText(),/180 pages/);await exports('qa/assembled');
  console.log('PASS batch, 37 documents / 180 assembled pages, import plus exports',Date.now()-start,'ms');
  await dl('save','qa/batch.folio','header');
  await options('new');await L('input[name=name]').fill('Mixed validity');await submit();
  fs.writeFileSync('qa/synthetic.docx','Test unsupported extension');
  await add([...files('qa/edges'),'qa/synthetic.docx',files('qa/batch')[0]]);
  text=await L('#modal').innerText();
  assert.match(text,/4 added · 5 skipped/);assert.match(text,/encrypted/);assert.match(text,/Word/);
  await click('close','#modal');text=await val();assert.match(text,/Identical file/);assert.match(text,/Check rendered pages/);
  await exports('qa/edges-out');
  console.log('PASS rejected malformed, empty, encrypted, damaged PNG and DOCX. Valid files, annotations and link-only PDF retained. Renamed duplicate detected.');
  await dl('save','qa/mixed.folio','header');
  await options('demo');await ready();assert.equal((await ids()).length,8);
  await add(['fixtures/E05.png']);await L('#modal input[name=name]').fill('Separate private case');await submit();await ready();
  assert.deepEqual(await ids(),['E01']);assert.equal(await L('h1').innerText(),'Separate private case');
  await click('edit','#previewHead');await L('textarea').fill('See E02');await submit();
  // The earlier, reimported PNG is an exact fictional fixture. Confirm the intended mix.
  await add(['fixtures/E01.pdf']);assert.match(await L('#modal').innerText(),/fictional/);
  await click('append-demo','#modal');await ready();assert.deepEqual(await ids(),['E01','E03']);
  assert.match(await val(),/Gap in evidence IDs/);assert.match(await val(),/Unrecognised reference/);
  console.log('PASS separate private import and reserved reference gap');
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS no external requests, no page errors');
 }catch(e){
  console.log('Failed screen',(await L('body').innerText()).slice(-1900));await p.screenshot({path:'qa/failure.png'});throw e;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});


