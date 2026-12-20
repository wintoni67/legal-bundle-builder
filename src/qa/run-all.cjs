// Run serially: export checks consume the artefacts from the browser steps.
'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '../..'));

require('./fixtures.cjs');
const node = process.execPath;
const python = process.env.PYTHON || 'python';
const steps = [
  [node, 'src/build.cjs', '--check'],
  [python, 'src/qa/audit-inputs.py'],
  [node, 'src/qa/validation-unit.cjs'],
  [node, 'src/qa/xlsx-unit.cjs'],
  [node, 'src/qa/xlsx-browser.cjs'],
  [node, 'src/qa/export-smoke.cjs'],
  [python, 'src/qa/colour.py'],
  [node, 'src/qa/colour-browser.cjs'],
  [node, 'src/e2e.cjs'],
  [node, 'src/static.cjs'],
  [node, 'src/qa/preview-zoom.cjs'],
  [node, 'src/qa/complaint-preview.cjs'],
  [node, 'src/qa/review-regression.cjs'],
  [node, 'src/qa/legal-citations.cjs'],
  [node, 'src/qa/patch-browser.cjs'],
  [python, 'src/qa/patch-outputs.py'],
  [node, 'src/qa/reliability.cjs'],
  [node, 'src/qa/validation-browser.cjs'],
  [python, 'src/qa/validation-csv.py'],
  [node, 'src/qa/pdf-regression.cjs'],
  [python, 'src/qa/verify.py', 'src/qa/assembled.pdf'],
  [python, 'src/qa/csv-check.py', 'src/qa/assembled.pdf', 'src/qa/assembled.csv', 'src/qa/batch'],
  [python, 'src/qa/csv-check.py', 'src/qa/demo.pdf', 'src/qa/demo.csv', 'src/fixtures'],
  [python, 'src/qa/csv-check.py', 'src/qa/sample.pdf', 'src/qa/sample.csv', 'src/fixtures'],
  [python, 'src/qa/csv-check.py', 'src/qa/edges-out.pdf', 'src/qa/edges-out.csv'],
  [python, 'src/qa/csv-check.py', 'src/qa/audit-results/scans.pdf', 'src/qa/audit-results/scans.csv', 'src/qa/audit-data'],
  [python, 'src/qa/visual-verify.py'],
  [node, 'src/qa/release-unit.cjs'],
  [node, 'src/qa/release-browser.cjs'],
  [node, 'src/qa/release-reviews.cjs'],
  [node, 'src/qa/release-integrity.cjs'],
  [node, 'src/qa/release-usability.cjs'],
  [python, 'src/qa/release-verify.py'],
  [node, 'src/qa/release-limits.cjs'],
  [node, 'src/qa/maintenance-unit.cjs'],
  [node, 'src/qa/maintenance-browser.cjs'],
  [node, 'src/qa/maintenance-layout.cjs'],
  [node, 'src/qa/maintenance-forms.cjs'],
  [python, 'src/qa/maintenance-verify.py'],
  [node, 'src/qa/capacity.cjs']
];

console.log('Folio QA | Browser channel ' + (process.env.CHANNEL || 'chrome'));
for (const [index, [program, ...args]] of steps.entries()) {
  const label = program === node ? 'node' : 'python';
  console.log('\n[' + (index + 1) + '/' + steps.length + '] ' + label + ' ' + args.join(' '));
  execFileSync(program, args, { stdio: 'inherit' });
}
console.log('\nPASS · ' + steps.length + ' steps completed');
