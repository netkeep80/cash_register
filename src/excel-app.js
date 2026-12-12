const byId=id=>document.getElementById(id);
let packet=null,epoch=0;
const download=byId('download'),consent=byId('consent'),status=byId('status'),summary=byId('summary');
function reset(){packet=null;download.disabled=true;consent.checked=false;consent.disabled=true;summary.textContent='';status.textContent='';}
byId('book').addEventListener('change',async()=>{
 const token=++epoch;reset();const f=byId('book').files[0];if(!f)return;
 try{
  status.textContent='Проверка XLSX…';if(f.size>32*1024*1024)throw Error('Файл превышает лимит 32 МиБ');
  const source=await readCashWorkbook(new Uint8Array(await f.arrayBuffer()),f.name);if(token!==epoch)return;
  const {transactions,catalogs}=createModel(source),data=validateCashData({transactions,...catalogs});
  packet=exportCashData({entry:null,...data});
  const o=source.sourceObservations;
  summary.textContent='Операций: '+transactions.rows.length+'\nСправочников: '+Object.keys(catalogs).length+'\nФормульных кэшей: '+o.formulaCaches+'\nПустых/служебных строк: '+o.blankRows+'\nПримечаний вне операций: '+o.nonOperationNotes.length+'\nПроизводных отчётов: '+o.ignoredReports.length+'\nПлановых операций: '+transactions.rows.filter(r=>norm(r.plan)==='план').length;
  status.textContent='Проверка структуры и ссылок успешна. Формат экспериментальный. Формулы не пересчитываются; проверьте свежесть сохранённых значений в Excel. Примечания вне операций сохраняются в сведениях об источнике.';
  consent.disabled=false;
 }catch(e){if(token===epoch){reset();status.textContent='Отказ: '+e.message;}}
});
consent.addEventListener('change',()=>{download.disabled=!packet||!consent.checked;});
download.addEventListener('click',()=>{
 if(!packet||!consent.checked)return;
 const blob=new Blob([JSON.stringify(packet)],{type:'application/json;charset=utf-8'});
 if(blob.size>8*1024*1024){status.textContent='Отказ: JSON превышает лимит импорта 8 МиБ';return;}
 const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='cash-data.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
