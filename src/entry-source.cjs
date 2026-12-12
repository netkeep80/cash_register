'use strict';
const fs=require('node:fs'),path=require('node:path');
function entrySource(){
 const core=fs.readFileSync(path.join(require('./platform.cjs').root,'src/core.js'),'utf8');
 const start=core.indexOf('function classify('),end=core.indexOf('function encode64(',start);
 if(start<0||end<start||!core.slice(start,end).includes('function parseJson('))throw Error('Strict JSON source boundary changed');
 const prefix="const RECORD={bytes:40*1024*1024,nodes:600000,depth:32};\nfunction error(code,message,more={}){return Object.assign(Error(message),{code,...more});}\nfunction ensure(ok,code,message){if(!ok)throw error(code,message);}\nfunction resource(ok,message){ensure(ok,'RESOURCE_LIMIT',message);}\n";
 const version=require('../package.json').version;
 if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))throw Error('Invalid cash version');
 const source=fs.readFileSync(path.join(__dirname,'cash-entry.js'),'utf8');
 if(source.split('__CASH_VERSION__').length!==2)throw Error('Cash version marker must occur exactly once');
 return prefix+core.slice(start,end)+source.replace('__CASH_VERSION__',version);
}
module.exports={entrySource};
