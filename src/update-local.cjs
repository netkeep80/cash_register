'use strict';
/** Offline U0: trusted current checkout, canonical local HTML, no network or new engine. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {db}=require('./platform.cjs'),{readContainer,writeContainer}=require('./container.cjs'),{currentEntry}=require('./build-working.cjs'),{cashDataFromRoot}=require('./cash-entry.js');
const versionOf=entry=>{
 assert.equal(entry?.type,'application/javascript');assert.equal(entry.export,'main');
 const m=[...entry.source.matchAll(/id="cash-version" class="meta">v(\d+\.\d+\.\d+)<\/span>/g)];
 assert.equal(m.length,1,'Unrecognized application version');return m[0][1];
};
async function upgradeStore(s){
 const before=db.snapshot(s),head=db.storeInfo(s).head;assert.ok(head,'Working copy must have a selected local head');
 assert.equal((await db.openDatabase(s,head)).status,'complete');
 const old=db.readState(s,head),data=cashDataFromRoot(old),entry=currentEntry(),version=versionOf(entry),previous=versionOf(old.entry);
 if(previous===version){assert.deepEqual(old.entry,entry,'Same version but different code');return {changed:false,head};}
 assert.equal(previous,'0.1.0','Only 0.1.0 -> 0.1.1 tested in U0');assert.equal(version,'0.1.1');
 const prepared=await db.preparePatch(s,head,[{op:'replace',path:'/entry',value:entry}],{preview:true});
 try{
  const info=db.previewInfo(prepared.stage);assert.equal(info.operations,1);assert.equal(info.entryChanged,true);assert.equal(info.rootReplacement,false);assert.equal(info.occupied,false,'History successor occupied');
  const next=db.commit(s,prepared.stage);
  const after=db.snapshot(s);assert.equal(db.storeInfo(s).count,Object.keys(before.records).length+1);
  for(const [id,value] of Object.entries(before.records))assert.equal(after.records[id],value,'Existing physical history changed');
  assert.equal(after.head,next);
  const reopened=db.adoptStore(after);assert.equal((await db.openDatabase(reopened,next)).status,'complete');
  assert.deepEqual(cashDataFromRoot(db.readState(reopened,next)),data);assert.deepEqual(db.readState(reopened,next,'/entry'),entry);
  assert.equal((await db.openDatabase(reopened,head)).status,'complete');assert.deepEqual(db.readState(reopened,head),old);
  return {changed:true,head:next};
 }finally{db.cancel(prepared.stage);}
}
async function updateLocal(input,out){
 assert.notEqual(path.resolve(input),path.resolve(out));assert.ok(!fs.existsSync(out),'Output must be new');
 const s=readContainer(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(input)));
 const result=await upgradeStore(s);
 if(result.changed)writeContainer(out,db.snapshot(s));
 return result;
}
module.exports={upgradeStore,updateLocal,versionOf};
if(require.main===module){
 const [input,out,confirm]=process.argv.slice(2);
 if(!input||!out||confirm!=='--confirm')throw Error('Usage: node src/update-local.cjs OLD.html NEW.html --confirm (backup first)');
 updateLocal(input,out).then(r=>console.log(r.changed?'Updated local copy; original unchanged.':'Already current; no output written.')).catch(e=>{console.error(e.message);process.exitCode=1;});
}
