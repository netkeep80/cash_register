'use strict';
const cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {currentEntry}=require('./build-working.cjs');
const releases=Object.freeze({
 '0.1.0':'81bdac3ff2b3f37fa76a4d92d880764b39292244',
 '0.1.1':'72b75b2d29766ec1c9d3bd658d5097200357466d',
 '0.1.2':'62025fee8bdef2a767998e013511cb15bf393226'
});
function releasedEntry(version){
 assert.ok(Object.hasOwn(releases,version),'Unknown release');
 const target=currentEntry(),at=target.source.indexOf('const ptr=');assert.ok(at>0);
 const src=cp.execFileSync('git',['show',releases[version]+':src/cash-entry.js'],{encoding:'utf8'});
 assert.equal(src.split('__CASH_VERSION__').length,2);
 return {...target,source:target.source.slice(0,at)+src.replace('__CASH_VERSION__',version)};
}
function updatePolicy(){
 const entry=currentEntry(),known=Object.fromEntries(Object.keys(releases).map(v=>[v,crypto.createHash('sha256').update(releasedEntry(v).source,'utf8').digest('hex')]));
 return {entry,known};
}
module.exports={releasedEntry,updatePolicy};
