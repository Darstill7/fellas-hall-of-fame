"""Exercise the shared GM presentation with actual hub transactions."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(Path.cwd())))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
trade = '[data-trade-decision="1413584172332654592"]'
output = Path(os.environ.get('GM_LAYOUT_OUTPUT', '/tmp/fellas-gm-layout'))
output.mkdir(parents=True, exist_ok=True)

def geometry(card):
    assert card.evaluate("""el=>{
      const [a,b]=el.querySelectorAll('.gm-trade-package');
      const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
      return Math.abs(ar.top-br.top)<1 && ar.right<=br.left+1 &&
        [el,...el.querySelectorAll('.gm-trade-package, .gm-trade-grade, .gm-trade-metrics > div')].every(x=>x.scrollWidth<=x.clientWidth+1)
    }"""), 'Trade assets must be side by side without clipped content'
    for control in card.locator('.gm-trade-actions :is(summary,a)').all():
        assert control.bounding_box()['height'] >= 43, 'Trade action touch target'

def verify_deal(page, card):
    expect(card.locator('.gm-trade-grade strong')).to_have_text('B+')
    expect(card.locator('.gm-trade-score')).to_have_text('89.65/100')
    expect(card.locator('.gm-trade-status')).to_have_text('Provisional · Through Week 14')
    expect(card.locator('.incoming li')).to_have_text(['Devaughn Vele', "Ja'Marr Chase"])
    expect(card.locator('.outgoing li')).to_have_text(['Breece Hall','Davante Adams','George Kittle'])
    expect(card.locator('[data-metric=decision]')).to_have_text('+6.4')
    expect(card.locator('[data-metric=overall]')).to_have_text('+0.64')
    expect(card.locator('[data-metric=rank]')).to_have_text('#4 of 26')
    expect(card.locator('.gm-trade-peers b')).to_have_text('JMid')
    expect(card.locator('.gm-trade-peers > span > span')).to_have_text('B-')
    geometry(card)
    card.locator('.gm-trade-explanation summary').click()
    expect(card.locator('.gm-trade-explanation[open] p')).to_contain_text('163.10 points')
    card.locator('.gm-trade-explanation summary').click()
    expect(card.locator('.gm-trade-explanation[open]')).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

def run(browser, engine, width):
    page = browser.new_page(viewport={'width': width, 'height':844})
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base+'managers/profile.html?manager=Stilly&gmYear=2026#gm')
    expect(page.locator('.gm-scorecard')).to_be_visible()
    expect(page.locator('.gm-picks-section .gm-pick')).to_have_count(15)
    expect(page.locator('.gm-trades-section .gm-trade-decision')).to_have_count(3)
    for section in ['.gm-picks-section','.gm-lineup-section','.gm-leaders-section','.gm-draft-archive','.gm-trade-archive']:
        assert page.locator(section).evaluate("el=>getComputedStyle(el).borderTopWidth!=='0px' && getComputedStyle(el).borderTopStyle!=='none'")
    page.get_by_role('button',name='Trade decisions',exact=True).click()
    card=page.locator('.gm-trades-section '+trade)
    assert card.evaluate('el=>el===document.activeElement')
    verify_deal(page,card)
    for c in page.locator('.gm-trades-section .gm-trade-decision').all():
        geometry(c)
    card.evaluate("el=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(output/f'{engine}-{width}-profile.png'),animations='disabled')
    expect(page.locator('.gm-efficiency progress')).to_have_attribute('value','87.4')
    expect(page.locator('.gm-lineup-section')).to_contain_text('Excluded from GM grades')
    expect(page.locator('.gm-leaders-section')).to_contain_text('Jayden Daniels')
    card.locator('.gm-trade-link').click()
    expect(page.locator('#detail[open] .tm-side[data-owner=Stilly] .tm-grade-label')).to_contain_text('89.65/100')
    owner=page.locator('#detail .tm-side[data-owner=Stilly]')
    expect(owner.locator('.tm-assets a')).to_have_count(5)
    expect(owner.locator('.tm-grade-detail p').first).to_be_hidden()
    owner.locator('.tm-grade-detail summary').click()
    expect(owner.locator('.tm-grade-detail p').first).to_contain_text('163.10 points')
    owner.locator('.tm-grade-detail summary').click()
    expect(page.locator('#detail .tm-side[data-owner=JMid] .tm-grade-label strong')).to_have_text('B-')
    assert page.locator('#detail').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    expect(owner.locator('h3 a')).to_have_attribute('href','../managers/profile.html?manager=Stilly&gmYear=2026#gm')
    page.locator('#detail .tm-side[data-owner=Stilly]').get_by_role('link',name='View this GM trade decision').click()
    card=page.locator('#receipts '+trade)
    expect(page.locator('#receipts button[data-filter=trade]')).to_have_attribute('aria-pressed','true')
    verify_deal(page,card)
    for c in page.locator('#receipts .gm-trade-decision').all():
        geometry(c)
    card.evaluate("el=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(output/f'{engine}-{width}-report.png'),animations='disabled')
    # The cash valuation is not a comparable player-package grade.
    page.goto(base+'managers/profile.html?manager=Stilly&gmYear=2020#gm')
    scenario=page.locator('.gm-trades-section [data-trade-decision="629416763662086144"]')
    expect(scenario.locator('.gm-trade-grade strong')).to_have_text('Scenario only')
    expect(scenario.locator('.incoming li')).to_have_text('George Kittle')
    expect(scenario.locator('.outgoing li')).to_have_text('$5 FAAB')
    expect(scenario.locator('.gm-trade-excluded')).to_have_text('Excluded from the GM grade')
    expect(scenario.locator('[data-metric=decision]')).to_have_count(0)
    geometry(scenario)
    scenario.locator('.gm-trade-explanation summary').click()
    expect(scenario.locator('.gm-trade-explanation p')).to_contain_text('Historical FAAB budget unverified')
    scenario.locator('.gm-trade-link').click()
    page.locator('#detail .tm-sources > summary').click()
    expect(page.locator('#detail .tm-sources')).to_contain_text('629416763662086144')
    page.locator('#detail .tm-side[data-owner=Stilly] h3 a').click()
    expect(page.locator('#gm-period')).to_have_value('2020')
    expect(page.locator('h1')).to_have_text('Stilly')
    page.goto(base+'analytics/trade-museum.html')
    expect(page.locator('#results .tm-card').first).to_be_visible()
    page.locator('#q').fill('1413584172332654592')
    pair=page.locator('#results .tm-mirror')
    expect(pair).to_have_count(1)
    expect(pair.locator('.tm-package-assets small')).to_have_text(['Received','Received'])
    assert pair.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert pair.locator('.tm-package-assets').evaluate_all('(rows)=>Math.abs(rows[0].getBoundingClientRect().top-rows[1].getBoundingClientRect().top)<1')
    page.locator('#manager').select_option('Stilly')
    expect(page.locator('#results .tm-package-assets small')).to_have_text(['Incoming','Outgoing'])
    expect(page.locator('#results .tm-package-assets .tm-item')).to_have_count(5)
    assert not errors, errors
    page.close()

with sync_playwright() as pw:
    for name in os.environ.get('GM_LAYOUT_ENGINES','chromium,webkit').split(','):
        engine=getattr(pw,name)
        local=os.environ.get('FELLAS_LOCAL_CHROME') if name=='chromium' else None
        with engine.launch(**({'executable_path':local,'args':['--no-sandbox']} if local else {})) as browser:
            for width in [320,390,760,1280]:
                run(browser,name,width)
                print(f'PASS {name} {width}: profile, trade detail, report, historical valuation',flush=True)
server.shutdown()
