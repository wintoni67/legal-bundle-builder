// One case letter per new bundle. Run on the genuine 1.2 HTML with --prior12 <path>.
'use strict';
const {session,prior12,assert,hash}=require('./release-session.cjs');
session(async({fs,path,p,l,click,tab,submit,modal,state,ids,finding,fresh,add,edit,download,downloads,save,open,verify,snapshot})=>{
 assert.match(await p.title(),prior12?/^Folio 1\.2 ·/:/^Folio 1\.2\.2 ·/);
 const local=name=>path.join(__dirname,'postcodes',name+'.pdf');
 const common=Array.from({length:13},(_,i)=>local('common/'+String(i+2).padStart(2,'0')));
 const first13=Array.from({length:13},(_,i)=>'E'+String(i+1).padStart(2,'0'));
 const warning='E01 refers to E14, which is missing from the index.';
 const close=()=>click('close','#modal');
 async function validate(missing,final){
  await tab('validation');
  const refs=l('.finding').filter({hasText:'Unrecognised reference'});
  assert.equal(await refs.count(),+missing);
  if(missing){
   assert.equal(await finding('E01','Unrecognised reference').count(),1);
   assert.match(await refs.locator('p').first().innerText(),/^E14 does not match/);
  }
  const gaps=l('.finding').filter({hasText:'Gap in evidence IDs'});
  assert.equal(await gaps.count(),Number(missing&&final));
  if(missing&&final)assert.match(await gaps.innerText(),/E13 to E15/);
  assert.equal(await l('.finding').count(),missing?(final?2:1):0);
  await tab('docs');
 }
 async function outputs(tag,missing){
  const snap=await save(tag);
  await click('export','#summary');
  const message=await modal();
  assert.equal(message.includes(warning),missing,message);
  assert.equal(message.includes('E13 to E15'),missing);
  assert.equal(await l('#modal .findingLink').count(),missing?2:0);
  assert.equal(await l('#modal [data-do=pdf]').isDisabled(),false);
  const report=await download('report',tag+'-report.csv');
  const body=report.buffer.toString('utf8');
  assert.equal(body.includes('"Unrecognised reference","E14","Open"'),missing);
  assert.equal(body.includes('Gap in evidence IDs'),missing);
  if(!missing)assert.equal(body.trim().split('\n').length,1);
  const index=await download('csv',tag+'.csv');
  if(tag.endsWith('-separate'))await download('pdf',tag+'.pdf');
  else await close();
  await tab('index');const n=downloads.length;await click('csv','#list');
  assert.equal(downloads.length,n);assert.equal((await modal()).includes(warning),missing);
  assert.equal(await l('#modal .findingLink').count(),missing?2:0);
  const direct=await download('csv',tag+'-direct.csv');
  assert.equal(downloads.length,n+1);assert(index.buffer.equals(direct.buffer));
  await tab('docs');
  return [snap,index,report].map(x=>hash(x.buffer));
 }
 for(const letter of 'ABCDEF'){
  const marked=(prior12?'BCE':'ACDE').includes(letter);
  const inputs=[local('cases/'+letter),...common];
  const digests=inputs.map(f=>hash(fs.readFileSync(f)));
  assert.equal(new Set(digests).size,14);
  const name='Fictional record '+letter;
  await fresh(name);await add([inputs[0]]);assert.deepEqual(await ids(),['E01']);
  await validate(marked,false);
  await add(inputs.slice(1,13));assert.deepEqual(await ids(),first13);
  await validate(marked,false);
  const base=await save(letter+'-first13');
  await open(base);await click('save','header');await verify(base);
  const before=await l('#summary').innerText();
  await edit('E09',{id:'E14'});
  const impact=await l('#modal [data-do=confirm-id]').isVisible();
  assert.equal(impact,marked,letter+' impact');
  if(impact){
   const text=await modal();
   for(const cue of ['E09 → E14','E01','E14 is missing now and will point to this file','intended evidence'])assert(text.includes(cue),text);
   assert.equal(await l('#modal .linkImpact li').count(),1);
   assert.deepEqual(await ids(),first13);
   await click('cancel-id','#modal');assert.equal(await l('#modal [name=id]').inputValue(),'E14');
   await close();await click('drop-draft','#modal');
   assert.equal(await state(),'Copy verified');
   assert(!await p.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true}))));
  }else{
   // No actual impact means no confirmation to cancel. Discard this test
   // copy and reopen exactly the verified 13 originals before adding file 14.
   assert(!await l('#modal').isVisible());
   assert.deepEqual(await ids(),first13.map(x=>x==='E09'?'E14':x));
   await open(base);await click('save','header');await verify(base);
  }
  assert.equal(await l('#summary').innerText(),before);
  assert.deepEqual(await ids(),first13);await validate(marked,false);
  assert((await save(letter+'-restored')).buffer.equals(base.buffer));
  await add([inputs[13]]);
  const order=[...first13,marked?'E15':'E14'];
  assert.deepEqual(await ids(),order);await validate(marked,true);
  const separate=await outputs(letter+'-separate',marked);
  await fresh(name);await add(inputs);
  assert.deepEqual(await ids(),order);await validate(marked,true);
  const batch=await outputs(letter+'-batch',marked);
  assert.deepEqual(batch,separate,'Order, project bytes and both CSVs must agree in both flows');
  assert.deepEqual(inputs.map(f=>hash(fs.readFileSync(f))),digests);
  console.log('PASS',letter,'before',marked?'E14':'none','impact',impact?'E01 → E14, cancelled':'none, disposable edit restored','separate and batch',order.at(-1),'both warnings and CSVs checked');
 }
}).catch(e=>{console.error(e);process.exitCode=1})
