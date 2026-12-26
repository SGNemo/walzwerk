# Plays the prototype through in headless Chrome and saves screenshots.
# Usage: python3 tools/shot.py phone 390 780 2 shots
import os, sys, pathlib
from playwright.sync_api import sync_playwright
PAGE=pathlib.Path(__file__).resolve().parent.parent.joinpath('prototype','index.html').as_uri()+'#test'
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
name,vw,vh,scale,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=scale); pg=ctx.new_page(); errs=[]
    pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    pg.goto(PAGE); pg.wait_for_timeout(500); pg.screenshot(path=f'{out}/{name}-0-intro.png')
    on=lambda o:'on' in (pg.get_attribute('#'+o,'class') or '').split()
    shot=lambda k:pg.screenshot(path=f'{out}/{name}-{k}.png')
    pg.click('#bStart'); pg.wait_for_timeout(900); shot('1-start'); done=set(); log=[]
    pg.click('#bAuto'); pg.wait_for_timeout(600); pg.click('#bSpin'); pg.wait_for_timeout(1000); pg.keyboard.press('Space'); pg.wait_for_timeout(800); pg.click('#bAuto')
    pg.evaluate('__st.fast(5)')
    for i in range(1500):
        pg.wait_for_timeout(120); st=pg.evaluate('__st.state()')
        if on('oPick'):
            if 'pick' not in done: shot('2-rigwahl'); done.add('pick')
            pg.locator('#opts button').first.click()
            if 'rigfx' not in done and st['cols']>=4: pg.evaluate('__st.fast(1)'); pg.wait_for_timeout(450); shot('3-rig-an-der-walze'); done.add('rigfx'); pg.evaluate('__st.fast(5)')
            continue
        if on('oEnd'):
            t=pg.inner_text('#endTitle'); key='lost' if 'hält' in t else ('won%d'%st['mi'])
            if key not in done: shot('8-'+key); done.add(key); log.append(t)
            if st['mi']==1 and 'hält' not in t: break
            pg.click('#bNext'); pg.wait_for_timeout(300)
            if key=='won0': pg.evaluate('__st.fast(1)'); pg.wait_for_timeout(700); shot('9-automat2-start'); pg.evaluate('__st.fast(5)')
            continue
        if pg.get_attribute('#bBuy','aria-disabled')=='false':
            if 'buy' not in done: shot('4-ausbau-bereit'); done.add('buy')
            pg.evaluate("document.getElementById('bBuy').click()")
            if 'built' not in done: pg.evaluate('__st.fast(1)'); pg.wait_for_timeout(900); shot('5-ausgebaut'); done.add('built'); pg.evaluate('__st.fast(5)')
            continue
        if st['boss'] is None and not st['done']:
            early = st['mi']==0 and st['cols']==5 and 'early' not in done
            ready = st['roll']>=st['bossHp'] and st['got']==6
            if early or ready:
                pg.evaluate("document.getElementById('bBoss').click()")
                if early: done.add('early')
                k='6-boss-frueh' if early else '7-boss-%d'%st['mi']
                if k not in done: pg.evaluate('__st.fast(1)'); pg.wait_for_timeout(1600); shot(k); done.add(k); pg.evaluate('__st.fast(5)')
        if st['mi']==1 and st['sticky']>=2 and 'sticky' not in done: shot('9-klebe-joker'); done.add('sticky')
    st=pg.evaluate('__st.state()'); print(name,{k:st[k] for k in ['mi','level','got','trophies','done','tries','best']},log,'errors',errs[:4]); ctx.close(); b.close()
