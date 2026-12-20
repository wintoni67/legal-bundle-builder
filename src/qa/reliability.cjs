// Real browser actions in a fresh offline profile. The blocked click and OS
// write exception are simulated, the downloaded projects are real files.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..'),url=pathToFileURL(path.join(root,'index.html')).href;
const out=path.join(__dirname,'audit-results'),inputs=path.join(__dirname,'audit-data');
fs.mkdirSync(out,{recursive:true});
const input=name=>path.join(inputs,name);
const channel=process.env.CHANNEL||'chrome';
(async()=>{
 const b=await chromium.launch({channel});
 const ctx=await b.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
 const p=await ctx.newPage(),errors=[],attempts=[];
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 ctx.on('request',r=>{if(!/^(blob|file|data|edge|chrome):/.test(r.url()))attempts.push(r.url())});
 p.on('websocket',w=>attempts.push(w.url()));
 await p.addInitScript(()=>{
  window.violations=[];
  window.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));
 });
 const l=s=>p.locator(s),click=(a,parent='')=>l(parent+' [data-do="'+a+'"]').first().click();
 const doc=i=>l('.line .docTitle').nth(i-1).click();
 const tab=a=>click(a,'#tabs');
 const submit=()=>l('#modal [type=submit]').click();
 const ready=()=>l('#busy').waitFor({state:'hidden',timeout:90000});
 const rendered=()=>l('#paper canvas').waitFor();
 const protectedNow=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
 const shot=name=>p.screenshot({path:path.join(out,name+'.png'),fullPage:true});
 const text=()=>l('#modal').innerText();
 const openMenu=async a=>{await click('bundles');await click(a,'#popover')};
 async function verify(file){await l('#verifyFile').setInputFiles(file);await ready()}
 async function save(name){
  const [d]=await Promise.all([p.waitForEvent('download'),click('download-project')]);
  assert.equal(await d.failure(),null);const file=path.join(out,name+'.folio');
  await d.saveAs(file);await ready();return file;
 }
 async function open(file){
  const [choice]=await Promise.all([p.waitForEvent('filechooser'),openMenu('open')]);
  await choice.setFiles(file);await ready();
 }
 try{
  console.log('Reliability',channel,b.version());
  await p.goto(url);await ready();await rendered();await shot('overview');
  await doc(5);await rendered();assert.match(await l('#reviewNotice').innerText(),/manual review/i);
  await click('review','#workspace .preview');assert.match(await l('#list').innerText(),/image requires manual review/i);
  await tab('docs');await l('#search').fill('Order confirmation.pdf');await rendered();
  assert.match(await l('#paper canvas').getAttribute('aria-label'),/^Order confirmation,/);
  await l('#search').fill('Absolutely nonexistent row');assert.equal(await l('#paper canvas').count(),0);
  assert.equal(await l('#previewHead [data-do=edit]').count(),0);await click('reset');
  await doc(2);await rendered();await click('expand');assert(await l('header').evaluate(x=>x.inert));
  assert(await l('.listing').evaluate(x=>x.inert));await p.keyboard.press('Escape');
  assert.equal(await l('header').evaluate(x=>x.inert),false);assert(await l('[data-do=expand]').evaluate(x=>x===document.activeElement));
  await p.setViewportSize({width:390,height:844});await tab('index');
  assert(await l('#list .mobileMeta').first().isVisible());assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await shot('phone-index');await tab('docs');assert(await l('.docTitle .mobileMeta').first().isVisible());
  await p.setViewportSize({width:1440,height:900});
  console.log('PASS review status, filtered preview, full-screen focus and phone index');
  await click('edit','#previewHead');await l('input[name=title]').fill('Temporary draft');
  assert(await protectedNow());await p.keyboard.press('Escape');await l('#modal [data-do=resume]').waitFor();
  await click('resume');assert.equal(await l('input[name=title]').inputValue(),'Temporary draft');
  await click('close','#modal');await click('drop-draft');assert.equal(await protectedNow(),false);
  await click('rename');await l('input[name=name]').fill('QA working case');await submit();assert(await protectedNow());
  await click('save','header');assert.match(await text(),/Unencrypted file/);await shot('save');
  await p.evaluate(()=>{const old=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){HTMLAnchorElement.prototype.click=old;throw Error('synthetic blockage')}});
  await click('download-project');await ready();assert.match(await text(),/request failed/i);assert(await protectedNow());
  await p.evaluate(()=>{const old=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){HTMLAnchorElement.prototype.click=old}});
  await click('download-project');await ready();assert.match(await text(),/completion is unverified/i);assert(await protectedNow());
  await click('close','#modal');await openMenu('demo');assert.match(await text(),/no verified project/i);
  await click('keep');await l('#verifyFile').waitFor({state:'attached'});
  const copy=await save('working');assert.equal(await l('#saveState').innerText(),'Copy unverified');
  // A real browser navigation must trigger its own unsaved-changes dialogue.
  const exit=new Promise(resolve=>p.once('dialog',async d=>{const type=d.type();await d.dismiss();resolve(type)}));
  await p.reload({timeout:4000}).catch(()=>{});assert.equal(await Promise.race([exit,new Promise(r=>setTimeout(()=>r('missing'),2000))]),'beforeunload');
  assert.equal(await l('h1').innerText(),'QA working case');
  await verify(input('legacy.folio'));assert.match(await text(),/Copy not verified/i);assert(await protectedNow());
  const raw=fs.readFileSync(copy),altered=Buffer.from(raw),at=altered.indexOf('QA working case');
  assert(at>4);altered.write('XA',at);
  const changed=path.join(out,'changed.folio');fs.writeFileSync(changed,altered);
  await verify(changed);assert.match(await text(),/integrity check/);assert(await protectedNow());
  await verify(copy);assert.equal(await protectedNow(),false);
  assert.equal(await l('#saveState').innerText(),'Copy verified');
  console.log('PASS blocked download simulations, real download, wrong copy, rejected edit, actual reload warning, verification and draft protection');
  const payload=Buffer.from(raw);payload[payload.length-11]^=1;
  const hugeHead=Buffer.from(raw);hugeHead.writeUInt32BE(4294967295,0);
  for(const [what,bytes] of Object.entries({changed:altered,byte:payload,extra:Buffer.concat([raw,Buffer.from('x')]),cut:raw.subarray(0,-1),header:hugeHead,zero:Buffer.alloc(0)})){
   const file=path.join(out,what+'.folio');fs.writeFileSync(file,bytes);await open(file);
   assert.match(await text(),/unchanged/i);await click('close','#modal');
   assert.equal(await l('h1').innerText(),'QA working case');assert.equal(await l('.line').count(),8);
  }
  await open(input('legacy.folio'));assert.match(await text(),/Folio 1.0/);await click('close','#modal');
  await click('save','header');const migrated=await save('migrated');await verify(migrated);
  await open(migrated);assert.equal(await l('h1').innerText(),'Legacy synthetic project');
  await open(copy);assert.equal(await l('h1').innerText(),'QA working case');
  assert.equal(JSON.parse(raw.subarray(4,4+raw.readUInt32BE(0)).toString('utf8')).format,'Folio 1.2');
  console.log('PASS atomic rejection of six damaged files, 1.0 migration and 1.2 re-opening');
  await openMenu('new');await l('input[name=name]').fill('Boundary tests');await submit();
  const huge=path.join(out,'sparse-over-limit.pdf');
  const fd=fs.openSync(huge,'w');fs.ftruncateSync(fd,250*1024*1024+1);fs.closeSync(fd);
  await p.evaluate(()=>{
   window.oversizeRead=0;window.oversizeDecode=0;
   const buffer=File.prototype.arrayBuffer,decode=window.createImageBitmap;
   File.prototype.arrayBuffer=function(){if(this.size>250*1024*1024)oversizeRead++;return buffer.call(this)};
   window.createImageBitmap=function(blob,...rest){if(blob.size===window.largePNG)oversizeDecode++;return decode(blob,...rest)};
  });
  await p.evaluate(len=>window.largePNG=len,fs.statSync(input('oversize.png')).size);
  try{
   await l('#picker').setInputFiles([huge]);await ready();assert.match(await text(),/250 MiB/);
   assert.equal(await p.evaluate(()=>oversizeRead),0);await click('close','#modal');
  }finally{fs.truncateSync(huge,0)}
  await l('#picker').setInputFiles(['scan 2025-06-02.pdf','mixed 2025-06-02.pdf','sparse 2025-06-02.pdf','2025-06-02.jpg','truncated.jpg','truncated.pdf','truncated.png','oversize.png','over-pages.pdf'].map(input));
  await ready();assert.match(await text(),/4 added · 5 skipped/);
  assert.match(await text(),/40 megapixels/);assert.match(await text(),/2,000/);assert.match(await text(),/trailer/);
  assert.equal(await p.evaluate(()=>oversizeDecode),0);await click('close','#modal');
  assert.equal(await l('.line .status.review').count(),4);
  await doc(2);await rendered();await click('next');await rendered();assert.match(await l('canvas').getAttribute('aria-label'),/page 2/);
  await tab('validation');const validation=await l('#list').innerText();
  assert.match(validation,/no extractable text on page 2/i);assert.match(validation,/very little text on page 2/i);
  await shot('scans');
  await click('export');for(const ext of ['csv','pdf']){
   const [d]=await Promise.all([p.waitForEvent('download'),click(ext,'#modal')]);assert.equal(await d.failure(),null);
   await d.saveAs(path.join(out,'scans.'+ext));
  }
  await ready();assert(await protectedNow());
  await click('save','header');const scannedCopy=await save('scans');await verify(scannedCopy);await open(scannedCopy);
  assert.equal(await l('.docTitle').count(),4);await tab('validation');assert.equal(await l('#list').innerText(),validation);
  console.log('PASS 250 MiB + 1 file rejected before read, 40,005,000 pixel image rejected before decode, 2,001 pages, truncated JPEG/PNG/PDF, mixed/sparse scans, export and reopen');
  await click('help');await click('licences');assert.match(await text(),/Gailly and Mark Adler/);
  await click('close','#modal');
  assert.deepEqual(await p.evaluate(async()=>[localStorage.length,sessionStorage.length,(await indexedDB.databases()).length,document.cookie.length,violations]),[0,0,0,0,[]]);
  assert.deepEqual(errors,[]);assert.deepEqual(attempts,[]);
  console.log('PASS notices, no observed external requests, CSP violations, page errors or persistent web storage');
 }catch(e){console.error((await l('body').innerText()).slice(-1200));await shot('failure');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
