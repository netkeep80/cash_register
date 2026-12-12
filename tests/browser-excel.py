"""Independent synthetic XLSX witness, no user workbook or network."""
import json,sys,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
XL='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
DR='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PR='http://schemas.openxmlformats.org/package/2006/relationships'
NAMES=['Транзакции','Типы Сущностей','Прочие','Типы Транзакций','Участники','Поставщики','Покупатели','Госструктуры','Арендаторы','Фонды','Служебный','Операции(Фонд)']
def workbook(path,partial=False,bad_cache=False):
    ns=lambda n:'{'+XL+'}'+n
    data={
      'Транзакции':{2:{'G':43831,'H':46387},3:dict(zip('CDEFGHIJKLM',['№','Дата','Тип Реципиента','Реципиент  (Субъект)','Тип Транзакции (Отношение)','Тип Источника','Источник (Объект)','Числовое Значение ','Текстовое Значение','ДД','План/Факт'])),
      4:{'C':1,'D':46023,'E':'Фонд','F':'Фонд X','G':'Взнос','H':'Участник','I':'Участник X','J':('12.34','10+2.34'),'K':'тест','L':'Да','M':'План'},
      6:{'C':1,'D':46024,'E':'Участник','F':'Участник X','G':'Взнос','H':'Фонд','I':'Фонд X','J':'0.01','L':'Да','M':'-'},
      8:{'C':3,'K':'служебная заметка','L':'Да','M':'-'}},
      'Типы Сущностей':{i+2:{'A':x} for i,x in enumerate(['Участник','Поставщик','Покупатель','Госструктура','Арендатор','Фонд','Прочее'])},
      'Типы Транзакций':{2:{'A':'Взнос'}},'Участники':{2:{'A':'Участник X','B':'extra'}},'Фонды':{2:{'A':'Фонд X'}}}
    if partial:del data['Транзакции'][6]['I']
    if bad_cache:data['Транзакции'][4]['J']=(None,'10+2.34')
    w=ET.Element(ns('workbook'));sheets=ET.SubElement(w,ns('sheets'));rel=ET.Element('{'+PR+'}Relationships')
    strings=[];sst=ET.Element(ns('sst'))
    with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED) as z:
      for i,name in enumerate(NAMES,1):
        rid='rId'+str(i);target='worksheets/sheet'+str(i)+'.xml'
        ET.SubElement(sheets,ns('sheet'),{'name':name,'sheetId':str(i),'{'+DR+'}id':rid})
        ET.SubElement(rel,'{'+PR+'}Relationship',{'Id':rid,'Target':target,'Type':DR+'/worksheet'})
        sh=ET.Element(ns('worksheet'));sd=ET.SubElement(sh,ns('sheetData'))
        for index,cells in data.get(name,{}).items():
          row=ET.SubElement(sd,ns('row'),{'r':str(index)})
          for key,val in cells.items():
            c=ET.SubElement(row,ns('c'),{'r':key+str(index)})
            if isinstance(val,tuple):
              val,f=val;ET.SubElement(c,ns('f')).text=f
            if val is None:continue
            if isinstance(val,int) or key=='J' and name=='Транзакции' and index>=4:
              ET.SubElement(c,ns('v')).text=str(val)
            else:
              c.set('t','s');ET.SubElement(c,ns('v')).text=str(len(strings));strings.append(val)
              ET.SubElement(ET.SubElement(sst,ns('si')),ns('t')).text=val
        z.writestr('xl/'+target,ET.tostring(sh,encoding='utf-8'))
      ET.SubElement(rel,'{'+PR+'}Relationship',{'Id':'rIdStrings','Target':'sharedStrings.xml','Type':DR+'/sharedStrings'})
      z.writestr('xl/workbook.xml',ET.tostring(w,encoding='utf-8'));z.writestr('xl/_rels/workbook.xml.rels',ET.tostring(rel,encoding='utf-8'));z.writestr('xl/sharedStrings.xml',ET.tostring(sst,encoding='utf-8'))
excel,working=map(lambda p:Path(p).resolve(strict=True),sys.argv[1:])
version=json.loads((Path(__file__).resolve().parents[1]/'package.json').read_text())['version']
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    tmp=Path(tmp);good=tmp/'good.xlsx';workbook(good);bad=tmp/'bad.xlsx';workbook(bad,partial=True);cache=tmp/'cache.xlsx';workbook(cache,bad_cache=True)
    b=pw.chromium.launch(headless=True,args=['--no-sandbox']);ctx=b.new_context(offline=True,accept_downloads=True)
    requests=[];ctx.on('request',lambda r:requests.append(r.url));p=ctx.new_page()
    p.goto(excel.as_uri());expect(p.locator('#excel-version')).to_have_text('v'+version)
    for f,reason in [(bad,'Частично заполненная'),(cache,'Нет кэша')]:
      p.locator('#book').set_input_files(str(f));expect(p.locator('#status')).to_contain_text(reason);expect(p.locator('#download')).to_be_disabled()
    p.locator('#book').set_input_files(str(good));expect(p.locator('#status')).to_contain_text('Проверка структуры и ссылок успешна')
    expect(p.locator('#summary')).to_contain_text('Операций: 2');expect(p.locator('#download')).to_be_disabled()
    p.locator('#consent').check()
    with p.expect_download() as dl:p.locator('#download').click()
    exported=tmp/'cash.json';dl.value.save_as(exported);packet=json.loads(exported.read_text());rows=packet['data']['transactions']['rows']
    assert [r['amountMinor'] for r in rows]==[1234,1] and [r['n'] for r in rows]==[1,1]
    assert [r['plan'] for r in rows]==['План','-'] and rows[1]['note'] is None
    assert packet['data']['transactions']['source']['observations']['nonOperationNotes']==[{'row':8,'note':'служебная заметка'}]
    assert packet['data']['participants']['entries']['pa-0001']['extra']==['extra']
    assert 'entry' not in packet['data']
    p.on('dialog',lambda d:d.accept() if d.message=='Запустить JavaScript приложения в изолированном iframe? Доступ ко всей открытой БД.' else d.dismiss())
    p.goto(working.as_uri());p.wait_for_function("document.getElementById('head').value.length===64");p.locator('#launch-entry').click()
    frame=p.frame_locator('#entry-area iframe');expect(frame.locator('#cash-count')).to_contain_text('0 операций')
    frame.get_by_role('button',name='Обмен данными',exact=True).click();frame.locator('#cash-import-file').set_input_files(str(exported))
    frame.get_by_role('button',name='Проверить и импортировать',exact=True).click();expect(p.locator('#tx-preview')).to_be_visible(timeout=20000);p.locator('#tx-confirm').click()
    expect(frame.locator('#cash-count')).to_contain_text('2 операций');frame.get_by_role('button',name='Экспорт JSON',exact=True).click();expect(p.locator('#json-export-preview')).to_be_visible()
    with p.expect_download() as dl:p.locator('#json-export-confirm').click()
    back=tmp/'back.json';dl.value.save_as(back);assert json.loads(back.read_text())==packet
    assert not [u for u in requests if u.startswith(('http:','https:'))],requests
    print('Native offline XLSX → JSON → cash → JSON exact roundtrip PASS');b.close()
