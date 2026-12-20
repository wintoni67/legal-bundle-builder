const assert = require('node:assert/strict'), fs = require('node:fs');
process.chdir(__dirname);
fs.mkdirSync('audit-results',{recursive:true});
global.window = global;
global.PDFLib = require('pdf-lib');
require('../demo.js');
require('../export.js');
const {PDFDocument,PDFName,PDFArray} = PDFLib;
async function main() {
  const docs = [];
  for (const {base64, ...d} of DEMO.docs) {
    d.bytes = new Uint8Array(Buffer.from(base64, 'base64'));
    d.type = d.name.split('.').pop();
    d.pages = d.type === 'pdf' ? (await PDFDocument.load(d.bytes)).getPageCount() : 1;
    docs.push(d);
  }
  const bundle = {name: DEMO.name, docs};
  const out = await FolioPDF.build(bundle);
  fs.writeFileSync('audit-results/export-smoke.pdf', out);
  const test = await PDFDocument.load(out);
  assert.equal(test.getPageCount(),12);
  for (let i=0; i<docs.length; i++) {
    assert.equal(Buffer.from(docs[i].bytes).toString('base64'), DEMO.docs[i].base64);
  }
  const long = {name:'W'.repeat(90), docs:docs.map((d,i) => ({
    ...d, id:'W'.repeat(14)+String(i+10), title:i%2 ? 'W'.repeat(110) : ('A long title with interesting metadata. '.repeat(4)).slice(0,110)
  }))};
  long.docs[0].date = '';
  fs.writeFileSync('audit-results/export-long.pdf', await FolioPDF.build(long));
  const edge = file => new Uint8Array(fs.readFileSync('edges/' + file + '.pdf'));
  const forms = await PDFDocument.load(edge('acknowledgement'));
  const links = await PDFDocument.load(edge('external-link'));
  assert.equal(FolioPDF.needsRaster(forms, 0), true);
  assert.equal(FolioPDF.needsRaster(links, 0), false);
  const target = {name:'Test links', docs:[{...docs[0], bytes:edge('external-link')}]};
  const pdf = await FolioPDF.build(target);
  fs.writeFileSync('audit-results/export-links.pdf', pdf);
  const safe = await PDFDocument.load(pdf);
  const entries = safe.getPage(1).node.Annots();
  assert.equal(entries.size(), 1);
  assert.equal(entries.lookup(0).has(PDFName.of('Dest')), true);
  assert.equal(entries.lookup(0).has(PDFName.of('A')), false);
  await assert.rejects(()=>FolioPDF.build({name:'Empty', docs:[]}), /Add a document/);
  await assert.rejects(()=>FolioPDF.build({name:'Test',docs:[{...docs[0],pages:3}]}),/page count changed/);
  await assert.rejects(()=>FolioPDF.build({name:'Test',docs:[{...docs[0],id:''}]}),/Check document/);
  await assert.rejects(()=>FolioPDF.build({name:'Test',docs:[{...docs[0],bytes:edge('encrypted')}]}),/encrypt/);
}
main().then(()=>console.log('PASS export component, original byte checks, link stripping, four error paths')).catch(e => {console.error(e); process.exitCode = 1;});
