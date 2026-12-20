// Browser checks for dense reference sets, accessibility and draft safeguards.
'use strict';
const {session,assert,pdf,file}=require('./release-session.cjs');
session(async({p,l,fs,path,click,tab,submit,modal,fresh,add,edit,rendered,finding,download,snapshot,save,open,state,verify,ids})=>{
 const close=()=>click('close','#modal');
 const fits=async label=>{
  const size=await p.evaluate(()=>{
   const root=document.documentElement;
   const areas=[root,...document.querySelectorAll('#modal[open] .content,#modal[open] .modalFoot,#list,#tabs,#viewer,#previewHead,#toolbar,.finding,.findingLink,.choice,.field')];
   return areas.filter(a=>a.scrollWidth>a.clientWidth+2).map(a=>[a.tagName,a.className,a.scrollWidth,a.clientWidth]).slice(0,5);
  });
  assert.deepEqual(size,[],label+' horizontal overflow '+JSON.stringify(size));
 };
 for(const width of [320,360,390,861,960,1280]){
  await p.setViewportSize({width,height:720});await p.waitForTimeout(100);
  await fits('initial '+width);
  const gap=await p.evaluate(()=>{
   const rect=s=>document.querySelector('.docRow.line '+s).getBoundingClientRect();
   return rect('[data-do=more]').left-rect('.status').right;
  });
  assert(gap>=-0.1,'Row controls overlap at '+width);
  // Simulate the widest count label for layout only. A normal Fit redraw
  // then restores the real label. Page behaviour uses actual PDFs elsewhere.
  await l('.pageOf').evaluate(el=>el.innerHTML='Page <b>1999</b> of 2000');
  await fits('four-digit pagination '+width);
  await click('fit','#viewer');
  assert.match(await l('.pageOf').innerText(),/Page\s+1\s+of 1/);
 }
 console.log('PASS preview controls and document rows at 320–1280 pixels, including a simulated four-digit page label.');
 await tab('validation');await finding('E05').locator('[data-do=select]').first().click();await rendered('Payment screenshot, page 1');
 for(const [width,height] of [[1600,1000],[1280,720],[390,844],[320,720]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(150);
  await click('export','#summary');await fits('export '+width);await snapshot('export-'+width);
  await p.keyboard.press('Escape');
  await finding('E05').locator('[data-do=record]').click();
  await fits('check '+width);assert.equal(await l('#modal textarea').getAttribute('maxlength'),'400');
  await l('#modal textarea').fill('a'.repeat(400));
  await p.keyboard.press('Escape');assert.match(await modal(),/Discard/);
  await click('drop-draft','#modal');assert.equal(await state(),'');
 }
 console.log('PASS export and check dialogs fit at 1600, 1280, 390 and 320 pixels. Draft changes guarded.');
 await p.setViewportSize({width:1366,height:768});
 await tab('docs');await edit('E03',{id:'E09'});
 assert.equal(await l('#modal [data-do=cancel-id]').evaluate(el=>document.activeElement===el),true);
 await p.keyboard.press('Escape');
 assert.equal(await l('#modal [name=id]').inputValue(),'E09');
 assert.equal(await state(),'');await close();await click('drop-draft','#modal');
 assert(!await p.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true}))));
 await tab('validation');await finding('E06').locator('[data-do=record]').click();await l('#modal textarea').fill('A private follow-up');await submit();
 await tab('docs');await edit('E07',{id:'E09'});await click('confirm-id','#modal');
 const dormant=await save('dormant');
 await open(dormant);await tab('validation');assert.doesNotMatch(await l('#list').innerText(),/A private follow-up/);
 await tab('docs');await l('.docTitle').nth(5).click();await click('edit','#previewHead');
 await l('#editFields details summary').click();assert.match(await modal(),/A private follow-up/);
 await l('[name=remove-note]').check();await submit();assert.equal(await state(),'Unsaved changes');
 await edit('E09',{id:'E07'});await click('confirm-id','#modal');
 await tab('validation');assert.match(await finding('E06').innerText(),/E09/);
 assert.doesNotMatch(await l('#list').innerText(),/A private follow-up/);
 console.log('PASS Escape keeps the draft, an inactive private follow-up can be removed and never closes a missing reference.');
 await fresh();
 const good=await pdf('Normal.pdf','Date: 1 May 2025\nIndependent searchable record.');
 await add([good]);
 await click('export','#summary');assert.match(await modal(),/0 open findings/);
 const empty=await download('report','empty.csv');
 assert.equal(empty.buffer.toString('utf8').trim().split('\n').length,1);
 await close();
 await tab('index');await click('csv','#list');assert.equal(await l('#modal .choice').count(),1);
 assert.deepEqual(await l('#modal .exportBody [data-do]').evaluateAll(els=>els.map(el=>el.dataset.do)),['xlsx','csv']);
 await download('csv','no-warnings.csv');assert(!await l('#modal').isVisible());
 const mismatches=['\u00a0','\u200b','\u200e','\u034f','\u2060','\ufe0f','\u200D\u00a0'].map(s=>file('Record.docx'+s,good.buffer));
 await add(mismatches);assert.equal((await modal()).match(/Filename and content do not match/g)?.length,mismatches.length);await close();
 if(process.env.FOLIO_WORD_CONTROLS){
  const words=['doc','docx'].map(ext=>file('Word.'+ext+'\u200b',fs.readFileSync(path.join(process.env.FOLIO_WORD_CONTROLS,'Unsupported.'+ext))));
  await add(words);assert.equal((await modal()).match(/Word or LibreOffice/g)?.length,2);await close();
  console.log('PASS native binary DOC and DOCX with invisible suffixes received Word-specific advice.');
 }else console.log('Optional genuine Word controls skipped in this run.');
 // One source can have a blocking issue, a scan check and two references.
 await fresh();
 const scan=file('Invoice.png',fs.readFileSync(path.join(__dirname,'batch/37 Meter reading.png')));
 await add([scan]);
 await edit('E01',{id:'',date:'2025-01-05',description:'See [AB_23] and E99.'});
 await click('status','.docRow.line');
 assert.match(await l('.finding:focus').innerText(),/Missing evidence ID/);
 await click('review','#workspace .preview');
 assert.match(await l('.finding:focus').innerText(),/Manual review required/);
 await click('edit','#previewHead');await l('#modal [name=id]').fill('E01');await submit();
 const entry=finding('E01','Unrecognised reference');
 await entry.locator('select').selectOption('AB_23');
 await entry.locator('[data-do=record]').click();
 await l('#modal textarea').fill('Check E02 in the private log');await submit();
 await finding('E01','Manual review required').locator('[data-do=record]').click();
 await l('#modal [name=checked]').check();await l('#modal textarea').fill('First visual check');await submit();
 const prior=await save('dual-review');await open(prior);await tab('validation');
 assert.equal(await entry.locator('select option').count(),2,'Notes must never become evidence references');
 await click('save','header');await verify(prior);
 await finding('E01','Manually checked').locator('[data-do=record]').click();
 await l('#modal textarea').fill('Revised decision');await submit();
 assert.equal(await state(),'Unsaved changes');
 await click('save','header');await verify(prior,false);await close();
 await add([good]);assert.deepEqual(await ids(),['E01','E02'],'Notes must never reserve IDs');
 await tab('validation');
 assert.match(await entry.innerText(),/Check E02/);assert.doesNotMatch(await entry.innerText(),/Revised decision/);
 const visual=finding('E01','Manually checked');
 assert.match(await visual.innerText(),/Revised decision/);assert.doesNotMatch(await visual.innerText(),/Check E02/);
 await click('export','#summary');await download('report','multiple-findings.csv');await close();
 console.log('PASS direct status and preview focus, concurrent checks on one entry, isolated private notes, old copy rejected after a note-only edit.');
 await fresh();const lines=[];
 for(let i=0;i<4097;i+=8)lines.push(Array.from({length:Math.min(8,4097-i)},(_,j)=>'EV'+(100000+i+j)).join(' '));
 const pages=[];
 for(let i=0;i<lines.length;i+=48)pages.push('Date: 3 May 2025\n'+lines.slice(i,i+48).join('\n'));
 await add([await pdf('Schedule.pdf',...pages),good]);await tab('validation');
 assert.equal(await finding('E01','Reference check incomplete').count(),1);
 const card=finding('E01','Unrecognised reference'),target=card.locator('select');
 await target.focus();assert.equal(await target.locator('option').count(),4096);
 await target.selectOption('EV104095');await card.locator('[data-do=record]').click();
 await l('#modal textarea').fill('Final target in the review set');await submit();
 assert.equal(await target.inputValue(),'EV104095','Keep the selected target after writing its note');
 await card.locator('[data-do=record]').click();assert.equal(await l('#modal textarea').inputValue(),'Final target in the review set');await close();
 await click('export','#summary');assert.match(await modal(),/4,096/);
 const report=await download('report','all-references.csv');await close();
 assert.equal(report.buffer.toString('utf8').match(/"Unrecognised reference"/g).length,4096);
 await tab('docs');await edit('E02',{id:'EV104095'});assert.match(await modal(),/EV104095/);
 assert.match(await modal(),/E01/);await click('confirm-id','#modal');
 await tab('validation');assert.equal(await finding('E01','Reference check incomplete').count(),1);
 assert.doesNotMatch(await card.innerText(),/Final target in the review set/);
 console.log('PASS 4,097 distinct references in a real PDF. Full 4,096-item checked set, overflow warning and final target impact.');
 // Exercise the full page limit in a single real PDF. Rapid button clicks
 // intentionally queue stale renders. Use the keyboard for the last step.
 await fresh();
 const {PDFDocument}=require('pdf-lib'),long=await PDFDocument.create();
 for(let i=1;i<=2000;i++){
  const page=long.addPage();
  if(i===1||i>=1999)page.drawText('Date: 2 May 2025. Synthetic sheet '+i,{x:60,y:745,size:14});
 }
 await add([file('Long record.pdf',Buffer.from(await long.save()))]);
 await rendered('Long record, page 1');
 await p.setViewportSize({width:320,height:720});
 await p.evaluate(()=>{for(let i=1;i<1999;i++)document.querySelector('#viewer [data-do=next]').click()});
 await rendered('Long record, page 1999');
 await fits('real PDF at page 1999');
 await l('#viewer [data-do=next]').focus();await p.keyboard.press('Enter');
 await rendered('Long record, page 2000');await fits('real PDF at page 2000');
 assert.equal(await l('#viewer [data-do=prev]:focus').count(),1);
 assert(await l('#viewer [data-do=next]').isDisabled());
 await l('#viewer [data-do=plus]').focus();await p.keyboard.press('Enter');await p.keyboard.press('Enter');
 await rendered('Long record, page 2000');await fits('real PDF at page 2000, zoom 150%');
 assert.equal(await l('#viewer .zoom').innerText(),'150%');
 await snapshot('last-page');
 console.log('PASS actual 2,000-page PDF at 320 pixels. Rapid paging, final keyboard step, retained page and repeated keyboard zoom to 150%.');
}).catch(e=>{console.error(e);process.exitCode=1});
