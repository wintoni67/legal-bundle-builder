// Real scrollbars are essential. Playwright hides them by default in headless mode.
// To reproduce: node src/qa/preview-zoom.cjs path/to/old.html --reproduce
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const channel=process.env.CHANNEL||'chrome';
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../../index.html'))).href;
const baseline=process.argv.includes('--reproduce');
const previousRedraw=process.argv.includes('--reproduce-redraw');
async function exercise(factor){
 const tmp=fs.realpathSync(os.tmpdir()),profile=fs.mkdtempSync(path.join(tmp,'folio-preview-'));
 let ctx;
 try{
  // Only this disposable profile gets a default page zoom, never the user's.
  fs.mkdirSync(path.join(profile,'Default'));
  fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({
   partition:{default_zoom_level:{x:Math.log(factor)/Math.log(1.2)}}
  }));
  const size=(w,h)=>({width:Math.round(w*factor),height:Math.round(h*factor)});
  ctx=await chromium.launchPersistentContext(profile,{
   channel,offline:true,viewport:size(1650,900),ignoreDefaultArgs:['--hide-scrollbars'],
   args:['--force-device-scale-factor=1','--disable-features=OverlayScrollbar']
  });
  const p=ctx.pages()[0]||await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('websocket',w=>errors.push(w.url()));
  await p.addInitScript(()=>{
   window.loopWarnings=0;
   window.addEventListener('error',ev=>{if(/ResizeObserver/.test(ev.message))window.loopWarnings++});
  });
  const click=a=>p.locator('[data-do="'+a+'"]').first().click();
  const canvas=p.locator('#paper canvas');
  const read=async (count=16)=>p.evaluate(async n=>{
   const rows=[];
   for(let i=0;i<n+4;i++){
    await new Promise(r=>requestAnimationFrame(r));
    const v=document.querySelector('#paper'),c=v.querySelector('canvas');
    if(i>=4)rows.push([c.offsetWidth,c.offsetHeight,v.clientWidth,v.clientHeight,v.scrollWidth-v.clientWidth,v.scrollHeight-v.clientHeight,v.scrollLeft,v.scrollTop]);
   }
   return rows;
  },count);
  const stable=rows=>{
   assert.equal(new Set(rows.map(r=>JSON.stringify(r))).size,1,'Alternating geometry '+JSON.stringify(rows.slice(0,4)));
   assert(rows[0][0]>0&&rows[0][1]>0);
   return rows[0];
  };
  await p.goto(url);await canvas.waitFor();
  const env=await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]);
  assert.deepEqual(env,[1650,900,factor],'Browser zoom preference was not applied');
  const fit=stable(await read());
  assert.equal(fit[4]+fit[5],0,'Fit must show entire page');
  await click('plus');await click('plus');
  assert.equal(await p.locator('[data-do=fit]').innerText(),'150%');
  // Enter the scrollbar threshold from the narrower layout after rendering.
  await p.waitForTimeout(300);
  await p.setViewportSize(size(1630,900));await read(8);
  await p.setViewportSize(size(1650,900));
  const frames=await read(48);
  const toggles=frames.filter((r,i)=>i&&(r[4]>0)!==(frames[i-1][4]>0)).length;
  const states=[...new Set(frames.map(r=>r[0]+'x'+r[1]+' scrollX='+r[4]))];
  console.log(channel,'browser zoom',factor*100+'%','Folio 150% |',states.join(' / '),'|',toggles,'changes in 48 frames');
  assert(await p.locator('#paper').evaluate(e=>e.offsetWidth>e.clientWidth),'Native scrollbar must take space');
  if(baseline){assert(toggles>=12,'Could not reproduce a sustained loop');return}
  const first=stable(frames);
  assert(first[4]>0&&first[5]>0);
  await p.locator('#paper').evaluate(e=>{e.scrollTop=(e.scrollHeight-e.clientHeight)*.55;e.scrollLeft=e.scrollWidth});
  await click('plus');
  const bigger=stable(await read());
  assert(Math.abs(bigger[7]/bigger[5]-.55)<.02,'Scroll fraction lost during zoom');
  assert(Math.abs(bigger[6]-bigger[4])<=1,'Scrolled edge lost');
  await click('minus');stable(await read());
  for(const w of [1630,1670,1650]){
   await p.setViewportSize(size(w,900));
   stable(await read());
  }
  await click('expand');stable(await read());
  await p.keyboard.press('Escape');stable(await read());
  await click('fit');const reset=stable(await read());
  assert.equal(reset[4]+reset[5],0);
  // A failed optional redraw must preserve the current, lower-resolution preview.
  await p.locator('.line .docTitle').nth(1).click();await canvas.waitFor();
  await p.evaluate(()=>{
   window.savedCanvas=document.querySelector('#paper canvas');
   window.renderFailed=false;
   const render=Kit.renderPage;
   // Gate the successful retry to measure immediately before and after
   // replacement. Fast machines otherwise miss a one-pixel layout change.
   const gate=new Promise(resolve=>window.allowRefresh=resolve);
   Kit.renderPage=async(...args)=>{
    if(!window.renderFailed){window.renderFailed=true;throw Error('Injected redraw failure')}
    Kit.renderPage=render;
    const src=await render(...args);
    window.refreshReady=true;await gate;
    window.refreshed=src;return src;
   };
  });
  await click('plus');
  await p.waitForFunction(()=>window.renderFailed,null,{timeout:4000});
  await click('expand');
  await p.waitForFunction(()=>window.refreshReady);
  assert(await p.evaluate(()=>window.savedCanvas===document.querySelector('#paper canvas')));
  const held=stable(await read());
  await p.evaluate(()=>window.allowRefresh());
  await p.waitForFunction(()=>window.refreshed&&window.refreshed===document.querySelector('#paper canvas').original);
  assert(await p.evaluate(()=>window.savedCanvas===document.querySelector('#paper canvas')));
  const replaced=stable(await read());
  console.log(channel,'browser zoom',factor*100+'%','redraw before',held.join(','),'after',replaced.join(','));
  if(previousRedraw&&factor===1.5)assert.notDeepEqual(replaced,held,'Old redraw defect not reproduced');
  else assert.deepEqual(replaced,held,'Resolution change moved the preview');
  await p.keyboard.press('Escape');
  await p.locator('.line .docTitle').nth(4).click();await canvas.waitFor();
  assert.match(await p.locator('#reviewNotice').innerText(),/manual review/i);
  await click('plus');await click('plus');stable(await read());
  await p.locator('.line .docTitle').nth(1).click();await canvas.waitFor();
  assert.match(await canvas.getAttribute('aria-label'),/^Order confirmation,/);
  assert.equal(await p.locator('[data-do=fit]').innerText(),'100%');
  assert.equal(await p.evaluate(()=>window.loopWarnings),0);
  assert.deepEqual(errors,[]);
 }finally{
  if(ctx)await ctx.close();
  if(path.dirname(profile)===tmp&&path.basename(profile).startsWith('folio-preview-')&&fs.realpathSync(profile)===profile)
   fs.rmSync(profile,{recursive:true,force:true,maxRetries:4});
 }
}
(async()=>{for(const factor of [1,1.5])await exercise(factor)})().catch(e=>{console.error(e);process.exitCode=1});
