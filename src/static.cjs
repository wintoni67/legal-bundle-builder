// All browser traffic is intercepted. No DNS or network connection to a host.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
process.chdir(__dirname);
const html=path.resolve(process.argv[2]||'../index.html');
const root='https://folio.example.invalid/';
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'});
 try{
  const ctx=await b.newContext({viewport:{width:1280,height:800}});
  const attempts=[],logs=[];
  await ctx.route('**/*',async route=>{
   const url=route.request().url();
   if(url===root&&route.request().isNavigationRequest())return route.fulfill({path:html,contentType:'text/html; charset=UTF-8'});
   attempts.push(url);await route.abort();
  });
  const p=await ctx.newPage();p.setDefaultTimeout(12000);
  p.on('console',m=>{if(m.type()==='error')logs.push(m.text())});
  p.on('pageerror',e=>logs.push(e.message));
  p.on('websocket',r=>attempts.push(r.url()));
  await p.goto(root);await p.waitForSelector('#paper canvas');
  await p.locator('#picker').setInputFiles(['qa/edges/external-link.pdf','qa/edges/acknowledgement.pdf','fixtures/E05.png']);
  await p.locator('#modal input[name=name]').fill('Private <b>test</b>');await p.locator('#modal [type=submit]').click();
  await p.waitForSelector('#busy',{state:'hidden'});await p.waitForSelector('#paper canvas');
  assert.equal(await p.locator('h1').innerText(),'Private <b>test</b>');
  assert.equal(await p.locator('.line').count(),3);
  await p.locator('[data-do=export]').click();
  const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('[data-do=pdf]').click()]);
  assert.equal(await dl.failure(),null);
  assert.deepEqual(await p.evaluate(async()=>[localStorage.length,sessionStorage.length,(await indexedDB.databases()).length,document.cookie.length]),[0,0,0,0]);
  assert.deepEqual(attempts,[]);assert.deepEqual(logs,[]);
  console.log('PASS simulated static hosting, PDF with external URI, form PDF and PNG. No outbound attempts, console errors, web storage, cookies or IndexedDB databases.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
