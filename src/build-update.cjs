'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root}=require('./platform.cjs'),{updatePolicy}=require('./update-policy.cjs'),version=require('../package.json').version;
const local=n=>fs.readFileSync(path.join(__dirname,n),'utf8'),up=n=>fs.readFileSync(path.join(root,n),'utf8');
const embed=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const core=up('src/core.js'),tail=core.match(/\nexport \{([^}]+)\};\s*$/);assert.ok(tail,'Platform export boundary');
const app=up('src/app.js'),start=app.indexOf('function readStoreFromDocument(raw)'),end=app.indexOf('function exportDocument(data)',start);
assert.ok(start>=0&&end>start,'Platform inert reader boundary');
const cash=local('cash-entry.js').replace(/^export /gm,'');
const engine=local('upgrade-store.js').replace(/^export /gm,'');
const pattern=/<script id="db-store" type="application\/json">([\s\S]*?)<\/script>/g;
const rawTemplate=up('dist/html_dbms.html'),stores=[...rawTemplate.matchAll(pattern)];
assert.equal(stores.length,1,'Expected one canonical platform store');
assert.deepEqual(JSON.parse(stores[0][1]),{format:'HTML_DBMS/5',head:null,records:{}},'Expected empty platform store');
const cleanTemplate=rawTemplate.replace(pattern,'<script id="db-store" type="application/json"></script>');
const code=[
 'const db=(()=>{'+core.slice(0,tail.index)+'\nreturn {'+tail[1]+'};})();',
 'const cash=(()=>{'+cash+'\nreturn {cashDataFromRoot,cashEqual};})();',
 'const HTML_NS="http://www.w3.org/1999/xhtml";\n'+app.slice(start,end),
 'const policy='+embed(updatePolicy())+';\nconst template='+embed(cleanTemplate)+';',
 engine,local('update-app.js')
].join('\n');
assert.ok(!/<\/script/i.test(code),'Unsafe script boundary');
const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"><title>Обновление кассы</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;background:#eef4fa;color:#20344b}main{background:white;border:1px solid #aac0d2;border-radius:8px;padding:24px}button,input{font:inherit}button{padding:9px 14px;margin:4px}pre{white-space:pre-wrap;background:#eef4fa;padding:12px}label{display:block;margin:16px 0}small{color:#587086}</style></head><body><main><h1>Обновление кассы <small id="update-version">v'+version+'</small></h1><p>Скачайте этот доверенный HTML и откройте локально. Выберите сохранённую рабочую кассу. Файл не передаётся по сети. Обновляется только приложение, не финансовые данные.</p><label>Рабочий HTML <input id="working-file" type="file" accept=".html,text/html"></label><p id="status" role="status"></p><pre id="summary"></pre><button id="apply" disabled>Подтвердить обновление</button><button id="cancel" disabled>Отмена</button><button id="save-copy" disabled>Скачать обновлённую кассу</button></main><script type="module">'+code+'</script></body></html>';
const out=process.argv[2];if(!out)throw Error('Explicit new output required');fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,html,{flag:'wx'});
