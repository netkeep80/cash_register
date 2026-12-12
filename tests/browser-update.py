"""Independent browser offline file selection, exact history and refusal witness."""
import hashlib,json,subprocess,sys,re
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
page_path=Path(sys.argv[1]).resolve(strict=True)
root=Path(__file__).resolve().parents[1]
version=json.loads((root/'package.json').read_text())['version']
def node(*args):subprocess.run(['node',str(root/'tests/update-fixtures.cjs'),*map(str,args)],check=True)
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    tmp=Path(tmp);node('create',tmp)
    browser=pw.chromium.launch(headless=True,args=['--no-sandbox'])
    ctx=browser.new_context(offline=True,accept_downloads=True);p=ctx.new_page()
    requests=[];errors=[];ctx.on('request',lambda r:requests.append(r.url));p.on('pageerror',lambda e:errors.append(str(e)))
    def launch():
        p.goto(page_path.as_uri());expect(p.locator('#update-version')).to_have_text('v'+version)
    p.on('dialog',lambda d:d.accept() if d.message=='Запустить JavaScript приложения в изолированном iframe? Доступ ко всей открытой БД.' else d.dismiss())
    launch()
    invalid=tmp/'invalid.html';invalid.write_text('<html><script>throw Error("must not execute")</script></html>')
    for f,reason in [(invalid,'Отказ:'),(tmp/'modified.html','Исходный код')]:
        p.locator('#working-file').set_input_files(str(f));expect(p.locator('#status')).to_contain_text(reason);expect(p.locator('#apply')).to_be_disabled();expect(p.locator('#save-copy')).to_be_disabled()
    occupied=tmp/'occupied.html'
    p.locator('#working-file').set_input_files(str(occupied));expect(p.locator('#apply')).to_be_enabled();p.locator('#apply').click();expect(p.locator('#status')).to_contain_text('Занят следующий слот');expect(p.locator('#save-copy')).to_be_disabled()
    for old in ['0.1.0','0.1.1','0.1.2']:
        original=tmp/(old+'.html');digest=hashlib.sha256(original.read_bytes()).hexdigest()
        p.locator('#working-file').set_input_files(str(original));expect(p.locator('#summary')).to_contain_text('Текущая версия: '+old);expect(p.locator('#apply')).to_be_enabled()
        p.locator('#cancel').click();expect(p.locator('#status')).to_contain_text('Отменено');expect(p.locator('#save-copy')).to_be_disabled()
        p.locator('#working-file').set_input_files(str(original));expect(p.locator('#apply')).to_be_enabled();p.locator('#apply').click()
        expect(p.locator('#status')).to_have_text(re.compile(r'^(Обновление проверено:|Отказ:)'),timeout=30000)
        assert p.locator('#status').text_content().startswith('Обновление проверено:'),p.locator('#status').text_content()
        expect(p.locator('#save-copy')).to_be_enabled(timeout=30000)
        with p.expect_download() as dl:p.locator('#save-copy').click()
        output=tmp/(old+'-new.html');dl.value.save_as(output);node('verify',original,output)
        assert hashlib.sha256(original.read_bytes()).hexdigest()==digest
        p.locator('#working-file').set_input_files(str(output));expect(p.locator('#status')).to_contain_text('Касса уже актуальна');expect(p.locator('#apply')).to_be_disabled();expect(p.locator('#save-copy')).to_be_disabled()
        p.goto(output.as_uri());p.wait_for_function("document.getElementById('head').value.length===64");p.locator('#launch-entry').click()
        frame=p.frame_locator('#entry-area iframe');expect(frame.locator('#cash-version')).to_have_text('v'+version);expect(frame.locator('#cash-count')).to_contain_text('3 операций')
        launch()
    assert not errors,errors
    assert not [u for u in requests if u.startswith(('http:','https:'))],requests
    print('Native offline update, three released versions, exact old/new state and history, cancellation and refusal PASS')
    browser.close()
