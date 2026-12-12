'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const lock=require('../platform-lock.json'),root=path.resolve(__dirname,'../.deps/html_dbms');
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8'}).trim();
if(!fs.existsSync(root)){
 fs.mkdirSync(root,{recursive:true});
 git('-C',root,'init');git('-C',root,'remote','add','origin',lock.repository);
 git('-C',root,'fetch','--depth=1','origin',lock.commit);git('-C',root,'checkout','--detach','FETCH_HEAD');
}
assert.equal(git('-C',root,'rev-parse','HEAD'),lock.commit,'Unexpected platform revision');
assert.equal(git('-C',root,'status','--porcelain','--untracked-files=no'),'','Modified platform source');
console.log('HTML_DBMS platform verified',lock.commit);
