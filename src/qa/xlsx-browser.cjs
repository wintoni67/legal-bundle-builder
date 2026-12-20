// Exercise the actual file:// download routes with a saved fictional 1.2 bundle.
'use strict';
const {session,assert,file}=require('./release-session.cjs');
session(async({p,l,fs,path,open,click,tab,modal,download,downloads,state,verify,ids})=>{
 const name='checked-1.2.folio',bytes=fs.readFileSync(path.join(__dirname,'compat',name));
 const fixture=file(name,bytes);
 const items=JSON.parse(bytes.subarray(4,4+bytes.readUInt32BE(0))).items;
 const notes=items.flatMap(item=>(item.reviews||[]).map(r=>r.note)).filter(Boolean);
 assert.equal(notes.length,2);
 await open(fixture);
 assert.deepEqual(await ids(),items.map(d=>d.id));
 await click('save','header');await verify(fixture);
 const option=async(action,label)=>{
  const button=l('#modal').getByRole('button',{name:label,exact:true});
  assert.equal(await button.getAttribute('data-do'),action);
  assert(await button.isEnabled(),label);
 };
 const indexOptions=async()=>{
  assert.match(await modal(),/E06 refers to E09/);
  await option('xlsx','Download evidence index (Excel)');
  await option('csv','Download evidence index (CSV)');
 };
 async function excel(action,tag,report){
  const count=downloads.length;
  const {buffer}=await download(action,tag+'.xlsx');
  assert.equal(downloads.length,count+1);
  assert.match(downloads.at(-1),report?/ - Review report\.xlsx$/:/ - Evidence index\.xlsx$/);
  assert.equal(buffer.readUInt32LE(0),0x04034b50,'Expected an XLSX ZIP package');
  // Folio emits uncompressed ZIP parts. The independent Python tests also
  // parse the worksheet and verify field types, quoting and cell positions.
  assert(buffer.includes(Buffer.from('xl/worksheets/sheet1.xml')));
  assert(buffer.includes(Buffer.from(report?'Decision note':'Evidence ID')));
  for(const note of notes)assert.equal(buffer.includes(Buffer.from(note)),report,'Private note in wrong export');
  return buffer;
 }
 await click('export','#summary');await indexOptions();
 assert.match(await modal(),/private decision notes/i);
 await option('report-xlsx','Download review report (Excel)');
 await option('report','Download review report (CSV)');
 assert.equal(downloads.length,0,'Opening export must not download any files');
 const index=await excel('xlsx','bundle-index',false);
 await excel('report-xlsx','bundle-review',true);
 assert(await l('#modal').isVisible());
 await click('close','#modal');
 await tab('index');
 const direct=l('#list').getByRole('button',{name:'Export index',exact:true});
 await direct.focus();await p.keyboard.press('Enter');await indexOptions();
 assert.equal(downloads.length,2,'Direct index export must also show findings first');
 assert.equal(await l('#modal [data-do="report"],#modal [data-do="report-xlsx"],#modal [data-do="pdf"]').count(),0);
 assert(index.equals(await excel('xlsx','direct-index',false)),'Both routes must save the same index');
 assert(!await l('#modal').isVisible());
 assert.equal(await state(),'Copy verified');
 await click('save','header');await verify(fixture);
 console.log('PASS XLSX downloads, warning gates, keyboard entry, private note separation and unchanged 1.2 project.');
}).catch(e=>{console.error(e);process.exitCode=1});
