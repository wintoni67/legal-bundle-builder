// Offline browser checks for the supplied 1.1.2 review cases. Use --reproduce
// with the released 1.1.1 HTML to assert the old observations separately.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const args=process.argv.slice(2),old=args.includes('--reproduce');
const channel=process.env.CHANNEL||'chrome';
const html=path.resolve(args.find((x,i)=>!x.startsWith('--')&&args[i-1]!=='--only')||path.join(__dirname,'../../index.html'));
const hash=bytes=>createHash('sha256').update(bytes).digest();
if(old)assert.equal(hash(fs.readFileSync(html)).toString('hex'),'1ea84ea06c03a6023fffce82f57adb9bc403edc76cf67ee6b36b41e863fd76ef');
const out=path.join(__dirname,'patch-'+channel+(old?'-baseline':'')+'-results');
fs.mkdirSync(out,{recursive:true});
const file=(name,buffer)=>({name,buffer,mimeType:/\.pdf$/i.test(name)?'application/pdf':'application/octet-stream'});
const supplied=rel=>file(path.basename(rel),fs.readFileSync(path.join(__dirname,'cases',rel)));
const group=dir=>fs.readdirSync(path.join(__dirname,'cases',dir)).sort().map(n=>supplied(dir+'/'+n));
const ordinary=supplied('controls/Ordinary letter.pdf');
const source=(rel,name=path.basename(rel))=>file(name,fs.readFileSync(path.resolve(__dirname,rel)));
const demoFile=source('../fixtures/E01.pdf','Renamed example.pdf');
async function synthetic(name,lines){
 const doc=await PDFDocument.create();
 doc.addPage().drawText(lines.join('\n'),{x:45,y:740,size:12,lineHeight:18});
 return file(name,Buffer.from(await doc.save()));
}
function unpack(f){
 const len=f.buffer.readUInt32BE(0),hdr=f.buffer.subarray(4,len+4);
 assert(hash(hdr).equals(f.buffer.subarray(len+4,len+36)));
 const meta=JSON.parse(hdr),data=f.buffer.subarray(len+36);
 let at=0;
 for(const item of meta.items){
  assert.equal(hash(data.subarray(at,at+item.length)).toString('hex'),item.sha);
  at+=item.length;
 }
 assert.equal(at,data.length);
 return {meta,data};
}
function reframe(f,patch){
 const {meta,data}=unpack(f);meta.format='Folio 1.1';patch(meta);
 const hdr=Buffer.from(JSON.stringify(meta)),len=Buffer.alloc(4);len.writeUInt32BE(hdr.length);
 return file('earlier.folio',Buffer.concat([len,hdr,hash(hdr),data]));
}
const expectedIDs=(...ids)=>ids.map(n=>'E'+String(n).padStart(2,'0'));
async function run(){
 const b=await chromium.launch({channel});
 const ctx=await b.newContext({acceptDownloads:true,offline:true,viewport:{width:1440,height:900}});
 const errors=[];
 ctx.on('request',r=>{if(!/^(file|data|blob|edge|chrome):/.test(r.url()))errors.push(r.url())});
 const p=await ctx.newPage();
 p.on('websocket',s=>errors.push(s.url()));p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(20000);
 const l=s=>p.locator(s);
 const click=(a,parent='')=>l(parent+' [data-do="'+a+'"]').first().click();
 const ready=()=>l('#busy').waitFor({state:'hidden',timeout:90000});
 const modal=()=>l('#modal').innerText();
 const ids=()=>l('.docRow.line b').allTextContents();
 const submit=()=>l('#modal [type=submit]').click();
 const menu=async a=>{await click('bundles');await click(a,'#popover');if(await l('#modal [data-do=discard]').isVisible())await click('discard','#modal')};
 const tab=a=>click(a,'#tabs');
 const add=async files=>{await l('#picker').setInputFiles(files);await ready()};
 const fresh=async(name='Synthetic review')=>{
  await menu('new');await l('input[name=name]').fill(name);await submit();
  assert.equal(await l('.line').count(),0);
 };
 const state=()=>l('#saveState').textContent();
 const guarded=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
 const findings=async()=>{
  await tab('validation');
  const list=await l('.finding').evaluateAll(rows=>rows.map(r=>[r.querySelector('strong').innerText,r.querySelector('p').innerText]));
  await tab('docs');return list;
 };
 const edit=async(index,changes)=>{
  await l('.docRow.line .docTitle').nth(index).click();await click('edit','#previewHead');
  for(const [name,val] of Object.entries(changes))await l('#modal [name="'+name+'"]').fill(val);
  await submit();
  if(changes.id&&['E02','E3','E03'].includes(changes.id)){
   assert.match(await modal(),/Check citation changes/);await click('confirm-id','#modal');
  }
  await l('#modal').waitFor({state:'hidden'});
 };
 const badge=()=>l('#summary .demo').isVisible();
 const download=async(a,name)=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(a,'#modal')]);
  await ready();assert.equal(await d.failure(),null);
  const target=path.join(out,name);await d.saveAs(target);
  return file(name,fs.readFileSync(target));
 };
 const verify=async f=>{
  await l('#verifyFile').setInputFiles(f);await ready();
  assert.equal(await state(),'Copy verified',await l('#modal').isVisible()?await modal():'Mismatch');
  assert(!await guarded());assert(!await l('#modal').isVisible());
 };
 const save=async tag=>{
  await click('save','header');const f=await download('download-project',tag+'.folio');unpack(f);
  await verify(f);return f;
 };
 const open=async f=>{
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),menu('open')]);
  await picker.setFiles(f);await ready();
 };
 const roundtrip=async tag=>{
  const f=await save(tag);await open(f);
  assert(!await l('#modal').isVisible(),'Saved snapshot failed to open');
  return f;
 };
 const exports=async tag=>{
  await click('export');const text=await modal();
  if(tag==='both')await p.screenshot({path:path.join(out,'conversion.png')});
  await download('csv',tag+'.csv');await download('pdf',tag+'.pdf');
  return text;
 };
 const refRows=rows=>rows.filter(([t])=>t==='Unrecognised reference').map(([,s])=>s.split(/ (?:does|do) not match/)[0]);
 const sort=async a=>{await click('sort');await click(a,'#popover')};
 const index=async()=>{
  await tab('index');
  const rows=await l('.indexRow.line').evaluateAll(nodes=>nodes.map(x=>[x.querySelector('b').textContent,x.children[3].textContent]));
  await tab('docs');return Object.fromEntries(rows);
 };
 async function references(){
  const post=group('postcode'),normal=expectedIDs(...Array.from({length:16},(_,i)=>i+1));
  const skipped=normal.filter(id=>id!=='E14').concat('E17');
  for(const explicit of [false,true]){
   await fresh();const files=post.slice();
   if(explicit)files[0]=supplied('controls/01 Explicit reference.pdf');
   await add(files);
   for(let pass=0;pass<2;pass++){
    const expected=old||explicit;
    assert.deepEqual(await ids(),expected?skipped:normal);
    const rows=await findings();
    assert.deepEqual(refRows(rows),expected?['E14']:[]);
    assert.equal(rows.filter(([t])=>t==='Gap in evidence IDs').length,expected?1:0);
    if(!expected)assert.deepEqual(rows,[]);
    if(!pass)await roundtrip(explicit?'explicit':'postcode');
   }
   console.log('1 postcode',explicit?'plus real E14':'only','last ID',(await ids()).at(-1),'before and after reopen');
  }
  await fresh();await add([supplied('citations/Case extracts.pdf')]);
  const actual=refRows(await findings());
  assert.deepEqual(actual,old?['2019, 1993, 2020, E1, E09, EV-12, AB-23']:['E09, EV-12, AB-23']);
  console.log('1 citation candidates',actual.join('; '));
  const [follow,bill]=group('name');
  assert.equal(follow.name.slice(0,-4).length,114);
  for(const mode of ['batch','reverse','separate']){
   await fresh();
   if(mode==='separate'){await add([follow]);await add([bill])}else await add(mode==='reverse'?[bill,follow]:[follow,bill]);
   for(let pass=0;pass<2;pass++){
    assert.deepEqual(await ids(),old?['E01','E02']:['E01','E03']);
    assert.deepEqual(refRows(await findings()),old?[]:['E02']);
    const followRow=mode==='reverse'?1:0;
    const title=await l('.docTitle > span').nth(followRow).evaluate(e=>e.firstChild.textContent);
    assert(title.length<=110&&!title.includes('E02'));
    if(!pass)await roundtrip('long-'+mode);
   }
   console.log('1 long filename',mode,(await ids()).join(','),'reopened');
   if(!old){
    if(mode==='batch'){
     await edit(0,{title:'Corrected record'});assert.deepEqual(refRows(await findings()),[]);
     await roundtrip('corrected');assert.deepEqual(refRows(await findings()),[]);
    }else{
     await edit(mode==='reverse'?0:1,{id:'E02'});assert.deepEqual(refRows(await findings()),[]);
    }
   }
  }
  await fresh();await add([supplied('controls/See [AB_23].pdf')]);
  assert.deepEqual(refRows(await findings()),old?[]:['AB_23']);
  if(!old){
   await edit(0,{description:'See [AB_23].'});assert.deepEqual(refRows(await findings()),['AB_23']);
   await roundtrip('brackets');assert.deepEqual(refRows(await findings()),['AB_23']);
   await edit(0,{title:'Corrected',description:'See [AB-99].'});assert.deepEqual(refRows(await findings()),['AB-99']);
   await fresh();await add([await synthetic('London address.pdf',['Date: 1 May 2025','london e14 5ab','London E1 6AN','Another line'])]);
   assert.deepEqual(refRows(await findings()),[]);
   await edit(0,{title:'London e14 5ab',description:'London E14 5AB\nSee E3 and E03.'});
   assert.deepEqual(refRows(await findings()),['E3, E03']);
   await edit(0,{id:'E3'});assert.deepEqual(refRows(await findings()),['E03']);
   await edit(0,{id:'E03'});assert.deepEqual(refRows(await findings()),['E3']);
   await click('help');const help=await modal();for(const s of ['E03','EV-12','EX','AB_23','Exhibit 3'])assert(help.includes(s),s);
   await click('close','#modal');
  }
  console.log('1 underscore candidate',old?'lost':'preserved with no duplicates, edits respected, E3 distinct from E03');
 }
 async function raster(){
  const comment=supplied('comment/Annotated letter.pdf'),layers=supplied('layers/Layered letter.pdf');
  for(const [tag,files,n,total] of [['comment',[comment],1,2],['layers',[layers],2,2],['both',[comment,layers],3,4],['plain',[ordinary],0,1]]){
   await fresh();await add(files);
   const checks=await findings();
   const warnings=checks.filter(([t])=>t==='Check rendered pages');
   assert.equal(warnings.length,n?files.length:0);
   const prompt=await exports(tag);
   const consequence=/searchable/i.test(prompt)&&/selectable/i.test(prompt)&&/copyable/i.test(prompt);
   assert.equal(consequence,!!n&&!old);
   if(!old){
    if(n)assert(prompt.includes(n+' of '+total+' source pages'),prompt);
    else assert.doesNotMatch(prompt,/converted to images|exported as (?:an image|images)/i);
    assert.match(prompt,/names, titles, notes and (?:the )?exported files/i);
    for(const [,text] of warnings)assert.match(text,/searchable.*selectable.*copyable/i);
   }
   console.log('2',tag,'affected',n,'of',total,'pre-download text warning',consequence);
  }
 }
 async function order(){
  await menu('demo');await ready();
  const manual=await ids(),original=await index();
  assert.deepEqual(manual,expectedIDs(1,2,3,4,5,6,7,8));assert.equal(original.E08,'12');assert.equal(original.E04,'6–7');
  assert(!await guarded());
  await sort('old');assert.equal((await index()).E08,'6');assert(await guarded());
  await sort('manual');const after=await index();
  assert.equal(after.E08,old?'6':'12');assert.equal(after.E04,old?'7–8':'6–7');
  assert.equal(await guarded(),old);await exports('restored');
  console.log('3 manual restoration E08 12 -> 6 ->',after.E08,'E04',after.E04,'dirty',await guarded());
  if(old)return;
  assert.deepEqual(await ids(),manual);assert.equal(await state(),'');
  await sort('newest');await sort('old');await sort('manual');assert.deepEqual(await ids(),manual);
  const baseline=await save('demo-manual');
  await sort('old');await sort('manual');assert.equal(await state(),'Copy verified');
  await sort('old');const sorted=await save('demo-sorted');await exports('sorted');
  assert.equal(await state(),'Copy verified');await sort('manual');
  assert(await guarded());assert.deepEqual(await ids(),manual);
  await sort('old');assert.equal(await state(),'Copy verified');
  await open(sorted);const loaded=await ids();await sort('manual');assert.deepEqual(await ids(),loaded);
  await open(baseline);assert.deepEqual(await ids(),manual);
  await fresh();const files=group('postcode').slice(0,3);await add([...files,group('name')[1]]);
  // The supplied records are dated 1, 2 and 3 May. Give three rows the
  // same index date deliberately so the stable tie order is observable.
  await edit(1,{date:'2025-05-01'});await edit(2,{date:'2025-05-01'});
  const move=async(i,dir)=>{await l('.docRow.line [data-do=more]').nth(i).click();await click(dir,'#popover')};
  const remove=async i=>{await move(i,'remove');await submit()};
  await move(3,'up');await move(2,'up');await move(1,'up');await move(2,'up');
  const custom=expectedIDs(4,2,1,3);assert.deepEqual(await ids(),custom);
  await save('custom');await sort('old');assert.deepEqual(await ids(),expectedIDs(2,1,3,4));
  await sort('newest');assert.deepEqual(await ids(),custom);
  await sort('old');await sort('manual');assert.deepEqual(await ids(),custom);
  await sort('old');await edit(0,{date:'2024-06-02',title:'Edited while sorted',id:'ZZ2'});
  await add([ordinary]);await sort('manual');assert.deepEqual(await ids(),['E04','ZZ2','E01','E03','E05']);
  assert.match(await l('.docTitle').nth(1).innerText(),/Edited while sorted/);assert(await guarded());
  await exports('custom-edited');assert(await guarded());
  await sort('newest');await remove(1);await click('undo');await sort('manual');
  assert.deepEqual(await ids(),['E04','ZZ2','E01','E03','E05']);
  await sort('old');const removed=(await ids())[1];await remove(1);await sort('manual');
  assert.deepEqual(await ids(),['E04','ZZ2','E01','E03','E05'].filter(id=>id!==removed));
  await sort('old');await move(0,'down');const moved=await ids();await sort('newest');await sort('manual');
  assert.deepEqual(await ids(),moved);await sort('old');await open(baseline);
  await sort('manual');assert.deepEqual(await ids(),manual);
  console.log('PASS 3 stable ties, multiple sorts, edits, additions, removals, undo, manual moves, clean/verified/dirty snapshots and project isolation');
 }
 async function names(){
  const awkward=file('Record.doc'+String.fromCharCode(160),ordinary.buffer);
  await fresh();await add([awkward]);
  if(old){
   assert.equal((await ids()).length,1);
   const saved=await save('nbspace');
   assert.equal(unpack(saved).meta.items[0].name,'Record.doc');assert(unpack(saved).data.equals(ordinary.buffer));
   await open(saved);assert.match(await modal(),/Word or LibreOffice/);await click('close','#modal');
   console.log('4 Record.doc with NBSP accepted and verified, then rejected on reopen');
  }else{
   assert.match(await modal(),/filename and content do not match/i);assert.match(await modal(),/PDF/);
   assert.doesNotMatch(await modal(),/Word or LibreOffice/);await click('close','#modal');assert.deepEqual(await ids(),[]);
   const files=[ordinary,source('batch/36 Service receipt.jpg'),source('batch/37 Meter reading.png')];
   await add(files);const valid=await roundtrip('valid');assert.deepEqual(await ids(),expectedIDs(1,2,3));
   assert(unpack(valid).data.equals(Buffer.concat(files.map(x=>x.buffer))));
   await click('save','header');await verify(valid);
   const invalid=[awkward,file('Bad.docx\t',ordinary.buffer),file(' '.repeat(8),ordinary.buffer),file('x'.repeat(1025)+'.pdf',ordinary.buffer)];
   if(process.env.FOLIO_WORD_CONTROLS){
    for(const ext of ['doc','docx']){
     const src=fs.readFileSync(path.join(process.env.FOLIO_WORD_CONTROLS,'Unsupported.'+ext));
     assert.equal(src.subarray(0,4).toString('hex'),ext==='doc'?'d0cf11e0':'504b0304');
     invalid.push(file('Word.'+ext,src));
    }
   }
   await add(invalid);assert.match(await modal(),new RegExp('0 added · '+invalid.length+' skipped'));
   if(process.env.FOLIO_WORD_CONTROLS)assert.equal((await modal()).match(/Word or LibreOffice/g)?.length,2);
   await click('close','#modal');
   assert.deepEqual(await ids(),expectedIDs(1,2,3));assert.equal(await state(),'Copy verified');
   assert((await save('unchanged')).buffer.equals(valid.buffer));
   console.log('PASS 4 inconsistent, empty and overlong names rejected without changing verified PDF, JPEG or PNG originals');
   console.log(process.env.FOLIO_WORD_CONTROLS?'PASS actual binary DOC and OOXML DOCX rejected':'Optional genuine Word controls skipped. Set FOLIO_WORD_CONTROLS.');
   const previous=reframe(valid,m=>{m.items[0].name='Record.doc';m.items[0].title='Record'});
   await open(previous);assert.deepEqual(await ids(),expectedIDs(1,2,3));
   assert.match((await findings()).map(x=>x.join(' ')).join('\n'),/filename.*Word/i);
   await click('save','header');await verify(previous);
   const wrong=Buffer.from(previous.buffer);wrong[wrong.length-12]^=1;
   await open(file('damaged.folio',wrong));assert.match(await modal(),/integrity check/);await click('close','#modal');
   assert.equal(await state(),'Copy verified');
   // Use the preserved synthetic snapshots from 1.1.1 on every clean run.
   const previousFolder=path.join(__dirname,'patch-'+channel+'-baseline-results');
   {
    for(const name of ['nbspace.folio','reimport.folio']){
     const pathOld=path.join(previousFolder,name);
     const fixed=path.join(__dirname,'compat',name.replace('.folio','-1.1.1.folio'));
     const earlier=file(name,fs.readFileSync(fs.existsSync(pathOld)?pathOld:fixed));
     await open(earlier);assert.equal((await ids()).length,1);assert.equal(await badge(),name==='reimport.folio');
     await click('save','header');await verify(earlier);
     if(name==='nbspace.folio')assert.match((await findings()).map(x=>x.join(' ')).join(' '),/filename.*Word/i);
    }
    console.log('PASS files saved by 1.1.1 with the Word suffix and negative demo flag both opened and verified');
   }
   console.log('PASS 4 checked earlier PDF snapshot with Word suffix recovered, corrupt payload rejected');
  }
 }
 async function fictional(){
  await fresh();await add([demoFile]);const saved=await roundtrip('reimport');
  assert.equal(await badge(),!old);await add([ordinary]);assert.equal(await l('[data-do=append-demo]').isVisible(),!old);
  console.log('5 exact renamed fixture badge and separation prompt',!old);
  if(old)return;
  await click('close','#modal');
  const earlier=reframe(saved,m=>{m.demo=false});
  await open(earlier);assert(await badge());await click('save','header');await verify(earlier);
  await add([ordinary]);await click('append-demo','#modal');await ready();
  assert(await badge());assert.deepEqual(await ids(),['E01','E02']);
  const mixed=await roundtrip('mixed');assert.equal(unpack(mixed).meta.demo,true);
  await add([ordinary]);assert.match(await modal(),/private/i);await l('#modal input[name=name]').fill('Separate matter');
  await submit();await ready();assert(!await badge());assert.deepEqual(await ids(),['E01']);
  await fresh('Ellis v Northline Fibre');await add([file('Broadband promotion.pdf',ordinary.buffer)]);
  await roundtrip('title-only');assert(!await badge());
  console.log('PASS 5 old negative demo flag, mixed warning, separate matter and matching title without matching bytes');
 }
 try{
  await p.goto(pathToFileURL(html).href);await ready();await l('#paper canvas').waitFor();
  assert((await p.title()).includes(old?'Folio 1.1.1':'Folio 1.2'));
  console.log(old?'1.1.1 reproduction':'1.1.2 regressions',channel,b.version());
  for(const [name,fn] of Object.entries({references,raster,order,names,fictional})){
   if(args.includes('--only')&&args[args.indexOf('--only')+1]!==name)continue;
   await fn();
  }
  assert.deepEqual(errors,[]);
  console.log(old?'BASELINE observations reproduced':'PASS combined browser checks','No observed external requests or page errors');
 }catch(e){console.error((await l('body').innerText()).slice(-750));throw e}
 finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

