const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const docs = [...Array.from({length:8},(_,i)=>'rotate'+(i+1)+'.jpg'),'cmyk.jpg','grey.jpg','rgb.jpg','png.png'].map((file,i) => ({
  type:file.split('.').pop(), name:file, title:i === 0 ? 'Заява про зміну тарифу та додаткові докази' : file, date:'2025-01-01',
  id:'E'+String(i+1).padStart(2,'0'), pages:1,
  base64:fs.readFileSync(path.join(__dirname,'audit-results','export-'+file)).toString('base64')
}));
async function main() {
  const browser = await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
  try {
    const page = await browser.newPage();
    await page.context().setOffline(true);
    const requests = [];
    page.on('request', r=>requests.push(r.url()));
    page.on('console',m=>console.log(m.text()));
    await page.addScriptTag({path:require.resolve('pdf-lib/dist/pdf-lib.min.js')});
    await page.addScriptTag({path:path.join(__dirname, '../export.js')});
    const pdf = await page.evaluate(async docs=>{
      for (const d of docs) d.bytes = Uint8Array.from(atob(d.base64), n=>n.charCodeAt(0));
      const assembled = await FolioPDF.build({name:'Справа щодо тарифу на послуги',docs});
      const result = await PDFLib.PDFDocument.load(assembled);
      if (result.getPageCount() !== 13) throw new Error('Unexpected page count');
      return btoa(Array.from(assembled,x=>String.fromCharCode(x)).join(''));
    },docs);
    assert.equal(requests.length,0);
    fs.writeFileSync(path.join(__dirname, 'audit-results','export-browser.pdf'),Buffer.from(pdf,'base64'));
    console.log('PASS',browser.version(),'PDF generated entirely offline',pdf.length);
  } finally { await browser.close(); }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
