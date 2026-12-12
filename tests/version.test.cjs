'use strict';
const assert=require('node:assert/strict'),{check}=require('../tools/check-version.cjs');
check(null,'0.1.0');check('0.1.0','0.1.1');check('0.1.9','0.1.10');
for(const [a,b] of [[null,'0.1.1'],['0.1.0','0.1.0'],['0.1.0','0.1.2'],['0.1.9','0.2.0'],['0.1.1','0.1.0'],['0.1.0','0.1.01'],['0.1.0','0.1.1-rc']])assert.throws(()=>check(a,b));
const version=require('../package.json').version,source=require('../src/entry-source.cjs').entrySource();
assert.ok(source.includes('id="cash-version" class="meta">v'+version+'</span>'));
assert.ok(!source.includes('__CASH_VERSION__'));
console.log('Version increment and embedded application version PASS');
