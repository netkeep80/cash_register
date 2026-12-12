'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {db}=require('../src/platform.cjs'),{readContainer,writeContainer}=require('../src/container.cjs'),{buildWorking,currentEntry}=require('../src/build-working.cjs'),{updateLocal}=require('../src/update-local.cjs');
const {syntheticFixture}=require('../src/synthetic-pages.cjs'),{createModel}=require('../src/import-model.cjs'),cash=require('../src/cash-entry.js');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cash-u0-'));
 try{
  const file=path.join(tmp,'working.html'),initial=await buildWorking(file);assert.equal(initial.transactions.rows.length,0);
  assert.ok(Object.entries(initial).filter(([a])=>!['entry','transactions','entityTypes'].includes(a)).every(([,d])=>d.order.length===0));
  const fixture=syntheticFixture(),{transactions,catalogs}=createModel(fixture),source={entry:currentEntry(),transactions,...catalogs};
  const packet=cash.exportCashData(source),parsed=db.parseJson(JSON.stringify(packet));assert.ok(!Object.hasOwn(parsed.data,'entry'));
  const ops=cash.importCashPatch(initial,parsed);assert.equal(ops[0].op,'test');assert.ok(ops.every(o=>o.path!=='/entry'));
  const imported=db.patch(initial,ops);assert.deepEqual(imported,source);assert.deepEqual(cash.exportCashData(imported),packet);assert.deepEqual(cash.importCashPatch(imported,packet),[]);
  for(const mutate of [p=>p.format='unknown',p=>p.data.entry=currentEntry(),p=>p.data.transactions.rows[0].amountMinor=1.5,p=>p.data.transactions.rows[0].toId='unknown',p=>p.data.funds.order.push(p.data.funds.order[0])]){
   const bad=structuredClone(packet);mutate(bad);assert.throws(()=>cash.importCashPatch(initial,bad));
  }
  const changed=structuredClone(imported);changed.transactions.rows.pop();assert.throws(()=>cash.importCashPatch(changed,packet));
  assert.throws(()=>db.patch({...initial,transactions:{...initial.transactions,rows:[transactions.rows[0]]}},ops),/Test failed/);
  const oldEntry={...currentEntry()};
  // Use exact 0.1.0 application from Git, not simulated source.
  const cp=require('node:child_process'),base='81bdac3ff2b3f37fa76a4d92d880764b39292244';
  for(const [oldVersion,oldCommit] of [['0.1.0',base],['0.1.1','72b75b2d29766ec1c9d3bd658d5097200357466d'],['0.1.2','62025fee8bdef2a767998e013511cb15bf393226']]){
  const oldSource=cp.execFileSync('git',['show',oldCommit+':src/cash-entry.js'],{encoding:'utf8'}).replace('__CASH_VERSION__',oldVersion);
  const prefix=currentEntry().source.slice(0,currentEntry().source.indexOf('const ptr='));
  oldEntry.source=prefix+oldSource;
  const store=db.newStore(),g=await db.genesis(store,{entry:oldEntry,transactions:{...transactions,rows:transactions.rows.slice(0,1)},...catalogs},{publish:true});let head=db.commit(store,g.stage);
  const change=await db.preparePatch(store,head,[{op:'add',path:'/transactions/rows/-',value:transactions.rows[1]}]);head=db.commit(store,change.stage);
  const original=path.join(tmp,oldVersion+'-old.html'),next=path.join(tmp,oldVersion+'-next.html');writeContainer(original,db.snapshot(store));const bytes=fs.readFileSync(original);
  const result=await updateLocal(original,next);assert.equal(result.changed,true);assert.deepEqual(fs.readFileSync(original),bytes);
  const check=readContainer(fs.readFileSync(next,'utf8'));assert.equal((await db.openDatabase(check,result.head)).status,'complete');assert.equal(db.readState(check,result.head,'/transactions/rows').length,2);
  assert.deepEqual(db.readState(check,result.head,'/entry'),currentEntry());
  assert.equal((await updateLocal(next,path.join(tmp,'never.html'))).changed,false);assert.ok(!fs.existsSync(path.join(tmp,'never.html')));
  await assert.rejects(()=>updateLocal(original,next));assert.deepEqual(fs.readFileSync(original),bytes);
  }
  console.log('U0 empty working copy, exact exchange, refusal, historical code replacement and no-op PASS');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
