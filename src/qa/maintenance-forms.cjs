// Real form submissions and saved bytes. --prior12 requires the exact 1.2 HTML.
'use strict';
const {session,prior12,assert,hash,file}=require('./release-session.cjs');
session(async({fs,path,p,l,click,tab,submit,modal,state,ids,row,finding,rendered,menu,edit,save,verify,open,download,select,demo})=>{
 const close=()=>click('close','#modal');
 const guard=()=>p.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true})));
 const sortLabel=()=>l('#toolbar [data-do=sort]').innerText();
 const undo=()=>l('#toast [data-do=undo]').isVisible();
 async function form(kind,mode='unchanged'){
  const document=kind==='details';
  if(document)await click('edit','#previewHead');else await click('rename','#summary');
  const fields=document?['title','date','id','description']:['name'];
  for(const k of fields){
   const input=l('#modal [name='+k+']'),value=await input.inputValue();
   if(mode==='reverted'){
    await input.fill(k==='id'?'X17':k==='date'?'2024-02-29':'Provisional value');
    await input.fill(value);
   }
   if(mode==='normalised'&&k!=='date'){
    await input.fill(' '+(k==='id'?value.toLowerCase():value)+'\u00a0');
   }
  }
  await submit();
  assert(!await l('#modal').isVisible(),kind+' '+mode);
 }
 const initial=await save('unchanged-start');
 for(const kind of ['details','rename']){
  for(const mode of ['unchanged','reverted','normalised']){
   assert.equal(await state(),'Copy verified');assert(!await guard());
   await form(kind,mode);
   const observed=await state();
   assert.equal(observed,prior12?'Unsaved changes':'Copy verified');
   assert.equal(await guard(),prior12);
   await click('save','header');await verify(initial);
   const after=await save('after-'+kind+'-'+mode);
   assert(after.buffer.equals(initial.buffer));
   console.log(kind,mode,'verified →',observed,'· identical serialisation and original still verifies',hash(after.buffer).slice(0,12));
  }
 }
 // Exercise a valid, independently framed 1.2 project with legacy spacing.
 const size=initial.buffer.readUInt32BE(0);
 const data=JSON.parse(initial.buffer.subarray(4,4+size));
 data.items[0].description='  Line 1\r\nLine 2  ';
 data.items[1].description='\nSynthetic \0 <example> & text';
 const header=Buffer.from(JSON.stringify(data)),len=Buffer.alloc(4);len.writeUInt32BE(header.length);
 const padded=file('Padded.folio',Buffer.concat([len,header,Buffer.from(hash(header),'hex'),initial.buffer.subarray(36+size)]));
 await open(padded);await click('save','header');await verify(padded);
 await form('details');
 assert.equal(await state(),prior12?'Unsaved changes':'Copy verified');
 await select('E02');await click('edit','#previewHead');
 const displayed=await l('#modal [name=description]').inputValue();
 assert.equal(displayed,prior12?'Synthetic \uFFFD <example> & text':data.items[1].description);
 await submit();
 const again=await save('padded-after');
 assert.equal(again.buffer.equals(padded.buffer),!prior12);
 await tab('validation');
 for(const id of ['E05','E06']){
  await finding(id).locator('[data-do=record]').click();
  await l('#modal textarea').fill(' \n  \t');await submit();
  assert.equal(await state(),prior12?'Unsaved changes':'Copy verified');
  const blank=await save('whitespace-'+id);assert(blank.buffer.equals(again.buffer));
 }
 console.log(prior12?'REPRODUCED changes to CRLF, spacing, initial newline and NUL in a saved description. Empty notes marked unchanged bytes dirty.':'PASS CRLF, spacing, initial newline and NUL preserved. Empty unchecked notes keep verification and identical bytes.');
 if(prior12){
  await demo();await form('details');assert.equal(await state(),'Unsaved changes');
  await demo();await form('rename');assert.equal(await state(),'Unsaved changes');
  console.log('REPRODUCED both untouched forms also mark a clean demo dirty.');
  return;
 }
 await tab('index');await l('.indexRow.line').first().locator('.plain').click();await submit();
 assert.equal(await state(),'Copy verified');assert(!await guard());
 await click('save','header');await verify(padded);
 await demo();
 for(const kind of ['details','rename'])for(const mode of ['unchanged','reverted','normalised']){
  await form(kind,mode);assert.equal(await state(),'');assert(!await guard());
 }
 await click('save','header');const pending=await download('download-project','unverified.folio');await close();
 for(const kind of ['details','rename'])for(const mode of ['unchanged','reverted','normalised']){
  await form(kind,mode);assert.equal(await state(),'Copy unverified');assert(!await guard());
 }
 await click('save','header');await verify(pending);
 await click('rename','#summary');await l('[name=name]').fill('Fictional appeal');await submit();
 assert.equal(await state(),'Unsaved changes');assert(await guard());
 for(const kind of ['details','rename'])for(const mode of ['unchanged','reverted','normalised']){
  await form(kind,mode);assert.equal(await state(),'Unsaved changes');assert(await guard());
 }
 await click('save','header');await verify(pending,false);await close();
 await click('save','header');await download('download-project','pending-dirty.folio');await close();
 for(const kind of ['details','rename']){
  await form(kind);assert.equal(await state(),'Copy unverified');assert(await guard());
 }
 console.log('PASS clean, verified, unverified, unverified with pending changes and dirty states. Real rename invalidates verification.');
 await open(initial);
 await edit('E07',{date:'2025-03-18'});
 assert.equal(await state(),'Unsaved changes');assert(await guard());
 await row('E08').locator('[data-do=more]').click();await click('remove','#popover');await submit();
 assert(await undo());const reduced=await ids();
 await form('details','reverted');assert(await undo());await form('rename','normalised');assert(await undo());
 assert.deepEqual(await ids(),reduced);await click('undo','#toast');
 assert.equal((await ids()).length,8);
 // Record a visual decision only on a separate synthetic copy. These are
 // the same screenshot and bill compared in the release acceptance case.
 await tab('validation');await finding('E05').locator('[data-do=record]').click();
 await l('[name=checked]').check();await l('#modal textarea').fill('Compared with the fictional bill');await submit();
 await finding('E06').locator('[data-do=record]').click();await l('#modal textarea').fill('Locate sales email');await submit();
 await tab('docs');await edit('E07',{id:'E09'});await click('confirm-id','#modal');
 await click('sort','#toolbar');await click('newest','#popover');
 await select('E05');const sorted=await ids(),verified=await save('sorted-with-check');
 for(const kind of ['details','rename'])for(const mode of ['unchanged','reverted','normalised']){
  await form(kind,mode);assert.equal(await state(),'Copy verified');assert(!await guard());
  assert.match(await sortLabel(),/Newest first/);assert.deepEqual(await ids(),sorted);
  assert.match(await l('#reviewNotice').innerText(),/Manually checked/);
 }
 await select('E06');await click('next','#viewer');await rendered('Formal complaint, page 2');
 await click('plus','#viewer');await form('details');await form('rename');
 assert.equal(await l('.pageOf b').innerText(),'2');assert.equal(await l('#viewer .zoom').innerText(),'125%');
 await click('edit','#previewHead');await l('#editFields details summary').click();
 const remove=l('#modal [name=remove-note]');await remove.check();await remove.uncheck();await submit();
 assert.equal(await state(),'Copy verified');assert(!await guard());assert.deepEqual(await ids(),sorted);
 const after=await save('sorted-unchanged');assert(verified.buffer.equals(after.buffer));
 await click('edit','#previewHead');await l('#editFields details summary').click();await remove.check();await submit();
 assert.equal(await state(),'Unsaved changes');assert(await guard());assert.deepEqual(await ids(),sorted);
 await click('save','header');await verify(verified,false);await close();
 const changed=await save('removed-note');
 assert(!changed.buffer.equals(verified.buffer));assert(!changed.buffer.includes(Buffer.from('Locate sales email')));
 assert(changed.buffer.includes(Buffer.from('Compared with the fictional bill')));
 await open(changed);await edit('E09',{id:'E07'});await click('confirm-id','#modal');await tab('validation');
 assert.doesNotMatch(await finding('E06').innerText(),/Locate sales email/);
 assert.match(await finding('E05').innerText(),/Manually checked/);
 await tab('docs');await edit('E05',{title:'A real amendment'});await tab('validation');
 assert.match(await finding('E05').innerText(),/Manual review required/);
 console.log('PASS Undo, sorted IDs, manual check, reading position, note-removal toggle and real removal. Actual metadata change reopens the check.');
 for(const tag of ['sample','checked']){
  const name=tag+'-1.2.folio';
  const earlier=file(name,fs.readFileSync(path.join(__dirname,'compat',name)));
  await open(earlier);await click('save','header');await verify(earlier);
  await select('E05');await form('details','normalised');await form('rename');
  assert.equal(await state(),'Copy verified');
  await tab('validation');assert.equal(await l('.finding.checked').count(),Number(tag==='checked'));
  assert.match(await finding('E06').innerText(),/Request the original sales email/);
  const retained=await save('retained-'+tag);
  assert(retained.buffer.equals(earlier.buffer));
 }
 console.log('PASS actual 1.2 draft and checked copies both reopen, verify and re-save byte for byte.');
}).catch(e=>{console.error(e);process.exitCode=1})
