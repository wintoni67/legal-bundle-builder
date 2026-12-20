// Additional stress check. Seed a full synthetic manifest, then edit in the real UI.
'use strict';
const {session,assert,hash,file,pdf}=require('./release-session.cjs');
session(async({p,l,click,tab,submit,modal,verify,save,open,add,fresh,state,finding,download})=>{
 p.setDefaultTimeout(45000);
 const target=i=>'EV'+(100000+i);
 const targets=Array.from({length:2001},(_,i)=>target(i));
 const pages=[];
 for(let start=0;start<2001;start+=320){
  const lines=['Date: 1 January 2025','Synthetic coverage record'];
  for(let i=start;i<Math.min(start+320,2001);i+=8)lines.push(targets.slice(i,i+8).join(' '));
  pages.push(lines.join('\n'));
 }
 const original=await pdf('Schedule.pdf',...pages);
 const note=i=>String(i).padStart(4,'0')+'計'.repeat(396);
 await fresh();await add([original]);
 const before=await save('stress-source');
 const n=before.buffer.readUInt32BE(0),meta=JSON.parse(before.buffer.subarray(4,n+4));
 const docs=before.buffer.subarray(n+36);
 assert(docs.equals(original.buffer));
 meta.items[0].reviews=targets.slice(0,2000).map((target,i)=>({target,checked:false,note:note(i)}));
 const header=Buffer.from(JSON.stringify(meta)),length=Buffer.alloc(4);
 length.writeUInt32BE(header.length);
 const f=file('Upper bound.folio',Buffer.concat([length,header,Buffer.from(hash(header),'hex'),docs]));
 await open(f);assert(!await l('#modal').isVisible());await click('save','header');await verify(f);
 await tab('validation');
 const entry=finding('E01','Unrecognised reference');
 const start=async value=>{
  const select=entry.locator('select');
  await select.focus();await select.selectOption(value);await entry.locator('[data-do=record]').click();
 };
 await start(target(2000));
 await l('#modal textarea').fill('An additional item');await submit();
 assert.match(await l('#formError').innerText(),/already has 2000/);
 assert.equal(await state(),'Copy verified');
 await click('close','#modal');await click('drop-draft','#modal');
 await start(target(0));assert.equal(await l('#modal textarea').inputValue(),note(0));
 await l('#modal textarea').fill('');await submit();
 assert.equal(await state(),'Unsaved changes');
 await start(target(2000));await l('#modal textarea').fill('New last target');await submit();
 const altered=await save('stress-altered');await open(altered);
 await tab('validation');await click('export','#summary');
 const report=await download('report','stress.csv');
 assert(report.buffer.includes(Buffer.from('New last target'))&&!report.buffer.includes(Buffer.from(note(0))));
 assert(report.buffer.includes(Buffer.from(note(1999))));
 const len=altered.buffer.readUInt32BE(0),reviews=JSON.parse(altered.buffer.subarray(4,len+4)).items[0].reviews;
 assert.equal(reviews.length,2000);assert.equal(reviews[0].target,target(1));assert.equal(reviews.at(-1).target,target(2000));
 assert(altered.buffer.subarray(len+36).equals(original.buffer));
 console.log('PASS 2000 review records with 400 UTF-16 units each. First manifest bytes',header.length,'extra record refused, verified state preserved, cleared one then added another, verified and reopened with intact source.');
}).catch(e=>{console.error(e);process.exitCode=1})
