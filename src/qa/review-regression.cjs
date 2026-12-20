// F01–F03. With an original 1.1 HTML path and --reproduce, assert the old defects.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const old=process.argv.includes('--reproduce'),channel=process.env.CHANNEL||'chrome';
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../../index.html'))).href;
const file=(name,buffer)=>({name,buffer,mimeType:name.endsWith('.pdf')?'application/pdf':'application/octet-stream'});
const fixture=(id,name)=>file(name,fs.readFileSync(path.join(__dirname,'../fixtures',id+'.pdf')));
const follow=fixture('E01','Follow-up to E02.pdf'),bill=fixture('E03','Unrelated bill.pdf');
const extra=file('Standalone record.pdf',fs.readFileSync(path.join(__dirname,'edges/acknowledgement.pdf')));
const sha=b=>createHash('sha256').update(b).digest();
function unpack(f){
 const n=f.buffer.readUInt32BE(0),header=f.buffer.subarray(4,n+4);
 assert(sha(header).equals(f.buffer.subarray(n+4,n+36)));
 return {meta:JSON.parse(header),bytes:f.buffer.subarray(n+36)};
}
function priorFile(f,legacy,partial=false){
 const {meta,bytes}=unpack(f);
 delete meta.demo;
 meta.format=legacy?'Folio 1':'Folio 1.1';
 if(partial){meta.items=meta.items.slice(0,1);meta.items[0].name='Different file.pdf';meta.items[0].title='Renamed item';meta.items[0].id='AZ3'}
 const hd=Buffer.from(JSON.stringify(meta)),len=Buffer.alloc(4);len.writeUInt32BE(hd.length);
 return file('previous.folio',Buffer.concat([len,hd,legacy?Buffer.alloc(0):sha(hd),partial?bytes.subarray(0,meta.items[0].length):bytes]));
}
(async()=>{
 const b=await chromium.launch({channel});
 const ctx=await b.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
 const errors=[];
 ctx.on('request',r=>{if(!/^(blob|file|data|edge|chrome):/.test(r.url()))errors.push(r.url())});
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));p.on('websocket',s=>errors.push(s.url()));
 p.setDefaultTimeout(12000);
 const l=s=>p.locator(s),click=(a,base='')=>l(base+' [data-do="'+a+'"]').first().click();
 const submit=()=>l('#modal [type=submit]').click();
 const ready=()=>l('#busy').waitFor({state:'hidden'});
 const ids=()=>l('.docRow.line b').allTextContents();
 const state=()=>l('#saveState').textContent();
 const guarded=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
 const demo=()=>l('#summary .demo').isVisible();
 const menu=async a=>{await click('bundles');await click(a,'#popover')};
 const newCase=async(name='Fictional regression')=>{
  await menu('new');
  if(await l('#modal [data-do=discard]').isVisible())await click('discard','#modal');
  await l('#modal input[name=name]').fill(name);await submit();
 };
 const add=async files=>{await l('#picker').setInputFiles(files);await ready()};
 const rename=async name=>{await click('rename');await l('#modal input[name=name]').fill(name);await submit()};
 const request=async()=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click('download-project','#modal')]);
  await ready();assert.equal(await d.failure(),null);
  return file('snapshot.folio',fs.readFileSync(await d.path()));
 };
 const verify=async f=>{await l('#verifyFile').setInputFiles(f);await ready()};
 const confirm=async f=>{await verify(f);await l('#modal').waitFor({state:'hidden'});assert.equal(await state(),'Copy verified');assert(!await guarded())};
 const save=async()=>{await click('save','header');const f=await request();await confirm(f);return f};
 const open=async(f,legacy=false)=>{
  const [pick]=await Promise.all([p.waitForEvent('filechooser'),menu('open')]);await pick.setFiles(f);await ready();
  if(legacy){assert.match(await l('#modal').innerText(),/1\.0/);await click('close','#modal')}
 };
 const prompt=async expected=>{
  await add([extra]);const shown=await l('[data-do=append-demo]').isVisible();
  assert.equal(shown,expected,'Separate fictional evidence prompt');
  if(shown)await click('close','#modal');
 };
 try{
  await p.goto(url);await l('#paper canvas').waitFor();
  const name=await l('h1').innerText();
  for(const [kind,files] of [['batch',[follow,bill]],['reverse',[bill,follow]],['separate',[follow,bill]],['self',[follow,fixture('E03','E02 - Bill.pdf')]]]){
   await newCase();
   if(kind==='separate'){
    await add([follow]);await add([bill]);
    if(!old){assert(await demo());await click('append-demo','#modal');await ready()}
   }else await add(files);
   const assigned=await ids(),missed=old&&kind!=='separate';
   assert.deepEqual(assigned,missed?['E01','E02']:['E01','E03']);
   await click('validation','#tabs');
   const list=await l('#list').innerText();
   assert.equal(/Unrecognised reference/.test(list),!missed);
   assert.equal(/Gap in evidence IDs/.test(list),!missed);
   if(!missed)assert.match(list,/E02/);
   console.log('F01',kind,assigned.join(','),missed?'missing reference hidden':'E02 flagged');
  }
  if(!old){
   await click('docs','#tabs');await l('.line .docTitle').last().click();await click('edit','#previewHead');
   await l('input[name=id]').fill('E02');await submit();
   assert.match(await l('#modal').innerText(),/Check citation changes/);await click('confirm-id','#modal');
   assert.deepEqual(await ids(),['E01','E02']);
   await click('validation','#tabs');assert.doesNotMatch(await l('#list').innerText(),/Gap in evidence IDs|Unrecognised reference/);
   await add([extra]);await click('append-demo','#modal');await ready();
   assert.deepEqual(await ids(),['E01','E02','E04']);
   console.log('PASS F01 reserved title IDs, manual override and retained prior IDs');
  }
  await menu('demo');await click('discard','#modal');await ready();assert(await demo());
  await prompt(true);const original=await save();await open(original);
  assert.equal((await ids()).length,8);assert.equal(await demo(),!old);
  await prompt(!old);
  console.log('F02 reopened demo',old?'lost badge and prompt':'badge and prompt retained');
  await menu('demo');if(await l('[data-do=discard]').isVisible())await click('discard','#modal');await ready();
  await rename('Custom name');const renamed=await save();
  await click('save','header');const second=await request();
  assert.equal(await state(),old?'Copy verified':'Copy unverified');
  assert(!await guarded());
  await verify(original);
  assert.match(await l('#formError').innerText(),/Copy not verified/i);
  assert.equal(await state(),old?'Copy verified':'Copy unverified');
  console.log('F03 wrong selection after second download, header',JSON.stringify(await state()));
  if(!old){
   assert(!await l('#saveState').evaluate(el=>el.classList.contains('verified')));
   assert(!await l('#toast').isVisible());assert(!await guarded());
   await click('close','#modal');await click('save','header');
   const retry=await request();assert(retry.buffer.equals(second.buffer));
   const [pick]=await Promise.all([p.waitForEvent('filechooser'),click('verify','#modal')]);
   await pick.setFiles([]);await ready();assert.equal(await state(),'Copy unverified');
   assert(!await guarded());await confirm(retry);
   await click('save','header');await verify(original);assert.notEqual(await state(),'Copy verified');
   await confirm(renamed);await rename('Edited since last download');
   assert.equal(await state(),'Unsaved changes');assert(await guarded());
   await click('save','header');await verify(renamed);assert(await guarded());
   const changed=await request();await confirm(changed);
   console.log('PASS F03 retry, empty file selection, close, verified unchanged snapshot, edits and re-verification');
   assert.equal(unpack(changed).meta.demo,true);
   await open(changed);assert(await demo());await prompt(true);
   await add([extra]);await click('append-demo','#modal');await ready();assert(await demo());await prompt(true);
   assert.equal((await ids()).length,9);const mixed=await save();await open(mixed);await prompt(true);
   for(const legacy of [true,false]){
    const restored=priorFile(renamed,legacy,true);await open(restored,legacy);assert(await demo());await prompt(true);
    await click('save','header');await confirm(restored);
    await l('.line [data-do=more]').first().click();await click('remove','#popover');await submit();
    assert(!await demo());await click('undo');assert(await demo());await save();
   }
   await newCase(name);await add([extra]);assert(!await demo());
   const regular=await save();assert.equal(unpack(regular).meta.demo,false);
   for(const f of [regular,priorFile(regular,false),priorFile(regular,true)]){
    await open(f,f.buffer.includes(Buffer.from('"format":"Folio 1"')));assert(!await demo());
    await click('save','header');await confirm(f);
   }
   await prompt(false);assert.equal((await ids()).length,2);
   console.log('PASS F02 renamed, mixed, partial and same-title cases, 1.0/1.1 snapshots, undo and exact verification');
  }
  assert.deepEqual(errors,[]);
  console.log(old?'REPRODUCED':'PASS','F01 to F03',channel,b.version(),'no external requests or page errors');
 }catch(e){console.error((await l('body').innerText()).slice(-850));throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
