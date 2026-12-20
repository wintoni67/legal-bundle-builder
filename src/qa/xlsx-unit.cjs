// Run with node src/qa/xlsx-unit.cjs. No browser, network or user files.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

globalThis.window = globalThis;
for (const name of ['validation.js', 'xlsx.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), { filename: name });
}
// Exercise the actual export modules with a deterministic multi-page contents plan.
globalThis.FolioPDF = { plan({ docs }) {
  const tocPages = Math.ceil(docs.length / 14);
  let total = tocPages;
  const rows = docs.map(({ pages }) => {
    const start = total + 1, end = total += pages;
    return { start, end, range: start === end ? String(start) : start + '–' + end };
  });
  return { rows, tocPages, total };
} };

const doc = i => ({
  key: 'k' + i, id: 'A' + i, title: 'Record ' + i, name: 'Record_' + i + '.pdf',
  date: '2024-02-29', description: '', sha: String(i).padStart(64, '0'),
  type: 'pdf', textPages: 1, pages: 1, refs: [], reviews: []
});
const docs = Array.from({ length: 15 }, (_, i) => doc(i + 1));
Object.assign(docs[0], {
  id: '0007', title: '=SUM(2,3)', name: '+Рахунок, £12.png', type: 'png',
  description: 'Текст «А & Б», "£12"\n<line> _x0041_',
  reviews: [{ target: '', checked: true, note: '=1+2\nPRIVATE_391' }]
});
Object.assign(docs[1], {
  title: '+123', description: '  @text', pages: 3, textPages: 3, refs: ['X88', 'X89'],
  reviews: [{ target: 'X89', checked: false, note: 'PRIVATE_842, "follow up"' }]
});
docs[2].title = '-123';
docs[3].title = '@literal';
docs[4].title = '\u200b＝SUM(1,2)';
['1900-01-01', '1900-02-28', '1900-03-01', '1899-12-31', '1900-02-29', ''].forEach(
  (date, i) => { docs[i + 2].date = date; }
);

async function pair(items, report) {
  const bundle = { name: 'Fictional case', docs: items };
  const findings = FolioChecks.check(items);
  const before = JSON.stringify(bundle);
  const csv = report ? await FolioChecks.reviewCSV(bundle, findings).text() : FolioChecks.csv(bundle);
  const file = await FolioExcel.build(bundle, report, findings);
  assert(file instanceof Blob);
  assert.equal(file.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.equal(JSON.stringify(bundle), before, 'Export must not mutate the project');
  return { csv, report, xlsx: Buffer.from(await file.arrayBuffer()).toString('base64') };
}

(async () => {
  // An invalid field must stop the export rather than silently lose text.
  const oversized = { ...doc(9), description: 'a'.repeat(32768) };
  await assert.rejects(FolioExcel.build({ docs: [oversized] }), /CSV/);
  // One finding can yield many rows. Cross both the byte-chunk and yield boundaries.
  const many = doc(10);
  many.refs = Array.from({ length: 2050 }, (_, i) => 'X' + String(i).padStart(4, '0'));
  many.reviews = many.refs.slice(0, 2000).map(target => ({
    target, checked: false, note: 'Follow up ' + target
  }));
  const cases = [
    await pair(docs, false), await pair(docs, true), await pair([doc(1)], true),
    await pair([...docs].reverse(), false), await pair([many], true)
  ];
  // Pipe the bytes directly to an independent ZIP/XML reader. Leave no fixtures on disk.
  execFileSync(process.env.PYTHON || 'python', [path.join(__dirname, 'xlsx-verify.py')], {
    input: JSON.stringify(cases), stdio: ['pipe', 'inherit', 'inherit']
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
