"""Native offline witness: actual files, trusted preview, export and reopen."""
import json,sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
demo,working=map(lambda p:Path(p).resolve(strict=True),sys.argv[1:])
version=json.loads((Path(__file__).resolve().parents[1]/'package.json').read_text())['version']
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(accept_downloads=True)
    page=ctx.new_page()
    page.on('dialog',lambda d:d.accept() if d.message=='Запустить JavaScript приложения в изолированном iframe? Доступ ко всей открытой БД.' else d.dismiss())
    def launch(p):
        page.goto(p.as_uri())
        page.wait_for_function("document.getElementById('head').value.length===64")
        page.locator('#launch-entry').click()
        frame=page.frame_locator('#entry-area iframe')
        expect(frame.locator('#cash-version')).to_have_text('v'+version,timeout=20000)
        return frame
    frame=launch(demo)
    frame.get_by_role('button',name='Обмен данными',exact=True).click()
    frame.get_by_role('button',name='Экспорт JSON',exact=True).click()
    expect(page.locator('#json-export-preview')).to_be_visible()
    with page.expect_download() as dl:page.locator('#json-export-confirm').click()
    export=Path(tmp)/'cash-data.json';dl.value.save_as(export)
    expect(frame.locator('#cash-msg')).to_contain_text('Данные экспортированы.')
    packet=json.loads(export.read_text('utf8'));assert len(packet['data']['transactions']['rows'])==720 and 'entry' not in packet['data']
    frame=launch(working)
    expect(frame.locator('#cash-count')).to_contain_text('0 операций')
    before=page.locator('#head').input_value()
    frame.get_by_role('button',name='Обмен данными',exact=True).click()
    frame.locator('#cash-import-file').set_input_files(str(export))
    frame.get_by_role('button',name='Проверить и импортировать',exact=True).click()
    expect(page.locator('#tx-preview')).to_be_visible(timeout=20000)
    page.locator('#tx-cancel').click()
    expect(frame.locator('#cash-msg')).to_contain_text('Отменено')
    expect(frame.locator('#cash-count')).to_contain_text('0 операций')
    expect(page.locator('#head')).to_have_value(before)
    frame.get_by_role('button',name='Проверить и импортировать',exact=True).click()
    expect(page.locator('#tx-preview')).to_be_visible(timeout=20000)
    page.locator('#tx-confirm').click()
    expect(frame.locator('#cash-count')).to_contain_text('720 операций',timeout=20000)
    assert page.locator('#head').input_value()!=before
    frame.get_by_role('button',name='Экспорт JSON',exact=True).click()
    expect(page.locator('#json-export-preview')).to_be_visible()
    with page.expect_download() as dl:page.locator('#json-export-confirm').click()
    after=Path(tmp)/'after.json';dl.value.save_as(after)
    assert json.loads(after.read_text('utf8'))==packet
    expect(frame.locator('#cash-msg')).to_contain_text('Данные экспортированы.')
    with page.expect_download() as dl:page.locator('#save').click()
    saved=Path(tmp)/'saved.html';dl.value.save_as(saved)
    frame=launch(saved);expect(frame.locator('#cash-count')).to_contain_text('720 операций')
    print('Native data export, cancel, import, exact re-export and save/reopen PASS')
    browser.close()
