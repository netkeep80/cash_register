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
    page.goto(url)
    page.locator('#launch-entry').click()
    frame = page.frame_locator('#entry-area iframe')
    label = frame.locator('#cash-version')
    expect(label).to_be_visible(timeout=30000)
    expect(label).to_have_text('v'+version)
    expect(frame.locator('#cash-count')).to_contain_text('720')
    assert not errors, errors
    print('Native visible cash version PASS', version, url)
    browser.close()
