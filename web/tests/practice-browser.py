import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 360, "height": 710})
    page.set_default_timeout(15000)
    url = sys.argv[1] + '/exams/hksi-p1?lang=zh-Hant'
    page.goto(url, timeout=50000)
    page.get_by_role("button", name="立即刷題").click()
    page.locator('main article h1').wait_for()
    page.locator('article button[aria-pressed]').first.click()
    page.locator('article section p').first.wait_for()
    assert page.locator('article h3').all_inner_texts() == ['答案解析', '法規出處']
    assert page.locator('article section').first.evaluate("s => getComputedStyle(s).borderBottomStyle === 'dashed'")
    toggle = page.locator('footer button').nth(1)
    toggle.click()
    assert page.locator('article section').count() == 0
    toggle.click()
    page.locator('article section p').first.wait_for()
    for lang in ['zh-Hant', 'zh-Hans', 'en']:
        page.locator('header button').click()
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
                      const row = document.querySelector('header + div').getBoundingClientRect();
                      return window.scrollY === 0 && row.top >= document.querySelector('header').getBoundingClientRect().bottom - 1 &&
                        row.bottom <= main.getBoundingClientRect().top + 1 && main.clientHeight > 0 && main.scrollWidth <= main.clientWidth &&
                        footer.scrollWidth <= footer.clientWidth &&
                        main.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1 &&
                        footer.getBoundingClientRect().bottom <= innerHeight + 1 &&
                        document.querySelector('article').getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1;
                    }""", [theme, size])
                    assert ok, (width, theme, lang, size)
    page.evaluate("document.documentElement.style.fontSize = '100%'")
    for i in range(7):
        page.locator('footer button').last.click()
        page.wait_for_function("n => document.querySelector('header + div b').textContent.includes(String(n))", arg=i+2)
    page.goto(url + '&view=resume')
    page.locator('header + div b').first.wait_for()
    assert '8' in page.locator('header + div b').first.inner_text()
    page.context.set_offline(True)
    page.locator('article button[aria-pressed]').first.click()
    page.locator('footer button').last.click()
    page.locator('footer button').first.click()
    assert page.locator('article button[aria-pressed]').first.is_disabled()
    page.context.set_offline(False)
    page.locator('article section p').first.wait_for()
    page.locator('header + div button').click()
    page.locator('dialog button').last.click()
    page.wait_for_function("() => !localStorage.getItem('quz_v15_active_session_hksi-p1_stream')")
    assert page.evaluate("JSON.parse(localStorage.getItem('quz_v15_quiz_history_hksi-p1'))[0].answeredCount") == 2
    page.evaluate("""() => {
      const key = 'quz_v15_quiz_history_hksi-p1';
      const rows = JSON.parse(localStorage.getItem(key));
      rows[0].label = '日常主題刷題 · 全部章節';
      localStorage.setItem(key, JSON.stringify(rows));
      localStorage.setItem('quz_v15_question_stats_hksi-p1', JSON.stringify({
        'P1-001': {topic:'Topic 1 · Statutory division between cap. 32 and cap. 622',
          questionPreview:'練習紀錄'.repeat(16), attempts:1, wrong:1, inMistakeBook:true, streakCorrect:0}
      }));
    }""")
    page.goto(url + '&view=history')
    report = page.get_by_role('button', name='查看診斷與解析')
    report.wait_for()
    for width in [360, 384, 390, 412, 430, 1280]:
        page.set_viewport_size({'width': width, 'height': 760})
        for size in [100, 200]:
            page.evaluate("size => document.documentElement.style.fontSize = size+'%'", size)
            assert report.evaluate("""b => {
              const info = b.parentElement.previousElementSibling;
              return info.clientWidth >= Math.min(200, innerWidth * .54) &&
                (innerWidth >= 1024 || info.getBoundingClientRect().bottom <= b.getBoundingClientRect().top) &&
                document.documentElement.scrollWidth <= innerWidth;
            }"""), (width, size)
    page.set_viewport_size({'width': 384, 'height': 760})
    page.evaluate("document.documentElement.style.fontSize = '100%'")
    report.click()
    page.get_by_role('button', name='前往作答歷史列表').click()
    settings = page.locator('main details')
    assert not page.locator('#practice-topic').is_visible()
    settings.locator('summary').click()
    assert page.locator('#practice-topic').is_visible()
    settings.locator('summary').click()
    for width in [360, 384, 412, 1280]:
        page.set_viewport_size({'width': width, 'height': 760})
        boxes = [page.locator('main nav').get_by_role('button', name=label).bounding_box()
                 for label in ['立即刷題', '錯題本', '模考']]
        assert len({box['width'] for box in boxes}) == 1
        assert boxes[0]['y'] < boxes[1]['y'] < boxes[2]['y'] < settings.bounding_box()['y']
        assert page.get_by_role('button', name='登入同步進度').bounding_box()['y'] < boxes[0]['y']
        assert page.get_by_role('button', name='作答歷史').bounding_box()['y'] < boxes[0]['y']
    page.set_viewport_size({'width': 384, 'height': 760})
    page.locator('main nav').get_by_role('button', name='錯題本').click()
    page.get_by_text('練習紀錄' * 16).wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role('button', name='一鍵重刷全部錯題').click()
    page.get_by_role('button', name='工具', exact=True).wait_for()
    assert page.locator('header select,header a').count() == 0
    assert page.locator('header').bounding_box()['height'] <= 50
    page.get_by_role('button', name='工具', exact=True).click()
    page.locator('dialog select').wait_for()
    page.keyboard.press('Escape')
    page.evaluate("localStorage.removeItem('quz_v15_active_session_hksi-p1')")
    page.goto(url + '&view=exam_sim')
    page.get_by_role('button', name='開始 1:1 仿真機考').click()
    page.get_by_role('button', name='工具', exact=True).wait_for()
    assert page.locator('header').bounding_box()['height'] <= 50
    page.locator('header button').click()
    page.locator('dialog select').wait_for()
    page.keyboard.press('Escape')
    assert page.get_by_role('heading', name='答案解析').count() == 0
    assert page.evaluate("localStorage.getItem('quz_last_paper')") == 'hksi-p1'
    # Simulate a saved restricted session after the account has signed out.
    page.evaluate('''() => {
      const key = 'quz_v15_active_session_hksi-p1';
      const saved = JSON.parse(localStorage.getItem(key));
      saved.questions[0].questionId = 'restricted-layout-only';
      saved.mode = 'practice';
      localStorage.setItem(key, JSON.stringify(saved));
    }''')
    page.goto(url + '&view=resume')
    page.get_by_role('button', name='立即刷題').wait_for()
    page.get_by_text('免費體驗模式', exact=False).wait_for()
    assert not page.locator('main article').count()
    # Add a second catalog entry in the verifier sandbox, without real paper content.
    fixture = Path('../database/hksi-p5')
    assert fixture.resolve().parents[1].name.startswith('.verify-')
    fixture.mkdir()
    (fixture / 'layout.json').write_text(json.dumps([{'id': 'layout-only', 'options': [],
        'statements': [{'id': n, 'zh_hant': '排版測試' * 16} for n in ['I', 'II', 'III', 'IV']]}]))
    page.goto(sys.argv[1] + '/')
    paper = page.locator('.study-home button[aria-pressed]').filter(has_text='Paper 5')
    paper.click()
    page.locator('.study-home a[href*="/exams/hksi-p5"]').first.click()
    page.wait_for_url('**/exams/hksi-p5?*')
    page.get_by_role('button', name='立即刷題').wait_for()
    page.wait_for_function("localStorage.getItem('quz_last_paper') === 'hksi-p5'")
    page.go_back()
    page.wait_for_url(sys.argv[1] + '/')
    page.locator('.study-home button[aria-pressed=true]').filter(has_text='Paper 5').wait_for()
    page.reload()
    page.locator('.study-home button[aria-pressed=true]').filter(has_text='Paper 5').wait_for()
    page.locator('.study-home a[href*="/exams/hksi-p5"]').first.click()
    page.get_by_role('button', name='立即刷題').click()
    page.get_by_text('(III)', exact=True).wait_for()
    for width in [360, 384, 412]:
        page.set_viewport_size({'width': width, 'height': 710})
        for size in [100, 200]:
            page.evaluate("size => document.documentElement.style.fontSize = size+'%'", size)
            assert page.locator('article b').evaluate_all('''labels => labels.length === 4 &&
              labels.every(b => b.scrollWidth <= b.clientWidth && getComputedStyle(b).whiteSpace === 'nowrap' &&
                b.nextElementSibling.offsetLeft === labels[0].nextElementSibling.offsetLeft)'''), (width, size)
    browser.close()
    print('96 layout checks and multi-round resume passed')
