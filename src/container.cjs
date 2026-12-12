'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,db}=require('./platform.cjs');
const pattern=/<script id="db-store" type="application\/json">([\s\S]*?)<\/script>/g;
function readContainer(html){
 const matches=[...html.matchAll(pattern)];assert.equal(matches.length,1,'Expected one canonical db-store');
 return db.parseStore(matches[0][1]);
}
function writeContainer(out,snapshot){
 const template=fs.readFileSync(path.join(root,'dist/html_dbms.html'),'utf8');
 assert.equal([...template.matchAll(pattern)].length,1);
 const html=template.replace(pattern,()=>'<script id="db-store" type="application/json">'+JSON.stringify(snapshot)+'</script>');
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html,{flag:'wx'});
 return Buffer.byteLength(html);
}
module.exports={readContainer,writeContainer};
