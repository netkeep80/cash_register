'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {db}=require('./platform.cjs'),{readContainer,writeContainer}=require('./container.cjs'),cash=require('./cash-entry.js'),{updatePolicy}=require('./update-policy.cjs'),engine=require('./upgrade-store.js');
const upgradeStore=s=>engine.upgradeStore(db,cash,s,updatePolicy());
async function updateLocal(input,out){
 assert.notEqual(path.resolve(input),path.resolve(out));assert.ok(!fs.existsSync(out),'Output must be new');
 const s=readContainer(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(input)));
 const result=await upgradeStore(s);
 if(result.changed)writeContainer(out,db.snapshot(s));
 return result;
}
module.exports={upgradeStore,updateLocal,versionOf:engine.versionOf};
if(require.main===module){
 const [input,out,confirm]=process.argv.slice(2);
 if(!input||!out||confirm!=='--confirm')throw Error('Usage: node src/update-local.cjs OLD.html NEW.html --confirm (backup first)');
 updateLocal(input,out).then(r=>console.log(r.changed?'Updated local copy; original unchanged.':'Already current; no output written.')).catch(e=>{console.error(e.message);process.exitCode=1;});
}
