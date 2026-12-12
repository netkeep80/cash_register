'use strict';
const assert=require('node:assert/strict'),cp=require('node:child_process');
const parse=v=>{assert.equal(typeof v,'string');assert.match(v,/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);return v.split('.').map(BigInt);};
function check(before,after){
 parse(after);
 if(before===null){assert.equal(after,'0.1.0','Initial version must be 0.1.0');return;}
 const [major,minor,patch]=parse(before);
 assert.equal(after,[major,minor,patch+1n].join('.'),'Each merge increments patch exactly once');
}
if(require.main===module){
 const [base,head]=process.argv.slice(2);
 for(const sha of [base,head])assert.match(sha,/^[a-f0-9]{40}$/);
 const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8'}).trim();
 git('merge-base','--is-ancestor',base,head);
 const versionAt=sha=>git('ls-tree',sha,'--','package.json')?JSON.parse(git('show',sha+':package.json')).version:null;
 const after=versionAt(head);assert.notEqual(after,null);check(versionAt(base),after);
 console.log('Cash merge version PASS:',versionAt(base),'->',after);
}
module.exports={check};
