import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 360, "height": 710})
    page.set_default_timeout(15000)
    url = sys.argv[1] + '/exams/hksi-p1?lang=zh-Hant'
    page.goto(url, timeout=50000)
    page.get_by_role("button", name="開始刷題").click()
    page.locator('main article h1').wait_for()
    page.locator('article button').first.click()
    page.locator('footer button').nth(1).click()
    page.locator('article p').first.wait_for()
    for lang in ['zh-Hant', 'zh-Hans', 'en']:
        page.locator('header button').last.click()
        page.locator('dialog select').select_option(lang)
        page.keyboard.press('Escape')
        for width in [360, 390, 430, 1280]:
            page.set_viewport_size({'width': width, 'height': 710})
            for theme in ['oxford', 'indigo', 'uworld', 'sepia']:
                for size in [100, 200]:
                    ok = page.evaluate("""([theme, size]) => {
                      const root = document.documentElement;
                      root.dataset.theme = theme;
                      root.style.fontSize = size + '%';
                      const main = document.querySelector('main');
                      const footer = document.querySelector('footer');
                      main.scrollTop = main.scrollHeight;
                      return main.clientHeight > 0 && main.scrollWidth <= main.clientWidth &&
                        footer.scrollWidth <= footer.clientWidth &&
                        main.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1 &&
                        footer.getBoundingClientRect().bottom <= innerHeight + 1 &&
                        document.querySelector('article').getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1;
                    }""", [theme, size])
                    assert ok, (width, theme, lang, size)
    page.evaluate("document.documentElement.style.fontSize = '100%'")
    for i in range(7):
        page.locator('footer button').last.click()
        page.wait_for_function("n => document.querySelector('article b').textContent.includes(String(n))", arg=i+2)
    page.goto(url + '&view=resume')
    page.locator('article b').first.wait_for()
    assert '8' in page.locator('article b').first.inner_text()
    page.context.set_offline(True)
    page.locator('article button').first.click()
    page.locator('footer button').last.click()
    page.locator('footer button').first.click()
    assert page.locator('article button').first.is_disabled()
    page.context.set_offline(False)
    page.locator('footer button').nth(1).click()
    page.locator('article p').first.wait_for()
    page.locator('header button').last.click()
    page.locator('dialog button').last.click()
    page.wait_for_function("() => !localStorage.getItem('quz_v15_active_session_hksi-p1_stream')")
    assert page.evaluate("JSON.parse(localStorage.getItem('quz_v15_quiz_history_hksi-p1'))[0].answeredCount") == 2
    browser.close()
    print('96 layout checks and multi-round resume passed')
