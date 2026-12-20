'use strict';
const {session,assert,file,hash,pdf}=require('./release-session.cjs');
function alter(f,patch,updateChecksum=true){
 const n=f.buffer.readUInt32BE(0),header=f.buffer.subarray(4,n+4),meta=JSON.parse(header);
 assert.equal(hash(header),f.buffer.subarray(n+4,n+36).toString('hex'));
 patch(meta);
 const next=Buffer.from(JSON.stringify(meta)),len=Buffer.alloc(4);len.writeUInt32BE(next.length);
 return file('edited.folio',Buffer.concat([len,next,Buffer.from(hash(updateChecksum?next:header),'hex'),f.buffer.subarray(n+36)]));
}
session(async({fs,path,p,l,click,tab,submit,modal,state,ids,row,finding,rendered,menu,fresh,add,edit,download,downloads,verify,save,open,snapshot})=>{
 const local=(rel,name=path.basename(rel))=>file(name,fs.readFileSync(path.join(__dirname,rel)));
 const close=()=>click('close','#modal'),note=l('#modal textarea[name=note]'),check=l('#modal [name=checked]');
 const visual=id=>finding(id,'Manual review required').locator('[data-do=record]').click();
 const remove=async id=>{await row(id).locator('[data-do=more]').click();await click('remove','#popover');await submit()};
 const checked=async id=>finding(id,'Manually checked').count();
 for(const name of ['demo-1.0','demo-1.1','demo-1.1.1','nbspace-1.1.1','reimport-1.1.1','corrected-1.1.2','zero-width-1.1.2']){
  const f=local('compat/'+name+'.folio');
  await open(f);
  if(name==='demo-1.0'){assert.match(await modal(),/no checksum/i);await close()}
  assert(!await l('#modal').isVisible(),name);
  await click('save','header');await verify(f);
  if(name.startsWith('demo-')){
   assert.equal((await ids()).length,8);assert(await l('.demo').isVisible());
  }
  if(/nbspace|zero-width/.test(name)){
   await tab('validation');assert.match(await l('#list').innerText(),/Check recovered filename/);
   const again=await save('recovered-'+name);
   await open(again);assert(!await l('#modal').isVisible());
   await l('.docRow.line [data-do=more]').first().click();
   const original=await download('original',name+'.pdf','#popover');
   assert(original.buffer.equals(f.buffer.subarray(36+f.buffer.readUInt32BE(0))));
  }
  if(name.startsWith('reimport'))assert(await l('.demo').isVisible());
 }
 console.log('PASS seven actual local snapshot fixtures from 1.0, 1.1, 1.1.1 and 1.1.2 reopened and verified, including invisible suffix recovery.');
 const image=local('batch/37 Meter reading.png','First image.png'),copy=file('Second image.png',image.buffer);
 await fresh();await add([image,copy,local('batch/36 Service receipt.jpg','Other file.jpg')]);
 await edit('E01',{date:'2025-02-12',title:'＝SUM(2,3) "synthetic" £'});
 await edit('E02',{date:'2025-01-10'});await edit('E03',{date:'2025-03-21'});
 await tab('validation');
 const dangerous='\u200b＝SUM(1,2), "quoted"\nІнша сума £36 <img src=x onerror=alert(1)>',second='\n+review, “quoted”\nTwo lines';
 await visual('E01');await check.check();await note.fill(dangerous);await submit();
 await visual('E02');await note.fill(second);await submit();
 assert.equal(await l('#list img').count(),0);assert.equal(await checked('E01'),1);assert.equal(await checked('E02'),0);
 const twin=await save('twins');
 await tab('docs');await click('sort');await click('old','#popover');assert.deepEqual(await ids(),['E02','E01','E03']);
 const sorted=await save('twins-sorted');await open(sorted);
 await tab('validation');assert.equal(await checked('E01'),1);assert.equal(await checked('E02'),0);
 assert((await finding('E01','Manually checked').innerText()).includes('Інша сума'));
 assert(!(await finding('E02','Manual review required').innerText()).includes('Інша сума'));
 await click('export','#summary');await download('report','formula-review.csv');await download('csv','formula-index.csv');await close();
 await visual('E02');assert.equal(await note.inputValue(),second,'Stored leading newline and multiline note must survive re-editing');await close();
 await tab('docs');await remove('E01');await click('undo','#toast');await tab('validation');
 assert.equal(await checked('E01'),1);assert.equal(await checked('E02'),0);
 await tab('docs');await remove('E01');await edit('E03',{id:'E01'});assert(!await l('#modal').isVisible());
 await tab('validation');assert.equal(await checked('E01'),0);assert.doesNotMatch(await l('#list').innerText(),/Інша сума/);
 const reused=await save('reused');await open(reused);await tab('validation');
 assert.equal(await checked('E01'),0);assert.doesNotMatch(await l('#list').innerText(),/Інша сума/);
 console.log('PASS identical sources retain distinct notes across sort, save, reopen and undo. No transfer on ID reuse. Literal HTML stays text.');
 await open(twin);await click('save','header');await verify(twin);
 const changed=(fn,recompute=true)=>alter(twin,m=>fn(m.items[0].reviews[0],m),recompute);
 const invalid=[
  changed(r=>r.note='Corruption',false),changed(r=>r.checked='yes'),changed(r=>r.checked=1),
  changed(r=>r.target='E09'),changed(r=>r.target='not an ID'),changed(r=>r.note='x'.repeat(401)),
  changed(r=>r.note='\u0000'),changed((r,m)=>m.items[0].reviews.push(r)),
  changed((r,m)=>m.items[0].reviews=Array.from({length:2001},(_,i)=>({target:'E'+i,note:'note',checked:false}))),
  changed((r,m)=>m.items[0].reviews=null),changed((r,m)=>m.format='Folio 1.1'),
  changed((r,m)=>m.items[1].id=m.items[0].id),
  alter(local('compat/corrected-1.1.2.folio'),m=>{m.format='Folio 1.2';m.items[0].reviews=[{target:'',note:'Forged scan status on text',checked:true}]})
 ];
 for(const [i,f] of invalid.entries()){
  await open(f);assert(await l('#modal').isVisible(),'Malformed project opened at '+i);
  assert.match(await modal(),/current bundle is unchanged/i);await close();assert.equal(await state(),'Copy verified');
  assert.deepEqual(await ids(),['E01','E02','E03']);
 }
 await click('save','header');
 await verify(changed(r=>r.note='Different note'),false);await verify(changed(r=>r.checked=false),false);await verify(twin);
 console.log('PASS '+invalid.length+' malformed projects rejected atomically. Recomputed checksums on different notes or status cannot verify the live copy.');
 await fresh();const scan=await pdf('Low text.pdf','Date: 10 March 2025\nMain text in example document','x','');
 await add([scan]);await tab('validation');assert.match(await l('#list').innerText(),/page 3/);assert.match(await l('#list').innerText(),/page 2/);
 await visual('E01');await check.check();await submit();
 assert.match(await l('#list').innerText(),/page 3/);assert.equal(await checked('E01'),1);
 assert.match(await l('#summary').innerText(),/1 manually checked/);assert.doesNotMatch(await l('#summary').innerText(),/checks passed/i);
 const sparse=await save('sparse');await open(sparse);await tab('validation');assert.equal(await checked('E01'),1);
 await finding('E01','Manually checked').locator('[data-do=reopen]').click();assert.equal(await checked('E01'),0);
 assert.equal(await state(),'Unsaved changes');
 console.log('PASS mixed PDF, sparse and blank page notices retained after manual check with no note, reopen and reverse.');
 // Keep each reference separate beyond the 40-token visible summary.
 const targets=Array.from({length:70},(_,i)=>'EV'+(100+i));
 const text=targets.map((s,i)=>i%8===0?'\n'+s:s).join(' ');
 const imported=[await pdf('Claim.pdf','Date: 7 April 2025\nReferences to other records.'+text)];
 for(let i=2;i<=17;i++)imported.push(await pdf('Entry '+i+'.pdf','Independent record number '+i));
 await fresh();await add(imported);await tab('validation');
 const refs=finding('E01','Unrecognised reference');
 assert.match(await refs.locator('p').first().innerText(),/30 more/);
 assert.doesNotMatch(await refs.locator('p').first().innerText(),/EV169/);
 await refs.locator('select').selectOption('EV169');await refs.locator('[data-do=record]').click();
 assert.match(await modal(),/EV169/);
 await note.fill('@SUM(1,2)\nPrivate target marker');await submit();
 await tab('docs');await edit('E17',{id:'EV169'});assert.match(await modal(),/E01/);assert.match(await modal(),/EV169/);
 await click('confirm-id','#modal');
 await click('export','#summary');assert.equal(await l('#modal .findingLink:visible').count(),3);
 await l('#modal details summary').click();assert((await l('#modal .findingLink:visible').count())>10);
 await download('report','many-matched.csv');await close();
 await edit('EV169',{id:'E17'});await click('confirm-id','#modal');
 await tab('validation');assert.match(await refs.innerText(),/Private target marker/);
 await click('export','#summary');await download('report','many.csv');await download('csv','many-index.csv');await download('pdf','many.pdf');
 console.log('PASS 70 reference candidates including the last beyond the visible summary, expandable export and two contents pages.');
 await tab('docs');await edit('E16',{id:''});
 await tab('index');const n=downloads.length;
 for(const [a,b] of [['csv','#list'],['export','#summary']]){
  await click(a,b);assert.match(await modal(),/Blocking error/);assert.match(await modal(),/Missing evidence ID/);
  const tasks=a==='export'?['pdf','xlsx','csv','report-xlsx','report']:['xlsx','csv'];
  for(const task of tasks)assert(await l('#modal [data-do="'+task+'"]').isDisabled(),task+' allowed a missing ID');
  await close();
 }
 assert.equal(downloads.length,n);
 console.log('PASS blocked IDs stop all exports including the direct index route.');
}).catch(e=>{console.error(e);process.exitCode=1});
