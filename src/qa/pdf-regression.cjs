// Usage from package root: node src/qa/pdf-regression.cjs [path/to/index.html]
// Requires Python dependencies in requirements.txt plus Poppler's pdftoppm.
const {chromium} = require('playwright');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = process.argv[2] || path.resolve(__dirname,'../../index.html');
const tmp = fs.mkdtempSync(path.join(process.env.FOLIO_QA_TMP || os.tmpdir(),'folio-pdf-'));
function cases(op) {
  execFileSync(process.env.PYTHON || 'python', [path.resolve(__dirname,'pdf-cases.py'), op, tmp], {stdio:'inherit'});
}
(async()=>{
  console.log('Synthetic fixtures and output:',tmp);
  cases('generate');
  const docs = fs.readdirSync(tmp).filter(file => /^\d/.test(file)).sort().map(file => path.resolve(tmp,file));
  const browser = await chromium.launch({channel:process.env.CHANNEL||'chrome'});
  try {
    const page = await browser.newPage({offline:true,acceptDownloads:true});
    const unexpected=[];
    page.on('request', r => {if (/^https?:/i.test(r.url())) unexpected.push('HTTP request')});
    page.on('pageerror', error => unexpected.push(error.message));
    page.setDefaultTimeout(15000);
    await page.goto(pathToFileURL(path.resolve(html)).href);
    const click = a => page.locator('[data-do="'+a+'"]').first().click();
    const ready = async()=>{
      await page.waitForSelector('#busy',{state:'hidden'});
      await page.waitForSelector('#paper canvas');
    };
    await ready();
    await click('bundles');await click('new');
    await page.locator('input[name=name]').fill('Synthetic evidence - mixed media');
    await page.locator('#modal [type=submit]').click();
    await page.locator('#picker').setInputFiles(docs);
    await ready();
    assert.equal(await page.locator('#list .line').count(),15);
    await click('export');
    for(const ext of ['csv','pdf']){
      const [d] = await Promise.all([page.waitForEvent('download'),page.locator('#modal [data-do="'+ext+'"]').click()]);
      await d.saveAs(path.resolve(tmp,'export.'+ext));
      assert.equal(await d.failure(),null);
    }
    cases('verify');
    // Reopen the exported PDF in Folio and check the clipped-page regression
    // in the actual browser canvas as well as the independent Poppler render.
    await page.locator('#picker').setInputFiles(path.resolve(tmp,'export.pdf'));
    await ready();
    for(let n=2;n<=4;n++) {
      await click('next');
      await page.waitForSelector('#paper canvas[aria-label$="page '+n+'"]');
      if(n===2)continue;
      const darkPixels=await page.locator('#paper canvas').evaluate(canvas=>{
        const {width:w,height:h}=canvas;
        const area=canvas.getContext('2d').getImageData(w*.81,h*.963,w*.15,h*.025);
        return area.data.filter((v,i)=>i%4===0&&v<210).length;
      });
      assert(darkPixels>6,'Footer invisible in reopened PDF at page '+n);
    }
    // Above the canvas encoder's maximum side the input must be rejected.
    await page.locator('#picker').setInputFiles(['wide-65535.png','tall.png','wide-65536.png'].map(f=>path.join(tmp,f)));
    await page.waitForSelector('#modal[open]');
    assert.match(await page.locator('#modal').innerText(),/65,535/);
    await page.locator('#modal [data-do=close]').first().click();
    assert.equal(await page.locator('#list .line').count(),18);
    for(const title of ['wide-65535','tall']) {
      await page.locator('.docTitle').filter({hasText:title}).first().click();
      const preview=page.locator('#paper canvas[aria-label^="'+title+'"]');
      await preview.waitFor({state:'attached'});
      const sizes=await preview.evaluate(c=>[c.width,c.height,c.clientWidth,c.clientHeight]);
      assert(sizes.every(n=>n>0),'Zero size preview for '+title+' '+sizes);
    }
    await click('export');
    const [wide] = await Promise.all([page.waitForEvent('download'),page.locator('#modal [data-do=pdf]').click()]);
    await wide.saveAs(path.resolve(tmp,'extremes.pdf'));
    cases('wide');
    assert.deepEqual(unexpected,[]);
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
