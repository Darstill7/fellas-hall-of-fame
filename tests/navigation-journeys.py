"""Run with Python Playwright from the repository root."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

root = Path.cwd()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'

def run(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 844})
    page.set_default_timeout(12000)
    nav = page.locator('.fellas-app-nav')
    def visit(label):
        nav.get_by_role('link', name=label, exact=True).click()
        expect(nav.locator('[aria-current=page]')).to_have_text(label)
    page.goto(base+'history.html')
    expect(nav.locator('a')).to_have_text(['Home','My Team','League','Front Office','History'])
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert nav.locator('a').evaluate_all('(links)=>links.every(a=>a.clientWidth+1>=a.scrollWidth && a.offsetHeight>=44)')
    visit('Front Office')
    expect(page.locator('h1')).to_have_text('Front Office')
    visit('League')
    expect(page.locator('.league-local-nav a')).to_have_count(5)
    expect(page.locator('.league-local-nav a').last).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('[data-league-view=scores]').click()
    expect(page.locator('.matchup').first).to_be_visible()
    page.locator('[data-league-view=standings]').click()
    expect(page.locator('a.standing')).to_have_count(10)
    page.locator('a.standing[data-franchise=Stilly]').click()
    expect(page.locator('main').first).to_contain_text('Stilly')
    page.go_back()
    expect(page.locator('a.standing[data-franchise=Stilly]')).to_be_visible()
    page.locator('.league-local-nav a[href*="player-directory"]').click()
    page.locator('#player-directory-search').fill('Josh Jacobs')
    page.locator('.player-leader-row').filter(has_text='Josh Jacobs').first.click()
    expect(page.locator('.player-profile-hero h2').first).to_contain_text('Josh Jacobs')
    expect(page.locator('.player-metrics').first).to_contain_text('Starter points')
    visit('Front Office')
    page.locator('a[href="trade-museum.html"]').first.click()
    expect(page.locator('#results .tm-grade-label').filter(has_text='/100').first).to_be_visible()
    visit('My Team')
    page.locator('#my-manager').select_option(label='Stilly')
    expect(page.locator('.hq40-franchise-actions a[href*="gm=Stilly"]')).to_be_visible()
    visit('History')
    expect(page.locator('#personal')).to_have_attribute('href',base+'managers/record-books.html?manager=Stilly#owned-records')
    page.locator('a[href="seasons/"]').click()
    page.locator('#season').select_option(label='2023')
    page.get_by_role('link',name='Open Stilly franchise profile').click()
    expect(page.locator('details[open] > summary').filter(has_text='2023 · Champion')).to_be_visible()
    page.go_back()
    expect(page.locator('#season')).to_have_value('2023')
    page.close()

with sync_playwright() as pw:
    for engine in [pw.chromium, pw.webkit]:
        with engine.launch() as browser:
            for width in [320,390,760,1280]:
                print(engine.name, width, flush=True)
                run(browser,width)
server.shutdown()
