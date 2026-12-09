// Loads the default routes and climb constants (src/data/*) in Node, for tests that build fixtures.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '../../src/');
const m = JSON.parse(fs.readFileSync(SRC + 'manifest.json', 'utf8'));
const code = m.js.filter(f => f.startsWith('data/')).map(f => fs.readFileSync(SRC + f, 'utf8')).join('\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(code + ';this.DEFAULT_SKILLS=DEFAULT_SKILLS;this.SIZE_M=SIZE_M;this.MS_BONUS=MS_BONUS;this.SESSION_M=SESSION_M', ctx);
module.exports = { DEFAULT_SKILLS: ctx.DEFAULT_SKILLS, SIZE_M: ctx.SIZE_M, MS_BONUS: ctx.MS_BONUS, SESSION_M: ctx.SESSION_M };
