// Reproduce against the SHA-256 pinned 1.1.2 file, then replay in the current build.
'use strict';
const {session,old,assert,hash,pdf,file}=require('./release-session.cjs');
session(async({p,l,click,tab,submit,modal,ids,finding,idle,rendered,demo,fresh,add,select,edit,download,downloads,save,snapshot})=>{
 const summary=()=>l('#summary').innerText();
 assert.match(await summary(),/8 documents\s+12 pages\s+4 to review/);
 await tab('validation');assert.equal(await l('.finding').count(),4);
 const ref=()=>finding('E06','Unrecognised reference');
 assert.match(await ref().innerText(),/E09/);
 await ref().locator('.findActions [data-do=select]').click();await rendered('Formal complaint, page 1');
 await click('next','#viewer');await rendered('Formal complaint, page 2');
 await finding('E07').locator('.findActions [data-do=select]').click();await rendered('Company response, page 1');
 assert.match(await l('#viewer').innerText(),/Page\s+1\s+of 1/);
 assert(await l('#viewer [data-do=next]').isDisabled());
 console.log('E06 page 2 → E07 shows 1 of 1 with Next disabled. Pagination issue not reproduced.');
 await tab('docs');
 await edit('E07',{id:'E09'});
 if(!old){
  const impact=await modal();
  for(const s of ['E06','E07','E09'])assert(impact.includes(s),impact);
  assert.deepEqual((await ids()).slice(-2),['E07','E08']);
  await click('confirm-id','#modal');
 }else assert(!await l('#modal').isVisible());
 assert((await ids()).includes('E09'));
 await tab('validation');assert.equal(await ref().count(),0);
 console.log(old?'REPRODUCED assigning E09 removed the missing citation with no confirmation.':'PASS explicit confirmation required before E09 starts pointing to E07.');
 await tab('docs');await edit('E09',{id:'E07'});
 if(!old){assert.match(await modal(),/E06/);await click('confirm-id','#modal')}
 await tab('validation');assert.equal(await ref().count(),1);
 await tab('docs');await edit('E07',{date:'2025-03-18'});
 await tab('validation');await click('remove','.finding.verified');await submit();
 assert.equal(await l('.finding').count(),2);
 assert.match(await summary(),/7 documents\s+11 pages\s+2 to review/);
 await save('corrected');
 await click('export','#summary');
 const prompt=await modal();
 await snapshot('export');
 if(old){
  assert.doesNotMatch(prompt,/E05|E06|E09/);assert.match(prompt,/2 findings/);
  assert.equal(await l('#modal [data-do=report]').count(),0);
  console.log('REPRODUCED generic two-finding warning, no manual status, note or report.');
 }else{
  assert.match(prompt,/E06 refers to E09, which is missing from the index/);
  assert.match(prompt,/E05 is an image\. Check it against the original\./);
  assert.match(prompt,/review notes/i);assert.match(prompt,/warnings/i);
 }
 await download('csv','corrected.csv');await download('pdf','corrected.pdf');
 await tab('index');
 const initial=downloads.length;
 if(old){await download('csv','direct.csv','#list');assert(!await l('#modal').isVisible());console.log('REPRODUCED direct CSV downloaded without review.')}
 else{
  await click('csv','#list');assert.match(await modal(),/E06 refers to E09/);assert.equal(downloads.length,initial);
  await download('csv','direct.csv');assert.equal(downloads.length,initial+1);
  if(await l('#modal').isVisible())await click('close','#modal');
  console.log('PASS PDF and both CSV paths show source-specific warnings.');
 }
 const three=await pdf('Record.pdf',...['One','Two','Three'].map(s=>'Date: 2 March 2025\nA neutral record. Page '+s));
 const focus=()=>p.evaluate(()=>document.activeElement.dataset.do||document.activeElement.tagName);
 const enter=()=>p.keyboard.press('Enter');
 const key=async a=>{await l('#viewer [data-do='+a+']').focus();await enter();await rendered();return focus()};
 for(const expanded of [false,true]){
  await fresh();await add([three]);await rendered('Record, page 1');
  if(expanded)await click('expand','#previewHead');
  const first=await key('plus');await enter();await rendered();
  const second=await focus(),zoom=await l('#viewer .zoom').innerText();
  const fit=await key('fit'),next=await key('next');
  await rendered('Record, page 2');const end=await key('next');await rendered('Record, page 3');
  console.log('Keyboard',expanded?'expanded':'split',{first,second,zoom,fit,next,end});
  if(old)assert.deepEqual([first,second,zoom,fit,next,end],['BODY','BODY','125%','BODY','BODY','BODY']);
  else{
   assert.deepEqual([first,second,zoom,fit,next,end],['plus','plus','150%','fit','next','prev']);
   assert.equal(await key('prev'),'prev');assert.equal(await key('prev'),'next');
   for(let i=0;i<12;i++){await enterZoom(i===0);assert.equal(await focus(),i===11?'minus':'plus')}
   async function enterZoom(first){if(first)await l('#viewer [data-do=plus]').focus();await enter();await rendered()}
   assert.equal(await l('#viewer .zoom').innerText(),'400%');
   await key('fit');await key('minus');await enter();assert.equal(await focus(),'plus');
   assert.equal(await l('#viewer .zoom').innerText(),'50%');
   await l('#paper').focus();await p.waitForTimeout(200);assert.equal(await focus(),'DIV');
  }
  if(expanded)await click('expand','#previewHead');
 }
 const plain=await pdf('Ordinary.pdf','Date: 1 May 2025\nUnrelated searchable statement.');
 for(const suffix of ['\u00A0','\u200B','\u200B\u00A0','\u2060','\uFEFF']){
  await fresh();await add([file('Record.doc'+suffix,plain.buffer)]);
  const count=(await ids()).length,msg=await l('#modal').isVisible()?await modal():'Accepted';
  console.log('Record.doc +',JSON.stringify([...suffix].map(s=>s.codePointAt(0).toString(16))),count,msg.includes('Word or LibreOffice')?'Word conversion advice':msg.includes('Filename and content')?'Mismatch':msg.split('\n').at(-1));
  if(old){
   assert.equal(count,Number(/[\u200B\u2060]/.test(suffix)));
   if(!count)assert.match(msg,/Word or LibreOffice/);
   if(suffix==='\u200B')await save('zero-width');
  }else{
   assert.equal(count,0);assert.match(msg,/filename/i);assert.match(msg,/PDF/);assert.doesNotMatch(msg,/Word or LibreOffice/);
  }
  if(await l('#modal').isVisible())await click('close','#modal');
 }
 const make=(i,extra='')=>pdf('Record '+String(i).padStart(2,'0')+'.pdf','Date: 1 May 2025\nIndependent statement number '+i+'. '+extra);
 const files=await Promise.all(Array.from({length:14},(_,i)=>make(i+1)));
 const explicit=await make(1,'See E14 3rd page');
 const first13=Array.from({length:13},(_,i)=>'E'+String(i+1).padStart(2,'0'));
 async function refs(){
  await tab('validation');
  const found=await l('.finding').filter({hasText:'Unrecognised reference'}).locator('p').first().count()?
    await l('.finding').filter({hasText:'Unrecognised reference'}).first().locator('p').first().innerText():'';
  await tab('docs');return found;
 }
 for(const mode of ['batch','separate','title','description','postcode','ordinal-address','mixed']){
  const addr=mode==='postcode'||mode==='ordinal-address',meta=['title','description'].includes(mode);
  const inputs=files.slice();
  if(!meta)inputs[0]=addr?await make(1,'London E14 '+(mode==='postcode'?'5AB':'3RD')):mode==='mixed'?await make(1,'London E14 5AB. See E14. [2019] 1 WLR 123'):explicit;
  assert.equal(new Set(inputs.map(f=>hash(f.buffer))).size,14);
  await fresh();
  const missing=!addr&&(!old||mode==='mixed');
  if(mode==='batch')await add(inputs);
  else{
   await add(inputs.slice(0,13));assert.deepEqual(await ids(),first13);
   if(meta)await edit('E01',{[mode]:'See E14 3rd page'});
   assert.equal((await refs()).startsWith('E14 does'),missing,mode);
   await add([inputs[13]]);
  }
  const allocated=(await ids()).at(-1),message=await refs();
  assert.deepEqual(await ids(),[...first13,missing?'E15':'E14']);
  assert.equal(message.startsWith('E14 does'),missing,mode);
  if(!missing)assert.equal(message,'');
  console.log(mode,'14th file',allocated,missing?'E14 still open':'no open citation');
 }
 for(const phrase of ['See E14 1st page','See E14 2nd page','See E14 3rd page','See E14 4th page','SEE E14 3RD PAGE','See E14 page 3','[E14] 3rd page']){
  await fresh();await add([await make(1,phrase)]);
  const seen=(await refs()).startsWith('E14 does');
  assert.equal(seen,!old||phrase.includes('[')||phrase.endsWith('page 3'),phrase);
  console.log(phrase,'detected:',seen);
 }
 console.log('PASS '+(old?'recorded baseline':'candidate regressions'));
}).catch(e=>{console.error(e);process.exitCode=1});
