// The selected file is data only. Never execute its HTML or entry.
const byId=id=>document.getElementById(id);
const input=byId('working-file'),apply=byId('apply'),cancel=byId('cancel'),save=byId('save-copy'),status=byId('status'),summary=byId('summary');
let candidate=null,result=null,busy=false;
function clear(){candidate=null;result=null;summary.textContent='';apply.disabled=true;cancel.disabled=true;save.disabled=true;}
function lock(value){busy=value;input.disabled=value;apply.disabled=value||!candidate;cancel.disabled=value||(!candidate&&!result);save.disabled=value||!result;}
function checkSize(n){if(n>db.LIMITS.containerBytes||3*n+db.LIMITS.proofBytes+16*db.LIMITS.proofNodes>db.LIMITS.temporaryBytes)throw Error('Размер контейнера превышает лимит HTML_DBMS');}
input.addEventListener('change',async()=>{
 if(busy)return;clear();const f=input.files[0];if(!f)return;
 lock(true);status.textContent='Проверка локального файла и истории…';
 try{
  checkSize(f.size);const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());
  const s=readStoreFromDocument(raw),info=await inspectUpgrade(db,cash,s,policy);
  summary.textContent='Текущая версия: '+info.previous+'\nНовая версия: '+info.version+'\nФинансовых операций: '+info.rows+'\nИстория проверена.';
  if(!info.changed){status.textContent='Касса уже актуальна. Запись не требуется.';return;}
  candidate={s,info};status.textContent='Готово к обновлению. Сохраните исходный файл как резервную копию. Подтвердите замену только программы.';
 }catch(e){clear();status.textContent='Отказ: '+e.message;}finally{lock(false);}
});
apply.addEventListener('click',async()=>{
 if(busy||!candidate)return;const {s,info}=candidate;lock(true);
 try{
  status.textContent='Обновление и повторная проверка истории…';
  const next=await upgradeStore(db,cash,s,policy,info.head);
  if(!next.changed)throw Error('Нет изменений');
  const snapshot=db.snapshot(s);checkSize(template.length+db.storeInfo(s).bytes);
  const marker='<script id="db-store" type="application/json"></'+'script>';
  if(template.split(marker).length!==2)throw Error('Некорректный доверенный шаблон');
  const html=template.replace(marker,()=>'<script id="db-store" type="application/json">'+JSON.stringify(snapshot).replace(/</g,'\\u003c')+'</'+'script>');
  const blob=new Blob([html],{type:'text/html;charset=utf-8'});checkSize(blob.size);
  result={blob,version:next.version};candidate=null;
  status.textContent='Обновление проверено: данные и прежняя история сохранены. Скачайте новый файл; исходный не изменён.';
 }catch(e){clear();status.textContent='Отказ: '+e.message;}finally{lock(false);}
});
cancel.addEventListener('click',()=>{if(busy)return;clear();input.value='';status.textContent='Отменено. Исходный файл не изменён.';});
save.addEventListener('click',()=>{
 if(busy||!result)return;
 const a=document.createElement('a'),url=URL.createObjectURL(result.blob);a.href=url;a.download='cash-register-'+result.version+'.html';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
