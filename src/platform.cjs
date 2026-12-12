'use strict';
const path=require('node:path');
const root=path.resolve(__dirname,'../.deps/html_dbms');
const db=require(path.join(root,'src/core-node.cjs'));
if(db.VERSION!=='HTML_DBMS/5')throw Error('Unsupported HTML_DBMS protocol');
module.exports={root,db};
