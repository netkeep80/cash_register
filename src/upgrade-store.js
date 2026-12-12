// One local update transaction, shared by Node and the autonomous browser updater.
const updateRequire=(ok,msg)=>{if(!ok)throw Error(msg);};
export function versionOf(entry){
 updateRequire(entry?.type==='application/javascript'&&entry.export==='main'&&typeof entry.source==='string'&&Object.keys(entry).length===3,'Неизвестный entry');
 const m=[...entry.source.matchAll(/id="cash-version" class="meta">v(\d+\.\d+\.\d+)<\/span>/g)];
 updateRequire(m.length===1,'Неизвестная версия кассы');return m[0][1];
}
async function sourceHash(source){return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function inspectUpgrade(db,cash,s,policy){
 const head=db.storeInfo(s).head;updateRequire(head,'В файле нет выбранного локального head');
 updateRequire((await db.openDatabase(s,head)).status==='complete','История не прошла полную проверку');
 const old=db.readState(s,head),data=cash.cashDataFromRoot(old),entry=policy.entry,version=versionOf(entry),previous=versionOf(old.entry);
 if(previous===version){
  updateRequire(cash.cashEqual(old.entry,entry),'Код той же версии не совпадает с доверенной поставкой');
  return {head,previous,version,rows:data.transactions.rows.length,changed:false};
 }
 updateRequire(Object.hasOwn(policy.known,previous)&&await sourceHash(old.entry.source)===policy.known[previous],'Исходный код или версия не соответствует доверенной поставке');
 return {head,previous,version,rows:data.transactions.rows.length,changed:true};
}
export async function upgradeStore(db,cash,s,policy,expectedHead){
 const check=await inspectUpgrade(db,cash,s,policy),{head}=check;
 updateRequire(!expectedHead||head===expectedHead,'Исходное состояние изменилось');
 if(!check.changed)return check;
 const before=db.snapshot(s),old=db.readState(s,head),data=cash.cashDataFromRoot(old),entry=policy.entry;
 const prepared=await db.preparePatch(s,head,[{op:'replace',path:'/entry',value:entry}],{preview:true});
 try{
  const info=db.previewInfo(prepared.stage);
  updateRequire(info.operations===1&&info.entryChanged===true&&info.rootReplacement===false,'Неверный план обновления');
  updateRequire(info.occupied===false,'Занят следующий слот истории; обновление запрещено');
  const next=db.commit(s,prepared.stage),after=db.snapshot(s);
  updateRequire(db.storeInfo(s).count===Object.keys(before.records).length+1,'Число записей истории изменилось неверно');
  for(const [id,value] of Object.entries(before.records))updateRequire(Object.hasOwn(after.records,id)&&after.records[id]===value,'Прежняя физическая запись изменилась');
  updateRequire(after.head===next,'Новый head не выбран');
  const reopened=db.adoptStore(after);
  updateRequire((await db.openDatabase(reopened,next)).status==='complete','Новая история не прошла проверку');
  updateRequire(cash.cashEqual(cash.cashDataFromRoot(db.readState(reopened,next)),data),'Финансовые данные изменились');
  updateRequire(cash.cashEqual(db.readState(reopened,next,'/entry'),entry),'Новая программа не совпадает');
  updateRequire((await db.openDatabase(reopened,head)).status==='complete'&&cash.cashEqual(db.readState(reopened,head),old),'Прежнее состояние не восстанавливается');
  return {...check,head:next};
 }finally{db.cancel(prepared.stage);}
}
