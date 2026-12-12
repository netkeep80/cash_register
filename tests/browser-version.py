"""Check visible cash version on the real autonomous HTML, local or HTTPS."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
url, version = sys.argv[1:]
if not url.startswith('https://'):
    url = Path(url).resolve(strict=True).as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, args=['--no-sandbox','--disable-dev-shm-usage'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    dialogs = []
    def confirm_launch(dialog):
        dialogs.append(dialog.message)
        if dialog.type == 'confirm' and dialog.message == 'Запустить JavaScript приложения в изолированном iframe? Доступ ко всей открытой БД.':
            dialog.accept()
        else:
            dialog.dismiss()
    page.on('dialog', confirm_launch)
    response = page.goto(url)
    if url.startswith('https://'):
        assert response and response.ok and page.evaluate('isSecureContext')
    page.wait_for_function("document.getElementById('head').value.length===64")
    page.locator('#launch-entry').click()
    assert dialogs == ['Запустить JavaScript приложения в изолированном iframe? Доступ ко всей открытой БД.']
    page.wait_for_function("document.querySelector('#entry-area iframe')!==null")
    frame = page.frame_locator('#entry-area iframe')
    label = frame.locator('#cash-version')
    expect(label).to_be_visible(timeout=30000)
    expect(label).to_have_text('v'+version)
    expect(frame.locator('#cash-count')).to_contain_text('720')
    assert not errors, errors
    print('Native visible cash version PASS', version, url)
    browser.close()
