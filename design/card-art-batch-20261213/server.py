# 270장 카드 그림을 그리는 페이지를 열어 주고, 그림을 cards/에 저장해요. public/에는 쓰지 않아요.
# 저장소 맨 위에서: python design/card-art-batch-20261213/server.py  →  /design/card-art-batch-20261213/render.html
import hashlib
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / 'cards'


def load(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def manifest():
    specs = {}
    for line in (HERE / 'specs.txt').read_text(encoding='utf-8').split('\n'):
        if line:
            title, main, badge, color = line.split('|')
            specs[title] = (main, badge, color)
    drafts = [('bronze', load('content/drafts/harbor-batch-20261213.json')['regions']['harbor']['bronze']),
              ('silver', load('content/drafts/harbor-batch2-silver.json')['rows']),
              ('gold', load('content/drafts/harbor-batch2-gold.json')['rows'])]
    ids = {q['title']: q['id'] for q in load('content/reviewed/bank.json')['questions'] if q['regionId'] == 'harbor'}
    cards = []
    for tier, rows in drafts:
        for row in rows:
            title = row[0]
            main, badge, color = specs.pop(title)
            cards.append(dict(title=title, tier=tier, main=main, badge=badge, color=color,
                              file=ids.get(title, f'new-{len(cards) + 1:03d}')))
    # 처음 만든 30장(frames.html) 중 여기서 다시 그리는 카드. export_art.py를 다시 돌리면 예전 그림으로 돌아가요.
    for q in load('content/reviewed/discovery.json')['questions'] + load('content/reviewed/history.json')['questions']:
        if q['title'] in specs:
            main, badge, color = specs.pop(q['title'])
            cards.append(dict(title=q['title'], tier=q['difficulty'], main=main, badge=badge, color=color, file=q['id']))
    # 분야별 원고(2026-12-15~). 파일명은 compile-economics.mjs CATEGORIES의 카드 id와 같아요.
    category_drafts = {
        'economics': ('economics-20261215.json', 'economics-20261215-b2.json', 'economics-20261215-b3.json',
                      'economics-20261215-b4.json', 'economics-20261215-b5.json', 'economics-20261215-b6.json',
                      'economics-20261215-r1.json', 'economics-20261215-r2.json'),
        'finance': ('finance-20261215.json', 'finance-20261215-b2.json', 'finance-20261215-b3.json', 'finance-20261215-b4.json', 'finance-20261215-b5.json', 'finance-20261215-b6.json', 'finance-20261215-r1.json', 'finance-20261215-r2.json'),
        'investment': ('investment-20261215.json', 'investment-20261215-b2.json', 'investment-20261215-r1.json', 'investment-20261215-b3.json', 'investment-20261215-b4.json', 'investment-20261215-b5.json', 'investment-20261215-b6.json', 'investment-20261215-r2.json'),
        # 너무 쉬워 바꾼 브론즈(2026-12-15). 생활경제 교체 카드 id는 compile-harbor.mjs처럼 'harbor-batch' 키로 만들어요.
        'civil-law': ('civil-law-20261216.json', 'civil-law-20261216-b2.json', 'civil-law-20261216-b3.json', 'civil-law-20261216-b4.json', 'civil-law-20261216-b5.json', 'civil-law-20261216-b6.json', 'civil-law-20261216-r2.json'),
        'psychology': ('psychology-20261216.json', 'psychology-20261216-b2.json', 'psychology-20261216-b3.json', 'psychology-20261216-b4.json', 'psychology-20261216-b5.json', 'psychology-20261216-b6.json',
                       'psychology-20261216-r1.json'),
        'harbor-batch': ('harbor-20261215-r1.json',),
        'korean-history': ('korean-history-20261223.json', 'korean-history-20261223-b2.json', 'korean-history-20261223-b3.json', 'korean-history-20261223-b4.json', 'korean-history-20261223-b5.json', 'korean-history-20261223-b6.json'),
        'world-history': ('world-history-20261223.json', 'world-history-20261223-b2.json', 'world-history-20261223-b3.json', 'world-history-20261223-b4.json', 'world-history-20261223-b5.json', 'world-history-20261223-b6.json'),
        'world-geography': ('world-geography-20261223.json', 'world-geography-20261223-b2.json', 'world-geography-20261223-b3.json', 'world-geography-20261223-b4.json', 'world-geography-20261223-b5.json', 'world-geography-20261223-b6.json'),
        'astronomy': ('astronomy-20261223.json', 'astronomy-20261223-b2.json', 'astronomy-20261223-b3.json', 'astronomy-20261223-b4.json', 'astronomy-20261223-b5.json', 'astronomy-20261223-b6.json'),
        'biology': ('biology-20261223.json', 'biology-20261223-b2.json', 'biology-20261223-b3.json', 'biology-20261223-b4.json', 'biology-20261223-b5.json', 'biology-20261223-b6.json'),
    }
    for category, names in category_drafts.items():
        for name in names:
            draft = load('content/drafts/' + name)
            for tier, rows in draft['rows'].items():
                for row in filter(None, rows):
                    if row[0] not in specs:  # 숨긴 옛 묶음에서 데려온 카드는 그림이 이미 있어요
                        continue
                    main, badge, color = specs.pop(row[0])
                    key = json.dumps([category, row[0]], ensure_ascii=False, separators=(',', ':'))
                    cards.append(dict(title=row[0], tier=draft.get('tiers', {}).get(row[0], tier), main=main, badge=badge, color=color,
                                      file='v1-harbor-' + hashlib.sha256(key.encode()).hexdigest()[:12]))
    assert not specs, f'specs without a draft: {list(specs)}'
    assert len({c['file'] for c in cards}) == len(cards)
    assert len({(c['main'], c['badge']) for c in cards}) == len(cards), 'two cards share the same picture'
    return cards


CARDS = manifest()
# 범주 카드 뒷면(2026-12-22): 물건 하나만, 배지 없음. ?backs로 열면 이것만 그려요.
BACKS = [dict(file=f'back-{k}', title=f'{k} 뒷면', main=m, badge=None, color=c) for k, m, c in (
    ('economics', 'barsUp', 'green'), ('finance', 'bank', 'blue'), ('investment', 'lineUp', 'amber'),
    ('civil-law', 'scale', 'violet'), ('psychology', 'brain', 'pink'), ('korean-history', 'hanok', 'orange'),
    ('world-history', 'colosseum', 'cyan'), ('world-geography', 'globe', 'lime'), ('astronomy', 'telescope', 'steel'),
    ('biology', 'dblhelix', 'purple'))]
ACTIVE = [dict(title=q['title'], tier=q['difficulty'], id=q['id'])
          for q in load('content/reviewed/discovery.json')['questions'] if q['regionId'] == 'harbor']


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = urlparse(path).path
        if clean.startswith(('/assets/', '/edition/')):
            path = '/public' + clean
        elif not clean.startswith(('/design/', '/public/')):
            path = '/design/card-art-batch-20261213/404'
        return super().translate_path(path)

    def do_GET(self):
        if urlparse(self.path).path == '/design/manifest.json':
            cards = BACKS if 'backs' in parse_qs(urlparse(self.path).query, keep_blank_values=True) else CARDS
            data = json.dumps(dict(cards=cards, active=ACTIVE), ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

    def do_POST(self):
        name = parse_qs(urlparse(self.path).query).get('n', [''])[0]
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if name not in {c['file'] for c in CARDS + BACKS} or data[8:12] != b'WEBP':
            return self.send_error(400)
        OUT.mkdir(exist_ok=True)
        (OUT / f'{name}.webp').write_bytes(data)
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 4393), partial(Handler, directory=str(ROOT))).serve_forever()
