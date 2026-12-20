// Observations against an unmodified Folio 1.0 release. Explicit baseline path required.
const {chromium}=require('playwright'), path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
if(!process.argv[2])throw Error('Supply the path to the unmodified Folio 1.0 HTML file.');
const base=pathToFileURL(path.resolve(process.argv[2])).href;
process.chdir(__dirname);
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'});
 try{
  const p=await b.newPage({offline:true});
  p.setDefaultTimeout(8000);
  const l=s=>p.locator(s),click=a=>l('[data-do="'+a+'"]').first().click(),wait=()=>l('#busy').waitFor({state:'hidden'});
  const guarded=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  await p.goto(base);await l('#paper canvas').waitFor();
  console.log('1.0',b.version(),'E05 status',await l('.docRow.line .status').nth(4).getAttribute('title'));
  await l('#search').fill('March bill');
  console.log('Filtered list',await l('#list b').allTextContents(),'preview',await l('canvas').getAttribute('aria-label'));
  await click('reset');
  await click('expand');
  console.log('Background save still keyboard accessible in full preview',await l('header [data-do=save]').evaluate(el=>!el.closest('[inert]')&&el.tabIndex>=0));
  await p.keyboard.press('Escape');
  await click('edit');await l('input[name=title]').fill('UNCOMMITTED');
  console.log('Protects draft fields on exit?',await guarded());
  await p.keyboard.press('Escape');console.log('Uncommitted edit survives Escape?',await l('dialog#modal').isVisible());
  await click('edit');await l('input[name=title]').fill('REVISED');await l('#modal [type=submit]').click();
  console.log('Exit guard after edit',await guarded());
  await p.evaluate(()=>{const orig=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){HTMLAnchorElement.prototype.click=orig;/* simulate blocked download */}});
  await click('save');
  console.log('Blocked download message',await l('#toast').innerText(),'exit guard',await guarded());
  const [d]=await Promise.all([p.waitForEvent('download'),click('save')]);
  const bytes=fs.readFileSync(await d.path());
  const at=bytes.indexOf('REVISED'); if(at<0)throw Error('missing updated title');
  bytes.write('DAMAGED',at);
  await l('#opener').setInputFiles({name:'damaged.folio',mimeType:'application/octet-stream',buffer:bytes});
  await wait();console.log('Header corruption accepted?',(await l('.docTitle').first().innerText()).includes('DAMAGED'));
  await click('bundles');await click('new');await l('input[name=name]').fill('Synthetic');await l('#modal [type=submit]').click();
  await l('#picker').setInputFiles(['scan 2025-06-02.pdf','mixed 2025-06-02.pdf','sparse 2025-06-02.pdf','2025-06-02.jpg','truncated.jpg','truncated.pdf','truncated.png','oversize.png'].map(n=>'audit-data/'+n));
  await wait();
  if(await l('#modal').isVisible()){console.log('Rejections',await l('#modal').innerText());await l('#modal [data-do=close]').first().click()}
  console.log('Files accepted, status',await l('.docRow.line').evaluateAll(r=>r.map(el=>[el.querySelector('.docTitle').title,el.querySelector('.status').title])));
  await p.setViewportSize({width:390,height:844});await click('index');
  console.log('Index dates visible at phone width?',await l('.date').first().isVisible());
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
