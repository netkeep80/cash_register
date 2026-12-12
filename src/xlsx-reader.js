// Narrow, bounded XLSX reader; no execution of formulas, macros or external relationships.
const XL='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/package/2006/relationships';
const DOCREL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MAX_ZIP=32*1024*1024,MAX_XML=32*1024*1024,MAX_TOTAL=96*1024*1024;
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const utf8=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function zipReader(bytes){
 need(bytes instanceof Uint8Array&&bytes.length<=MAX_ZIP&&bytes.length>=22,'Недопустимый размер XLSX');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let e=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){e=i;break;}
 need(e>=0&&u16(e+4)===0&&u16(e+6)===0&&u16(e+8)===u16(e+10),'ZIP: не поддерживается многотомный/повреждённый архив');
 const count=u16(e+10),off=u32(e+16),size=u32(e+12);
 need(count>0&&count<=4096&&off+size===e,'ZIP: неверный каталог');
 const files=new Map();let p=off,total=0;
 for(let i=0;i<count;i++){
  need(p+46<=e&&u32(p)===0x02014b50,'ZIP: запись каталога');
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),length=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),local=u32(p+42);
  need((flags&~0x080e)===0&&(method===0||method===8)&&u16(p+34)===0&&p+46+nl+xl+cl<=e,'ZIP: неподдерживаемая запись');
  const name=utf8(bytes.subarray(p+46,p+46+nl));
  need(name&&!name.startsWith('/')&&!name.includes('\\')&&!name.split('/').includes('..')&&!files.has(name),'ZIP: неоднозначный путь');
  need(length<=MAX_XML&&(total+=length)<=MAX_TOTAL&&local+30<=off&&u32(local)===0x04034b50,'ZIP: лимит или локальный заголовок');
  const ln=u16(local+26),lx=u16(local+28),data=local+30+ln+lx;
  need(data+compressed<=off&&u16(local+6)===flags&&u16(local+8)===method&&utf8(bytes.subarray(local+30,local+30+ln))===name,'ZIP: несогласованная запись');
  if(!(flags&8))need(u32(local+14)===crc&&u32(local+18)===compressed&&u32(local+22)===length,'ZIP: несогласованные размеры');
  files.set(name,{local,data,compressed,length,method,crc});p+=46+nl+xl+cl;
 }
 need(p===e,'ZIP: лишние данные каталога');
 let prev=0;for(const f of [...files.values()].sort((a,b)=>a.local-b.local)){need(f.local>=prev,'ZIP: перекрывающиеся записи');prev=f.data+f.compressed;}
 return {has:name=>files.has(name),names:()=>[...files.keys()],async read(name){
  const f=files.get(name);need(f,'Нет части XLSX: '+name);
  const input=bytes.subarray(f.data,f.data+f.compressed);let out;
  if(f.method===0){need(input.length===f.length,'ZIP: неверная длина');out=input;}
  else {
   const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   out=new Uint8Array(f.length);let at=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;need(at+value.length<=out.length,'ZIP: превышена объявленная длина');out.set(value,at);at+=value.length;}need(at===out.length,'ZIP: неверная длина');}
   catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  }
  need(crc32(out)===f.crc,'ZIP: CRC не совпадает');return utf8(out);
 }};
}
const kids=(n,tag,ns=XL)=>Array.from(n.children).filter(e=>e.localName===tag&&e.namespaceURI===ns);
const one=(n,tag,ns=XL)=>{const a=kids(n,tag,ns);need(a.length<=1,'XML: повтор '+tag);return a[0];};
function xml(text,root,ns=XL){
 need(!/<!DOCTYPE|<!ENTITY/i.test(text),'XML: DTD запрещён');
 const d=new DOMParser().parseFromString(text,'application/xml'),r=d.documentElement;
 need(r.localName===root&&r.namespaceURI===ns&&!d.getElementsByTagName('parsererror').length,'XML: неверная часть '+root);return r;
}
function rich(n){return kids(n,'t').map(t=>t.textContent).concat(kids(n,'r').map(r=>one(r,'t')?.textContent??'')).join('');}
const isBlank=x=>x===null||x===undefined||x==='';
const colNumber=s=>{let i=0;for(const c of s)i=i*26+c.charCodeAt(0)-64;return i;};
function sheetRows(root,strings){
 const data=one(root,'sheetData');need(data,'Нет sheetData');const rows=new Map();
 for(const r of kids(data,'row')){
  const index=Number(r.getAttribute('r'));need(Number.isInteger(index)&&index>0&&index<=1048576&&!rows.has(index),'Некорректный номер строки');
  const row=new Map();
  for(const c of kids(r,'c')){
   const a=/^([A-Z]{1,3})([1-9]\d*)$/.exec(c.getAttribute('r')??'');
   need(a&&Number(a[2])===index&&colNumber(a[1])<=16384&&!row.has(a[1]),'Некорректный адрес ячейки');
   const type=c.getAttribute('t')||'n',f=one(c,'f'),v=one(c,'v'),raw=v?.textContent??null;
   let value=null;
   if(type==='inlineStr'){const inline=one(c,'is');need(inline&&!f,'Некорректная inlineString');value=rich(inline);}
   else if(raw!==null&&raw!==''){
    if(type==='s'){need(/^\d+$/.test(raw)&&Number(raw)<strings.length,'Некорректная sharedString');value=strings[Number(raw)];}
    else if(['n','str','b','e','d'].includes(type))value=raw;
    else throw Error('Неподдерживаемый тип ячейки '+type);
   }
   row.set(a[1],{value,type,formula:!!f,formulaText:f?.textContent??null});
  }
  rows.set(index,row);
 }
 return rows;
}
function value(cell,address,observations){
 if(!cell)return null;
 need(cell.type!=='e','Ошибка Excel: '+address);
 if(cell.formula){need(cell.value!==null,'Нет кэша формулы: '+address);observations.formulaCaches++;}
 return cell.value;
}
function integer(v,address){need(typeof v==='string'&&/^-?\d+$/.test(v)&&Number.isSafeInteger(Number(v)),'Ожидается целое число: '+address);return Number(v);}
function textCell(v,address){need(typeof v==='string'&&v.trim(),'Ожидается текст: '+address);return v;}
function numericLexeme(v,address){need(typeof v==='string'&&/^-?\d+(?:\.\d{1,2})?$/.test(v),'Денежная сумма не является точной десятичной лексемой: '+address);return v;}
export async function readCashWorkbook(bytes,name){
 const zip=zipReader(bytes);
 need(!zip.names().some(n=>/^(?:xl\/externalLinks\/|xl\/vbaProject)/i.test(n)),'Внешние ссылки или макросы не поддерживаются');
 const w=xml(await zip.read('xl/workbook.xml'),'workbook'),prop=one(w,'workbookPr');
 need(!['1','true'].includes(prop?.getAttribute('date1904')),'Система дат 1904 пока не поддерживается');
 const rel=xml(await zip.read('xl/_rels/workbook.xml.rels'),'Relationships',REL),map=new Map();
 for(const r of kids(rel,'Relationship',REL)){
  const id=r.getAttribute('Id'),target=r.getAttribute('Target'),type=r.getAttribute('Type');
  need(id&&target&&!map.has(id)&&r.getAttribute('TargetMode')!=='External','Некорректная/внешняя связь книги');
  const p=target.startsWith('/')?target.slice(1):'xl/'+target;
  need(!p.split('/').includes('..')&&!p.includes('\\')&&!p.includes(':'),'Некорректный путь части книги');map.set(id,{path:p,type});
 }
 const shared=[...map.values()].filter(r=>r.type===DOCREL+'/sharedStrings');need(shared.length<=1,'Повтор sharedStrings');
 const strings=shared.length?kids(xml(await zip.read(shared[0].path),'sst'),'si').map(rich):[];
 const names=[],sheets=new Map();
 for(const s of kids(one(w,'sheets'),'sheet')){
  const name=s.getAttribute('name'),r=map.get(s.getAttributeNS(DOCREL,'id'));
  need(name&&!sheets.has(name)&&r?.type===DOCREL+'/worksheet','Неизвестный лист');names.push(name);sheets.set(name,r.path);
 }
 const required=['Транзакции',...SHEETS.map(x=>x[1])],reports=REPORTS.map(x=>x.tab);
 for(const n of required)need(sheets.has(n),'Отсутствует лист '+n);
 for(const n of names)need(required.includes(n)||reports.includes(n),'Неизвестный лист: '+n);
 const observations={formulaCaches:0,nonOperationNotes:[],ignoredReports:names.filter(n=>reports.includes(n)),blankRows:0};
 async function readSheet(n){return sheetRows(xml(await zip.read(sheets.get(n)),'worksheet'),strings);}
 const journal=await readSheet('Транзакции'),read=(r,k,i)=>value(r?.get(k),'Транзакции!'+k+i,observations);
 const period={fromSerial:integer(read(journal.get(2),'G',2),'G2'),toSerial:integer(read(journal.get(2),'H',2),'H2')};
 const headers=Array.from('CDEFGHIJKL',k=>textCell(read(journal.get(3),k,3),k+'3'));
 need(norm(headers[0])==='№'&&norm(headers[1])==='дата'&&norm(headers[9])==='дд'&&norm(read(journal.get(3),'M',3))==='план/факт','Неизвестная структура заголовков');
 const entries=[];
 for(const [i,r] of [...journal].sort((a,b)=>a[0]-b[0])){
  if(i<4)continue;
  const active=Array.from('DEFGHIJ',k=>!isBlank(r.get(k)?.value)||!!r.get(k)?.formula);
  for(const [k,c] of r)if(colNumber(k)>13&&!isBlank(c.value))throw Error('Неподдерживаемое дополнительное поле '+k+i);
  if(!active.some(Boolean)){
   observations.blankRows++;
   const note=read(r,'K',i);if(!isBlank(note))observations.nonOperationNotes.push({row:i,note});
   continue;
  }
  need(active.every(Boolean),'Частично заполненная операция: строка '+i);
  const get=k=>read(r,k,i),num=k=>integer(get(k),k+i),str=k=>textCell(get(k),k+i);
  entries.push({excelRow:i,n:num('C'),date:num('D'),toType:str('E'),to:str('F'),type:str('G'),fromType:str('H'),from:str('I'),amount:numericLexeme(get('J'),'J'+i),note:get('K'),dd:str('L'),plan:get('M')});
 }
 const dictionaries={};
 for(const [,n] of SHEETS){
  const rows=await readSheet(n),out=[[]];
  for(const [i,r] of [...rows].sort((a,b)=>a[0]-b[0])){
   if(i<2)continue;
   const a=value(r.get('A'),n+'!A'+i,observations);
   const max=Math.max(1,...[...r].filter(([,c])=>!isBlank(c.value)||c.formula).map(([k])=>colNumber(k)));
   need(max<=256,'Слишком много полей справочника');
   if(isBlank(a)){need(max===1,'Строка справочника без названия: '+n+' '+i);continue;}
   need(typeof a==='string'&&a.trim(),'Некорректное название');
   const cells=Array(max).fill(null);cells[0]=a;
   for(const [k,c] of r){const j=colNumber(k)-1;if(j>0&&j<max)cells[j]=value(c,n+'!'+k+i,observations);}
   need(i<=100000,'Слишком большой номер строки справочника');out[i-1]=cells;
  }
  dictionaries[n]=Array.from(out,r=>r??[]);
 }
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 return {sourceFile:name,sourceSha256:digest,sheetNames:names,period,headers,entries,dictionaries,sourceObservations:observations};
}
