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
    expect(page.locator('.score-starters')).to_have_count(5)
    expect(page.locator('.standing.seed-break')).to_have_count(2)
    series=page.locator('.matchup-series').first
    pair=series.evaluate('a=>JSON.parse(a.parentElement.dataset.pair)')
    series.click()
    expect(page.locator('#a')).to_have_value(pair[0])
    expect(page.locator('#b')).to_have_value(pair[1])
    expect(page.locator('#games .game').first).to_be_visible()
    page.go_back()
    page.locator('[data-league-view=standings]').click()
    expect(page.locator('a.standing')).to_have_count(10)
    page.locator('a.standing[data-franchise=Stilly]').click()
    expect(page.locator('main').first).to_contain_text('Stilly')
    if width==390:
        page.locator('nav[aria-label="Profile chapters"] a[href="#gm"]').click()
        page.locator('#gm-period').select_option('2026')
        page.get_by_role('button',name='Pick decisions',exact=True).click()
        assert page.locator('.gm-pick').first.evaluate('el=>el===document.activeElement')
        pick=page.locator('.gm-pick').filter(has_text='Davante Adams').first
        pick.locator('.pick-why summary').click()
        expect(pick).to_contain_text('Draft rank')
        page.get_by_role('button',name='Draft history',exact=True).click()
        page.locator('details[open] a.draft-player').filter(has_text='Davante Adams').first.click()
        expect(page.locator('.player-profile-hero h2').first).to_contain_text('Davante Adams')
        page.locator('.pp-history a[href*="trade-museum"]').first.click()
        expect(page.locator('#detailBody')).to_contain_text('Adams')
        expect(page.locator('#detailBody .tm-grade-label').first).to_be_visible()
        page.locator('#detail #close').click()
        expect(page.locator('#detail')).to_be_hidden()
        visit('League')
        page.locator('a.standing[data-franchise=Stilly]').click()
        expect(page.locator('h1')).to_have_text('Stilly')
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
    if width==390:
        visit('History')
        page.locator('main a#book').click()
        page.locator('a.official-primary').click()
        page.locator('#rb30-family').select_option('Single-game')
        page.locator('.rb30-result').first.click()
        source=page.locator('.record-game').first
        game=source.evaluate('a=>a.hash')
        source.click()
        expect(page.locator('.selected-game')).to_have_attribute('data-game',game)
        page.locator('.selected-game a[href^="?manager="]').first.click()
        expect(page.locator('.form')).to_be_visible()
    page.goto(base+'labs/player-directory-preview.html?player=2133')
    page.locator('.pp-compare summary').click()
    fields=page.locator('.pp-pair select')
    fields.first.select_option('2025')
    fields.last.select_option('2024')
    expect(page.locator('.pp-compare tr').nth(1).locator('td')).to_have_text(['Starter points','184.8','104.1'])
    page.locator('.pp-year').filter(has_text='2026').click()
    expect(page.locator('.pp-filters select').first).to_have_value('2026')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.evaluate('''document.querySelector('.pp-nav').getBoundingClientRect().top >= document.querySelector('.fellas-v31-masthead').getBoundingClientRect().bottom-1''')
    page.locator('.pp-filters + .pp-summary + div .pp-match').filter(has_text='2026 W6').click()
    expect(page.locator('.selected-game')).to_have_attribute('data-game','#seasons/2026/6')
    expect(page.locator('.fr-starters section')).to_have_count(2)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('.fr-starters a').filter(has_text='Davante Adams').click()
    expect(page.locator('.player-profile-hero h2').first).to_contain_text('Davante Adams')
    page.close()

def legacy_home(browser, width):
    page = browser.new_page(viewport={'width':width,'height':844})
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(base+'legacy-home.html')
    who=page.locator('#who')
    expect(who).to_be_enabled()
    expect(who).to_have_value('')
    expect(page.locator('.lead-story')).to_be_visible()
    expect(page.locator('#quick a')).to_have_count(3)
    managers=who.locator('option').all_text_contents()[1:]
    assert len(managers)==10
    for name in managers:
        who.select_option(label=name)
        expect(page.locator('#identity h1')).to_contain_text(name)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.locator('#quick a').evaluate_all('(links,n)=>links.every(a=>new URL(a.href).searchParams.get("manager")===n && a.offsetHeight>=44)',name)
        first=page.locator('.action').get_attribute('href')
        page.locator('#next').click()
        assert page.locator('.action').get_attribute('href')!=first
    who.select_option(label='Stilly')
    chosen=page.locator('.action').get_attribute('href')
    page.reload()
    expect(who).to_have_value('Stilly')
    expect(page.locator('.action')).to_have_attribute('href',chosen)
    page.get_by_role('link',name='My records').click()
    heading=page.locator('#owned-records h2')
    expect(heading).to_contain_text('Records Stilly owns')
    expect(page.locator('#owned-records .muted').first).to_contain_text('categories for first-place finishes')
    page.wait_for_function("""() => {
        const h=document.querySelector('#owned-records h2').getBoundingClientRect();
        return h.top>110 && h.bottom<innerHeight-65;
    }""", timeout=6000)
    page.go_back()
    expect(who).to_have_value('Stilly')
    who.select_option(value='')
    page.reload()
    expect(who).to_be_enabled()
    expect(who).to_have_value('')
    assert not errors,errors
    page.close()

with sync_playwright() as pw:
    for engine in [pw.chromium, pw.webkit]:
        with engine.launch() as browser:
            for width in [320,390,760,1280]:
                print(engine.name, width, flush=True)
                legacy_home(browser,width)
                run(browser,width)
server.shutdown()
