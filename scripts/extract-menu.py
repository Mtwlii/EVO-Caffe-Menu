# One-off: extract menu data + svg assets from the live index.html (read-only source) into this repo.
import re, json, sys, html
src = open(sys.argv[1], encoding='utf-8').read()
secs = []
for m in re.finditer(r'<section class="section" id="([^"]+)">(.*?)</section>', src, re.S):
    sid, body = m.group(1), m.group(2)
    num = re.search(r'sec-num">([^<]+)', body).group(1)
    en = re.search(r'sec-title-en">([^<]+)', body).group(1)
    ar = re.search(r'sec-title-ar">([^<]+)', body).group(1)
    items = []
    for it in re.finditer(r'<div class="item( highlight-item)?"><div class="item-left"><div class="item-name">([^<]+)</div>(?:<div class="item-desc">([^<]*)</div>)?</div><div class="item-price">(\d+)(?:<span class="price-unit">/(\d+)</span>)?</div></div>', body):
        prices = [int(it.group(4))] + ([int(it.group(5))] if it.group(5) else [])
        items.append({'name': html.unescape(it.group(2)), 'desc': html.unescape(it.group(3) or ''), 'prices': prices, 'hl': bool(it.group(1))})
    extras = [{'name': html.unescape(a), 'price': int(b)} for a, b in re.findall(r'<div class="extra-pill"><span>([^<]+)</span><span class="item-price">(\d+)</span></div>', body)]
    n_div = body.count('class="item')
    secs.append({'id': sid, 'num': num, 'en': en, 'ar': html.unescape(ar), 'items': items, 'extras': extras, 'raw_item_count': len(re.findall(r'<div class="item[ "]', body))})
bad = [s['id'] for s in secs if s['raw_item_count'] != len(s['items'])]
print('sections', len(secs), 'items', sum(len(s['items']) for s in secs), 'mismatch', bad, file=sys.stderr)
for s in secs: del s['raw_item_count']
open('src/features/menu/data/menu.json', 'w', encoding='utf-8').write(json.dumps(secs, ensure_ascii=False, indent=1))
defs = re.search(r'<defs>(.*?)</defs>', src, re.S).group(1)
open('src/features/menu/data/sprite.ts', 'w').write('export const SPRITE = ' + json.dumps(defs) + ';\n')
logo = re.search(r'<svg class="hero-logo"[^>]*>(.*?)</svg>', src, re.S).group(1)
steam = re.search(r'<svg class="steam"[^>]*>(.*?)</svg>', src, re.S).group(1)
open('src/features/menu/data/logo.ts', 'w').write('export const LOGO = ' + json.dumps(logo) + ';\nexport const STEAM = ' + json.dumps(steam) + ';\n')
