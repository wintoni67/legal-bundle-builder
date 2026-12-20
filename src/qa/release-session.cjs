// Private file:// browser harness. Every upload comes from a local fixture or PDF created in memory.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const channel=process.env.CHANNEL||'chrome';
const arg=process.argv.indexOf('--baseline'),old=arg!==-1;
const priorArg=process.argv.indexOf('--prior12'),prior12=priorArg!==-1;
const html=path.resolve(prior12?process.argv[priorArg+1]:old?process.argv[arg+1]:path.join(__dirname,'../../index.html'));
const out=path.join(__dirname,'release-'+channel+(prior12?'-prior12':old?'-baseline':'')+'-results');
const hash=data=>createHash('sha256').update(data).digest('hex');
const file=(name,buffer)=>({name,buffer,mimeType:name.endsWith('.pdf')?'application/pdf':'application/octet-stream'});
async function pdf(name,...texts){
 const doc=await PDFDocument.create();
 for(const text of texts)doc.addPage().drawText(text,{x:36,y:775,size:10,lineHeight:15});
 return file(name,Buffer.from(await doc.save()));
}
async function session(fn){
 fs.mkdirSync(out,{recursive:true});
 const digest=hash(fs.readFileSync(html));
 if(prior12)assert.equal(digest,'ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81');
 if(old)assert.equal(digest,'465af5bd88fa991ecca899ecaef551151befbb7b98e141a584a68771da56129b');
 const browser=await chromium.launch({channel,ignoreDefaultArgs:['--hide-scrollbars']});
 try{
  const ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1600,height:1000},deviceScaleFactor:1,locale:'en-GB'});
  const errors=[],downloads=[];
  ctx.on('request',r=>{if(!/^(file|blob|data|edge|chrome):/.test(r.url()))errors.push(r.url())});
  const p=await ctx.newPage();
  p.on('websocket',s=>errors.push(s.url()));p.on('pageerror',e=>errors.push(e.message));
  p.on('download',d=>downloads.push(d.suggestedFilename()));
  p.setDefaultTimeout(10000);
  const l=s=>p.locator(s),click=(a,base='')=>l(base+' [data-do="'+a+'"]').first().click();
  const tab=a=>click(a,'#tabs'),submit=()=>l('#modal [type=submit]').click();
  const modal=()=>l('#modal').innerText(),state=()=>l('#saveState').textContent();
  const ids=()=>l('.docRow.line b').allTextContents();
  const row=id=>l('.docRow.line').filter({has:p.locator('b').filter({hasText:new RegExp('^'+id+'$')})});
  const finding=(id,title='')=>l('.finding').filter({hasText:id+' · '}).filter({hasText:title});
  const idle=()=>l('#busy').waitFor({state:'hidden',timeout:90000});
  async function rendered(title){
   await idle();
   await p.waitForFunction(t=>{
    const c=document.querySelector('#paper canvas');
    return c?.painted&&c.original?.width&&(!t||c.getAttribute('aria-label')===t);
   },title);
  }
  async function menu(a){
   await click('bundles','header');await click(a,'#popover');
   if(await l('#modal [data-do=discard]').isVisible())await click('discard','#modal');
  }
  const demo=async()=>{await menu('demo');await rendered('Broadband promotion, page 1')};
  async function fresh(name='Private review tests'){
   await menu('new');await l('#modal input[name=name]').fill(name);await submit();
   assert.deepEqual(await ids(),[]);
  }
  async function add(files){await l('#picker').setInputFiles(files);await idle()}
  const select=async id=>{await row(id).locator('.docTitle').click();await rendered()};
  async function edit(id,changes){
   await select(id);await click('edit','#previewHead');
   for(const [key,value] of Object.entries(changes))await l('#modal [name='+key+']').fill(value);
   await submit();
  }
  async function download(action,filename,base='#modal'){
   const [d]=await Promise.all([p.waitForEvent('download',{timeout:90000}),click(action,base)]);
   await idle();assert.equal(await d.failure(),null);
   const dst=path.join(out,filename);await d.saveAs(dst);
   const data=fs.readFileSync(dst);assert(data.equals(fs.readFileSync(await d.path())));
   return file(filename,data);
  }
  async function verify(f,match=true){
   await l('#verifyFile').setInputFiles(f);await idle();
   if(match){assert.equal(await state(),'Copy verified',await l('#modal').isVisible()?await modal():'Verification failed');assert(!await l('#modal').isVisible())}
   else {assert.notEqual(await state(),'Copy verified');assert(await l('#formError').isVisible())}
  }
  async function save(tag){
   await click('save','header');const f=await download('download-project',tag+'.folio');await verify(f);return f;
  }
  async function open(f){
   const [pick]=await Promise.all([p.waitForEvent('filechooser'),menu('open')]);
   await pick.setFiles(f);await idle();
  }
  async function snapshot(name){
   if(await l('#toast').isVisible()&&!await l('#modal').isVisible())await click('hide-toast','#toast');
   await p.mouse.move(2,2);await p.waitForTimeout(200);
   await p.screenshot({path:path.join(out,name+'.png')});
  }
  await p.goto(pathToFileURL(html).href);await rendered('Broadband promotion, page 1');
  assert.equal(await p.evaluate(()=>navigator.onLine),false);
  console.log('Offline',channel,browser.version(),await p.title(),digest);
  await fn({fs,path,out,p,l,click,tab,submit,modal,state,ids,row,finding,idle,rendered,menu,demo,fresh,add,select,edit,download,downloads,verify,save,open,snapshot});
  assert.deepEqual(errors,[]);
  console.log('PASS No observed external requests, WebSocket connections or uncaught page errors.');
 }finally{await browser.close()}
}
module.exports={session,channel,old,prior12,assert,hash,pdf,file};
