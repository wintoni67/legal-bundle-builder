// F04. Run without arguments against the release, or --reproduce <1.1 HTML path>.
const {chromium}=require('playwright');
const {PDFDocument}=require('pdf-lib');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const args=process.argv.slice(2);
const baseline=args.includes('--reproduce');
const file=args.find(arg=>arg!=='--reproduce');
if(baseline&&!file)throw Error('Supply the unmodified 1.1 HTML file after --reproduce.');
const html=file?path.resolve(file):path.resolve(__dirname,'../../index.html');
const channel=process.env.CHANNEL||'chrome';
async function fixture(name,text){
 const pdf=await PDFDocument.create();
 pdf.addPage().drawText(text,{x:28,y:740,size:10,lineHeight:16});
 return {name:name+'.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())};
}
async function run(){
 const browser=await chromium.launch({channel});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(!/^(file|data|blob|edge|chrome):/.test(req.url()))errors.push(req.url())});
  const L=selector=>page.locator(selector);
  const tab=name=>L('#tabs [data-do='+name+']').click();
  const importFiles=async files=>{
   await L('#picker').setInputFiles(files);
   await L('#busy').waitFor({state:'hidden'});
   await L('#paper canvas').waitFor();
   await tab('validation');
  };
  const findings=L('#list .finding');
  const identify=async id=>{
   await tab('index');
   await L('.indexRow.line').first().locator('[data-do=edit]').first().click();
   await L('#modal input[name=id]').fill(id);
   await L('#modal [type=submit]').click();
   assert.match(await L('#modal').innerText(),/Check citation changes/);
   await L('#modal [data-do=confirm-id]').click();
   await tab('validation');
  };
  console.log('Offline',channel,browser.version());
  await page.goto(pathToFileURL(html).href);
  await L('#paper canvas').waitFor();
  await L('[data-do=bundles]').click();
  await L('#popover [data-do=new]').click();
  await L('#modal input[name=name]').fill('Fictional citation review');
  await L('#modal [type=submit]').click();
  const first='Date: 15 November 2024. See North v West [2024] EWCA Civ 123 at [17].';
  await importFiles([await fixture('North v West',first)]);
  const observed=await L('#list').innerText();
  if(baseline){
   assert.equal(await findings.count(),1);
   assert.match(observed,/2024, 17 do not match any evidence ID/);
   assert.deepEqual(errors,[]);
   console.log('REPRODUCED F04: '+await findings.locator('p').innerText());
   return;
  }
  assert.equal(await findings.count(),0,observed);
  await tab('index');
  assert.match(await L('.indexRow.line .date').innerText(),/15 Nov 2024/);
  console.log('PASS searchable North v West citation ignored, document date retained.');
  await importFiles([
   await fixture('More citations','Date: 12 March 2025. [2023] UKSC 42 at [7]–[9].\n[2022] EWHC 31 (Admin) at [23]. Paragraphs [6] and [24].'),
   await fixture('Exhibits','Date: 14 March 2025. [2024] EWCA Crim 7 at [16]. See E09, EV-12 and [AB-23].'),
   await fixture('Numeric entry','Date: 16 March 2025. See [17].')
  ]);
  assert.equal(await findings.count(),2,await L('#list').innerText());
  const named=findings.filter({hasText:'Exhibits'}).locator('p');
  const numeric=findings.filter({hasText:'Numeric entry'}).locator('p');
  const message=await named.innerText();
  for(const id of ['E09','EV-12','AB-23'])assert(message.includes(id),message);
  assert.doesNotMatch(message,/2024|\b16\b/);
  assert.match(await numeric.innerText(),/17/);
  assert.match(await numeric.innerText(),/may|could|might|can also/i);
  console.log('PASS contextual paragraphs and ranges, missing alphanumeric IDs and ambiguous numeric warning.');
  await identify('17');
  assert.equal(await findings.count(),1,await L('#list').innerText());
  assert.equal(await named.count(),1);
  await identify('18');
  assert.equal(await numeric.count(),1,'Renaming a configured numeric ID must expose the unmatched reference again.');
  assert.deepEqual(errors,[]);
  console.log('PASS numeric evidence ID assigned, matched and renamed. No external requests or page errors.');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
