// Use the same Python interpreter as the rest of the regression suite.
'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');
execFileSync(process.env.PYTHON || 'python', [path.join(__dirname, 'fixtures.py')], { stdio: 'inherit' });
