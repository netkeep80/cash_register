'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {db}=require('./platform.cjs'),{entrySource}=require('./entry-source.cjs'),{writeContainer}=require('./container.cjs'),{emptyCashData}=require('./cash-entry.js'),{syntheticFixture}=require('./synthetic-pages.cjs');
function currentEntry(){return {type:'application/javascript',export:'main',source:entrySource()};}
async function buildWorking(out){
 const data=emptyCashData(syntheticFixture().period),state={entry:currentEntry(),...data},s=db.newStore();
 const g=await db.genesis(s,state,{publish:true});db.commit(s,g.stage);
 const copy=db.adoptStore(db.snapshot(s));assert.equal((await db.openDatabase(copy,g.head)).status,'complete');assert.deepEqual(db.readState(copy,g.head),state);
 writeContainer(out,db.snapshot(s));return state;
}
module.exports={buildWorking,currentEntry};
if(require.main===module){
 const out=process.argv[2];if(!out)throw Error('Explicit new output required');
 buildWorking(path.resolve(out)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
