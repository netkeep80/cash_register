'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {db}=require('../src/platform.cjs'),{readContainer,writeContainer}=require('../src/container.cjs'),{releasedEntry}=require('../src/update-policy.cjs'),{currentEntry}=require('../src/build-working.cjs'),cash=require('../src/cash-entry.js');
const {transactions,catalogs}=require('../src/import-model.cjs').createModel(require('../src/synthetic-pages.cjs').syntheticFixture());
async function create(dir){
 for(const version of ['0.1.0','0.1.1','0.1.2','modified','occupied']){
  const entry=releasedEntry(version.startsWith('0.')?version:'0.1.2');
  if(version==='modified')entry.source+='\n// Unrecognized code';
  const s=db.newStore(),g=await db.genesis(s,{entry,transactions:{...transactions,rows:transactions.rows.slice(0,2)},...catalogs},{publish:true});let head=db.commit(s,g.stage);
  const change=await db.preparePatch(s,head,[{op:'add',path:'/transactions/rows/-',value:transactions.rows[2]}]);head=db.commit(s,change.stage);
  if(version==='occupied'){assert.equal((await db.openDatabase(s,g.head)).status,'complete');db.publish(s,g.head);}
  writeContainer(path.join(dir,version+'.html'),db.snapshot(s));
 }
}
async function verify(input,output){
 const a=readContainer(fs.readFileSync(input,'utf8')),b=readContainer(fs.readFileSync(output,'utf8')),before=db.snapshot(a),after=db.snapshot(b);
 assert.equal(Object.keys(after.records).length,Object.keys(before.records).length+1);
 for(const [id,value] of Object.entries(before.records))assert.equal(after.records[id],value);
 assert.equal((await db.openDatabase(a,before.head)).status,'complete');const old=db.readState(a,before.head);
 assert.equal((await db.openDatabase(b,after.head)).status,'complete');const now=db.readState(b,after.head);
 assert.deepEqual(cash.cashDataFromRoot(now),cash.cashDataFromRoot(old));assert.deepEqual(now.entry,currentEntry());assert.equal(now.transactions.rows.length,3);
 assert.equal((await db.openDatabase(b,before.head)).status,'complete');assert.deepEqual(db.readState(b,before.head),old);
}
const [mode,...args]=process.argv.slice(2);(mode==='create'?create(args[0]):verify(...args)).catch(e=>{console.error(e);process.exitCode=1;});
