const {chromium}=require('playwright'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
process.chdir(__dirname);
const py=op=>execFileSync(process.env.PYTHON||'python',['capacity.py',op],{stdio:'inherit'});
const out='capacity-results',html=pathToFileURL(path.resolve('../../index.html')).href;
(async()=>{
 py('generate');
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'});
 const p=await b.newPage({offline:true,acceptDownloads:true});
 const failures=[];
 p.on('pageerror',e=>failures.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())});
 p.setDefaultTimeout(180000);
 const l=s=>p.locator(s),click=a=>l('[data-do="'+a+'"]').first().click();
 const ready=()=>l('#busy').waitFor({state:'hidden'});
 const download=async(a,ext)=>{
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:180000}),click(a)]);
  await dl.saveAs(out+'/limit.'+ext);assert.equal(await dl.failure(),null);await ready();
 };
 try{
  await p.goto(html);await ready();await l('#paper canvas').waitFor();
  await click('bundles');await click('new');await l('input[name=name]').fill('Synthetic record series');
  await l('#modal [type=submit]').click();
  const inputs=fs.readdirSync(out+'/inputs').sort().map(name=>path.resolve(out,'inputs',name));
  await l('#picker').setInputFiles(inputs);await ready();
  assert.match(await l('#modal').innerText(),/500 added · 1 skipped/);
  assert.match(await l('#modal').innerText(),/500 files/);
  await l('#modal [data-do=close]').first().click();
  assert.equal(await l('.docTitle').count(),500);
  assert.match(await l('.stats').innerText(),/2036 pages/);
  console.log('PASS 500 accepted, 501st rejected. Building large outputs…');
  await click('save');await download('download-project','folio');
  await l('#verifyFile').setInputFiles(out+'/limit.folio');await ready();
  assert.equal(await l('#saveState').innerText(),'Copy verified');
  await click('bundles');await click('demo');await ready();
  await l('#opener').setInputFiles(out+'/limit.folio');await ready();
  assert.equal(await l('.docTitle').count(),500);
  console.log('PASS large download, verification and reopen, including a title ending on a truncation space');
  await click('export');await download('csv','csv');await download('pdf','pdf');
  assert.deepEqual(failures,[]);
 }catch(e){console.error((await l('body').innerText()).slice(-600));throw e}
 finally{await b.close()}
 py('check');
})().catch(e=>{console.error(e);process.exitCode=1})
